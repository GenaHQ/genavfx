use super::{HEIGHT, Result, Vertex, WIDTH};
use wgpu::{util::DeviceExt, *};

const FORMAT: TextureFormat = TextureFormat::Rgba8Unorm;
const SIZE: Extent3d = Extent3d {
    width: WIDTH,
    height: HEIGHT,
    depth_or_array_layers: 1,
};
const ROW: u32 = WIDTH * 4;
const _: () = assert!(ROW.is_multiple_of(COPY_BYTES_PER_ROW_ALIGNMENT));

pub struct Renderer {
    device: Device,
    queue: Queue,
    pipeline: RenderPipeline,
    samples: TextureView,
    image: Texture,
    readback: Buffer,
}

impl Renderer {
    pub async fn new() -> Result<Self> {
        let adapter = Instance::default()
            .request_adapter(&RequestAdapterOptions::default())
            .await
            .ok_or("No headless wgpu adapter available")?;
        eprintln!("{:?}", adapter.get_info());
        let (device, queue) = adapter
            .request_device(&DeviceDescriptor::default(), None)
            .await?;
        let shader = device.create_shader_module(include_wgsl!("light.wgsl"));
        let additive = BlendComponent {
            src_factor: BlendFactor::One,
            dst_factor: BlendFactor::One,
            operation: BlendOperation::Add,
        };
        let pipeline = device.create_render_pipeline(&RenderPipelineDescriptor {
            label: None,
            layout: None,
            cache: None,
            multiview: None,
            vertex: VertexState {
                module: &shader,
                entry_point: Some("project"),
                compilation_options: Default::default(),
                buffers: &[VertexBufferLayout {
                    array_stride: size_of::<Vertex>() as u64,
                    step_mode: VertexStepMode::Vertex,
                    attributes: &vertex_attr_array![0 => Float32x4, 1 => Float32x4, 2 => Float32x2],
                }],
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
        });
        let descriptor = TextureDescriptor {
            label: None,
            size: SIZE,
            format: FORMAT,
            sample_count: 4,
            dimension: TextureDimension::D2,
            mip_level_count: 1,
            usage: TextureUsages::RENDER_ATTACHMENT,
            view_formats: &[],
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
            samples,
            image,
            readback,
        })
    }

    pub fn draw(&self, vertices: &[Vertex]) -> Result<Vec<u8>> {
        let mut encoder = self.device.create_command_encoder(&Default::default());
        let view = self.image.create_view(&Default::default());
        {
            let mut pass = encoder.begin_render_pass(&RenderPassDescriptor {
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &self.samples,
                    resolve_target: Some(&view),
                    ops: Operations {
                        load: LoadOp::Clear(Color::TRANSPARENT),
                        store: StoreOp::Discard,
                    },
                })],
                ..Default::default()
            });
            if !vertices.is_empty() {
                let buffer = self.device.create_buffer_init(&util::BufferInitDescriptor {
                    label: None,
                    contents: bytemuck::cast_slice(vertices),
                    usage: BufferUsages::VERTEX,
                });
                pass.set_pipeline(&self.pipeline);
                pass.set_vertex_buffer(0, buffer.slice(..));
                pass.draw(0..vertices.len() as u32, 0..1);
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
        self.device.poll(Maintain::Wait);
        rx.recv()??;
        let pixels = slice.get_mapped_range().to_vec();
        self.readback.unmap();
        Ok(pixels)
    }
}
