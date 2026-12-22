//! Seeded billboard particles shed along each shape's curves.
use super::{details, frame::Frame, paths::path};
use crate::Shape;

// Index-addressable noise keeps the first N particles identical across quality levels.
fn noise(mut x: u32) -> f32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    ((x ^ (x >> 16)) >> 8) as f32 / 16_777_216.0
}

pub(super) fn particles(frame: &mut Frame, shape: Shape, t: f32, seed: u32, count: u32) {
    for i in 0..count {
        let key = seed.wrapping_add(i.wrapping_mul(0x9e3779b9));
        let rand = |k| noise(key ^ k);

        use Shape::*;
        let speed = match shape {
            Feather | Shadow | Tide | Current | Bloom => 1.0,
            Fang | Collapse | Thrust | Hammer => 4.0,
            _ => 2.0,
        };
        let age = (t * speed + rand(1)).fract();
        let lanes = details::lanes(shape) as f32;
        let lane = match shape {
            Shatter | Conductor | Fang | Collapse | Crown | Prism | Bloom | Reveal | Furnace => {
                (rand(2) * lanes).floor() / lanes
            }
            _ => rand(2),
        };
        let u = match shape {
            Vortex | Collapse | Hammer | Feather => 1.0 - age,
            Furnace | Cleave | Pulse | Dome | Ward | Gate => rand(3),
            Shatter | Thrust | Reveal => age * age,
            Shape::Arc | Shape::Rift | Shape::Seal => rand(3),
            _ => age,
        };
        let mut p = path(shape, t, u, lane);

        let dispersion = match shape {
            Furnace | Crown | Bloom | Ward => {
                p[1] += age * age * 0.91;
                0.56
            }
            Shatter | Feather => {
                p[1] -= age * age * 0.65;
                0.68
            }
            Current | Tide => {
                p[1] += age * age * 0.63;
                0.53
            }
            Hammer => {
                p[0] += age * age * rand(10);
                0.61
            }
            Fang | Conductor | Collapse | Thrust | Gate | Prism => 0.41,
            Shadow => 1.24,
            _ => 1.0,
        };
        let spread = 0.035 + dispersion * age * age * (0.36 + rand(4));
        for (j, v) in p.iter_mut().enumerate() {
            *v += spread * (2.0 * rand(5 + j as u32) - 1.0);
        }
        if matches!(shape, Shape::Arc | Shape::Seal) {
            p[1] += age * age * 0.8;
        }
        let glow = i % 12 == 0;
        let size = if glow {
            0.25 + 0.4 * rand(8)
        } else {
            0.04 + 0.11 * rand(8).powi(2)
        };
        let alpha = 4.0 * age * (1.0 - age) * if glow { 0.2 } else { 0.98 };
        frame.vertex(
            p,
            size,
            alpha,
            if glow { 0.0 } else { 0.48 * rand(9) },
            0.0,
            age,
        );
    }
}
