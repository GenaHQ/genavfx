//! Strip and ring geometry for the ten base shapes. Remaining shapes defer to `details`.
use super::{details, frame::Frame, paths::path};
use crate::Shape;
use std::f32::consts::{PI, TAU};

pub(super) fn geometry(frame: &mut Frame, shape: Shape, t: f32) {
    let pulse = (TAU * t).sin();
    let (lanes, segments) = match shape {
        Shape::Burst => (24, 8),
        Shape::Fountain => (9, 44),
        Shape::Vortex | Shape::Cyclone => (3, 96),
        Shape::Halo => (3, 96),
        Shape::Seal => (1, 144),
        Shape::Arc | Shape::Needle | Shape::Ascension | Shape::Rift => (5, 84),
        _ => return details::geometry(frame, shape, t),
    };
    for i in 0..lanes {
        let lane = i as f32 / lanes as f32;
        let curve = |u| path(shape, t, u, lane);
        let major = match shape {
            Shape::Burst => i % 6 == 0,
            Shape::Vortex | Shape::Halo | Shape::Cyclone => true,
            _ => i == 0,
        };
        let closed = matches!(shape, Shape::Seal | Shape::Halo);
        if major {
            let width = match shape {
                Shape::Arc => 0.62,
                Shape::Rift => 0.49,
                Shape::Burst | Shape::Halo | Shape::Seal => 0.17,
                _ => 0.32,
            };
            frame.strip(segments, width * (1.0 + 0.16 * pulse), 0.42, closed, curve);
            frame.strip(segments, 0.064, 1.0, closed, curve);
        } else {
            frame.strip(segments, 0.028, 0.73, closed, curve);
        }
    }
    match shape {
        Shape::Ascension | Shape::Cyclone | Shape::Fountain => {
            frame.ring(1.17 + 0.12 * pulse, -1.66, 1.21, 0.056, 0.84);
            frame.ring(1.42, -1.66, 1.21, 0.021, 0.66);
        }
        Shape::Seal => {
            for r in [0.48, 0.81, 1.65, 1.92] {
                frame.ring(r, 0.0, 0.0, 0.036, 0.93);
            }
            for i in 0..36 {
                let angle = TAU * (i as f32 / 36.0 - t);
                let length = if i % 3 == 0 { 0.26 } else { 0.13 };
                frame.strip(4, 0.047, 1.0, false, |u| {
                    let r = 1.78 + length * (u - 0.5);
                    [r * angle.cos(), r * angle.sin(), 0.0]
                });
            }
        }
        Shape::Burst => {
            for age in [t, (t + 0.5).fract()] {
                frame.ring(
                    0.1 + 2.28 * age,
                    0.0,
                    0.37,
                    0.16 - 0.12 * age,
                    (PI * age).sin().max(0.0),
                );
            }
        }
        Shape::Vortex => frame.ring(0.27 + 0.04 * pulse, 0.0, 0.57, 0.082, 0.95),
        _ => {}
    }
}
