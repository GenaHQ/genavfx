//! Strip geometry and lane counts for the shapes beyond the ten base ones.

use super::{
    frame::Frame,
    library::{curve, polar},
};
use crate::Shape::{self, *};
use std::f32::consts::TAU;

pub(super) fn lanes(shape: Shape) -> usize {
    match shape {
        Furnace | Shatter | Reveal => 16,
        Crown | Collapse | Bloom => 10,
        Fang | Conductor | Shadow | Gate => 3,
        Current | Thrust | Dome => 8,
        Prism => 6,
        Feather => 1,
        _ => 4,
    }
}

pub(super) fn geometry(f: &mut Frame, shape: Shape, t: f32) {
    let phase = TAU * t;
    let pulse = phase.cos();
    let (steps, width, major) = match shape {
        Furnace => (36, 0.19, 2),
        Crown => (12, 0.36, 1),
        Shatter => (16, 0.24, 2),
        Fang => (96, 0.4, 3),
        Conductor => (108, 0.16, 1),
        Collapse => (64, 0.23, 2),
        Tide => (108, 0.26, 2),
        Current => (64, 0.35, 3),
        Feather => (64, 0.1, 1),
        Gate => (144, 0.22, 3),
        Pulse => (16, 0.21, 1),
        Shadow => (84, 0.46, 1),
        Cleave => (80, 0.51, 4),
        Thrust => (16, 0.26, 4),
        Hammer => (80, 0.39, 2),
        Prism => (8, 0.18, 2),
        Dome => (48, 0.13, 3),
        Ward => (96, 0.17, 4),
        Bloom => (44, 0.21, 2),
        Reveal => (8, 0.28, 4),
        _ => unreachable!(),
    };
    let closed = matches!(shape, Tide | Gate | Ward);
    let n = lanes(shape);
    for i in 0..n {
        let path = |u| curve(shape, t, u, i as f32 / n as f32);
        if i % major == 0 {
            f.strip(steps, width * (1.0 + 0.17 * pulse), 0.53, closed, path);
            f.strip(steps, 0.047, 0.92, closed, path);
        } else {
            f.strip(steps, 0.034, 0.75, closed, path);
        }
    }
    match shape {
        Furnace => {
            for r in [0.75, 0.94, 1.02] {
                f.ring(
                    r + 0.06 * pulse,
                    0.0,
                    0.0,
                    if r < 0.9 { 0.41 } else { 0.042 },
                    0.9,
                );
            }
        }
        Crown | Dome | Bloom => {
            for r in [0.98, 1.0, 1.14] {
                let radius = match shape {
                    Crown => 1.42,
                    Dome => 2.07,
                    _ => 1.17,
                };
                f.ring(r * radius, -1.05, 1.31, 0.045, 0.85);
            }
        }
        Shatter | Collapse | Pulse | Tide => {
            for i in 0..3 {
                let age = (t + i as f32 / 3.0).fract();
                let progress = if shape == Collapse { 1.0 - age } else { age };
                let tilt = match shape {
                    Pulse => 1.35,
                    Tide => 0.94,
                    _ => 0.24,
                };
                f.ring(
                    0.14 + progress * 2.17,
                    0.0,
                    tilt,
                    0.12 - 0.08 * progress,
                    3.2 * age * (1.0 - age),
                );
            }
        }
        Conductor => {
            f.strip(96, 0.062, 1.0, false, |u| {
                [0.11 * (phase + u * 86.0).cos(), 4.3 * u - 2.15, 0.0]
            });
            for y in [-1.79, 1.79] {
                f.ring(1.53, y, 1.34, 0.094, 0.93);
            }
        }
        Feather => {
            for i in 1..21 {
                let start = i as f32 / 23.0;
                let [x, y, z] = curve(shape, t, start, 0.0);
                for side in [-1.0, 1.0] {
                    let span = side * 3.2 * start * (1.0 - start);
                    f.strip(12, 0.074, 0.93, false, |u| {
                        [
                            x + span * u,
                            y + 0.72 * u - 0.21 * u * u - span * u * 0.35,
                            z + span * u * 0.32,
                        ]
                    });
                }
            }
        }
        Gate | Prism | Ward | Reveal => {
            let r = match shape {
                Gate => 0.72,
                Prism => 1.83,
                Ward => 0.96,
                _ => 0.56,
            };
            f.ring(r, 0.0, 0.0, 0.039, 0.87);
            let sides = if shape == Ward { 5 } else { 4 };
            f.strip(16 * sides, 0.059, 1.0, true, |u| {
                let angle = TAU * u;
                let radius = r * (0.68 + 0.27 * (angle * sides as f32).cos());
                polar(radius, angle - phase, 0.1)
            });
            for i in 0..24 {
                f.strip(4, 0.036, 0.9, false, |u| {
                    polar(r + 0.04 + 0.17 * u, TAU * i as f32 / 24.0 + phase, 0.0)
                });
            }
        }
        Hammer => {
            for i in 0..3 {
                f.strip(64, 0.13, 0.95, true, |u| {
                    let [x, y, z] = polar(
                        0.53 + 0.11 * (5.0 * u * TAU + phase).sin(),
                        TAU * u + i as f32 * 2.1,
                        0.0,
                    );
                    [1.06 + x, y - 1.26 + 0.38 * pulse, z]
                });
            }
        }
        Thrust | Current => {
            for i in 0..3 {
                let age = (t + i as f32 / 3.0).fract();
                let [x, y, z] = curve(shape, t, age, 0.0);
                f.strip(48, 0.048, 3.2 * age * (1.0 - age), true, |u| {
                    let (s, c) = (TAU * u).sin_cos();
                    [x + 0.19 * c, y + 0.77 * s, z + c]
                });
            }
        }
        Fang | Cleave | Shadow => {
            for i in 0..9 {
                let u = 0.14 + i as f32 * 0.09;
                let [x, y, z] = curve(shape, t, u, 0.0);
                let angle = phase + i as f32 * 2.4;
                f.strip(16, 0.046, 0.84, false, |v| {
                    let [dx, dy, _] = polar(v * 0.65, angle + 0.26 * (13.0 * v).sin(), 0.0);
                    [x + dx, y + dy, z]
                });
            }
        }
        _ => unreachable!(),
    }
}
