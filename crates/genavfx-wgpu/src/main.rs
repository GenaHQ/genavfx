//! Offscreen native renderer that writes effect frames as PNG files.
//!
//! Usage: `genavfx-wgpu <effect.genavfx.json> <output.png> <timeSeconds> [...]`, repeating the
//! three arguments per frame. Each frame is 384 × 320 pixels with straight alpha, rendered at the
//! origin with the authored seed. Existing output files are not overwritten. Times must be finite and
//! nonnegative. A non-looping effect past its duration yields a transparent image.

mod gpu;

use genavfx_core::{Effect, render};
use std::{env, fs, io::BufWriter};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
type Vertex = [f32; 10];
const WIDTH: u32 = 384;
const HEIGHT: u32 = 320;

// A contiguous instance prefix followed by the strip triangle list.
fn batch(packets: &[f32], vertices: &mut Vec<Vertex>) -> usize {
    vertices.clear();
    let (rows, tail) = packets.as_chunks::<10>();
    debug_assert!(tail.is_empty());
    vertices.extend(rows.iter().filter(|r| r[8] == 0.).copied());
    let dots = vertices.len();
    let mut previous = [[0.; 10]; 2];
    let mut strips = rows.iter().filter(|r| r[8] != 0.);
    while let Some(left) = strips.next() {
        let mut a = *left;
        let mut b = *strips.next().expect("core emits paired strip vertices");
        a[3] = -1.;
        b[3] = 1.;
        // A reset to u=0 starts a new disconnected strip.
        if a[9] != 0. {
            vertices.extend([previous[0], previous[1], a, a, previous[1], b]);
        }
        previous = [a, b];
    }
    dots
}

fn save(path: &str, mut rgba: Vec<u8>) -> Result<()> {
    // PNG stores straight alpha. Saturate overbright additive highlights.
    for pixel in rgba.as_chunks_mut::<4>().0 {
        let a = u32::from(pixel[3]);
        for channel in &mut pixel[..3] {
            *channel = (u32::from(*channel) * 255 + a / 2)
                .checked_div(a)
                .unwrap_or(0)
                .min(255) as u8;
        }
    }
    let mut encoder = png::Encoder::new(BufWriter::new(fs::File::create_new(path)?), WIDTH, HEIGHT);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header()?;
    writer.write_image_data(&rgba)?;
    writer.finish()?;
    Ok(())
}

fn main() -> Result<()> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    let (frames, tail) = args.as_chunks::<3>();
    if frames.is_empty() || !tail.is_empty() {
        return Err(
            "Usage: genavfx-wgpu <effect.genavfx.json> <output.png> <timeSeconds> [...]".into(),
        );
    }
    let mut packets = Vec::new();
    let mut vertices = Vec::new();
    let mut renderer = pollster::block_on(gpu::Renderer::new())?;
    for [input, output, time] in frames {
        let effect = Effect::parse(&fs::read_to_string(input)?)?;
        let seconds: f32 = time.parse()?;
        if !seconds.is_finite() || seconds < 0. {
            return Err("Time must be finite and nonnegative".into());
        }
        packets.clear();
        if let Some(sample) = effect.sample_time(seconds) {
            render(&effect, [0.; 3], effect.seed, sample, &mut packets)?;
        }
        let dots = batch(&packets, &mut vertices);
        save(output, renderer.draw(&vertices, dots)?)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn disconnected_strips_and_billboard() {
        let mut packets = Vec::new();
        for kind in [1., 2.] {
            for u in [0., 1.] {
                for side in [-1., 1.] {
                    packets.extend([u, side, 0., 0.5, 1., 1., 1., 1., kind, u]);
                }
            }
        }
        packets.extend([1., 2., 0., 0.25, 1., 1., 1., 1., 0., 0.]);
        let mut vertices = Vec::new();
        assert_eq!(batch(&packets, &mut vertices), 1);
        assert_eq!(vertices.len(), 13);
        assert_eq!(vertices[0][..4], [1., 2., 0., 0.25]);
        for (i, quad) in vertices[1..].as_chunks::<6>().0.iter().enumerate() {
            assert!(quad.iter().all(|v| v[8] == (i + 1) as f32));
        }
    }
}
