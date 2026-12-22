//! Headless wgpu device, additive pipelines and pixel readback.

use super::{HEIGHT, Result, Vertex, WIDTH};
use wgpu::*;

const FORMAT: TextureFormat = TextureFormat::Rgba8Unorm;
const SIZE: Extent3d = Extent3d {
    width: WIDTH,
    height: HEIGHT,
    depth_or_array_layers: 1,
};
const ROW: u32 = WIDTH * 4;
const _: () = assert!(ROW.is_multiple_of(COPY_BYTES_PER_ROW_ALIGNMENT));

/// Offscreen renderer with a fixed 384 × 320 target and 4× multisampling.
///
/// The pipelines, targets and vertex buffer are kept between frames. The buffer only grows.
pub struct Renderer {
    device: Device,
    queue: Queue,
    pipeline: RenderPipeline,
    billboards: RenderPipeline,
    stream: Option<Buffer>,
    samples: TextureView,
    image: Texture,
    readback: Buffer,
}

impl Renderer {
    /// Requests the default adapter and device and creates the pipelines and targets.
    ///
    /// Prints the adapter information to standard error.
    ///
    /// # Errors
    ///
    /// Fails when no adapter is available or the device request is rejected.
    pub async fn new() -> Result<Self> {
        let adapter = Instance::default()
            .request_adapter(&RequestAdapterOptions::default())
            .await
            .map_err(|error| format!("No headless wgpu adapter available: {error}"))?;
        eprintln!("{:?}", adapter.get_info());
        let (device, queue) = adapter.request_device(&DeviceDescriptor::default()).await?;
        let shader = device.create_shader_module(include_wgsl!("light.wgsl"));
        let additive = BlendComponent {
            src_factor: BlendFactor::One,
            dst_factor: BlendFactor::One,
            operation: BlendOperation::Add,
        };
        let create = |mode, entry| {
            device.create_render_pipeline(&RenderPipelineDescriptor {
            label: None,
            layout: None,
            cache: None,
            multiview_mask: None,
            vertex: VertexState {
                module: &shader,
                entry_point: Some(entry),
                compilation_options: Default::default(),
                buffers: &[Some(VertexBufferLayout {
                    array_stride: size_of::<Vertex>() as u64,
                    step_mode: mode,
                    attributes: &vertex_attr_array![0 => Float32x4, 1 => Float32x4, 2 => Float32x2],
                })],
            },
            primitive: PrimitiveState::default(),
            depth_stencil: None,
            multisample: MultisampleState {
                count: 4,
                ..Default::default()
            },
            fragment: Some(FragmentState {
                module: &shader,
                entry_point: Some("luminous"),
                compilation_options: Default::default(),
                targets: &[Some(ColorTargetState {
                    format: FORMAT,
                    blend: Some(BlendState {
                        color: BlendComponent {
                            src_factor: BlendFactor::SrcAlpha,
                            ..additive
                        },
                        alpha: additive,
                    }),
                    write_mask: ColorWrites::ALL,
                })],
            }),
        })
        };
        let pipeline = create(VertexStepMode::Vertex, "project");
        let billboards = create(VertexStepMode::Instance, "billboard");
        let descriptor = TextureDescriptor {
            label: None,
            size: SIZE,
            format: FORMAT,
            sample_count: 4,
            dimension: TextureDimension::D2,
            mip_level_count: 1,
            usage: TextureUsages::RENDER_ATTACHMENT,
            view_formats: &[],
            texture_binding_view_dimension: None,
        };
        let samples = device
            .create_texture(&descriptor)
            .create_view(&Default::default());
        let image = device.create_texture(&TextureDescriptor {
            sample_count: 1,
            usage: descriptor.usage | TextureUsages::COPY_SRC,
            ..descriptor
        });
        let readback = device.create_buffer(&BufferDescriptor {
            label: None,
            size: u64::from(ROW * HEIGHT),
            usage: BufferUsages::COPY_DST | BufferUsages::MAP_READ,
            mapped_at_creation: false,
        });
        Ok(Self {
            device,
            queue,
            pipeline,
            billboards,
            stream: None,
            samples,
            image,
            readback,
        })
    }

    /// Renders one frame and blocks until its pixels are read back.
    ///
    /// The first `dots` vertices are billboard instances and must not exceed `vertices.len()`. The rest
    /// are a triangle list whose value at offset 3 is the strip edge, -1 or 1. Returns tightly packed
    /// RGBA8 rows from the top, with color accumulated after multiplication by alpha.
    ///
    /// # Errors
    ///
    /// Fails when waiting for the device or mapping the readback buffer fails.
    pub fn draw(&mut self, vertices: &[Vertex], dots: usize) -> Result<Vec<u8>> {
        let bytes = bytemuck::cast_slice::<Vertex, u8>(vertices);
        let size = bytes.len() as u64;
        if size > self.stream.as_ref().map_or(0, Buffer::size) {
            self.stream = Some(self.device.create_buffer(&BufferDescriptor {
                label: Some("GenaVFX batch"),
                size: size.next_power_of_two(),
                usage: BufferUsages::VERTEX | BufferUsages::COPY_DST,
                mapped_at_creation: false,
            }));
        }
        if let Some(buffer) = &self.stream
            && size > 0
        {
            self.queue.write_buffer(buffer, 0, bytes);
        }
        let mut encoder = self.device.create_command_encoder(&Default::default());
        let view = self.image.create_view(&Default::default());
        {
            let mut pass = encoder.begin_render_pass(&RenderPassDescriptor {
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &self.samples,
                    depth_slice: None,
                    resolve_target: Some(&view),
                    ops: Operations {
                        load: LoadOp::Clear(Color::TRANSPARENT),
                        store: StoreOp::Discard,
                    },
                })],
                ..Default::default()
            });
            if let Some(buffer) = &self.stream {
                pass.set_vertex_buffer(0, buffer.slice(..));
                if dots > 0 {
                    pass.set_pipeline(&self.billboards);
                    pass.draw(0..6, 0..dots as u32);
                }
                if dots < vertices.len() {
                    pass.set_pipeline(&self.pipeline);
                    pass.draw(dots as u32..vertices.len() as u32, 0..1);
                }
            }
        }
        encoder.copy_texture_to_buffer(
            self.image.as_image_copy(),
            TexelCopyBufferInfo {
                buffer: &self.readback,
                layout: TexelCopyBufferLayout {
                    bytes_per_row: Some(ROW),
                    ..Default::default()
                },
            },
            SIZE,
        );
        self.queue.submit([encoder.finish()]);
        let slice = self.readback.slice(..);
        let (tx, rx) = std::sync::mpsc::channel();
        slice.map_async(MapMode::Read, move |result| {
            let _ = tx.send(result);
        });
        self.device.poll(PollType::wait_indefinitely())?;
        rx.recv()??;
        let pixels = slice.get_mapped_range()?.to_vec();
        self.readback.unmap();
        Ok(pixels)
    }
}
