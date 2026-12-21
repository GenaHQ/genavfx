use super::{Effect, Shape};
use std::f32::consts::{PI, TAU};

mod details;
mod library;

type Point = [f32; 3];

fn linear(hex: &str) -> Point {
    let packed = u32::from_str_radix(&hex[1..], 16).expect("validated effect color");
    [16, 8, 0].map(|shift| {
        let v = ((packed >> shift) & 255u32) as f32 / 255.0;
        if v <= 0.04045 {
            v / 12.92
        } else {
            ((v + 0.055) / 1.055).powf(2.4)
        }
    })
}

// Index-addressable noise keeps the first N particles identical across quality levels.
fn noise(mut x: u32) -> f32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    ((x ^ (x >> 16)) >> 8) as f32 / 16_777_216.0
}

struct Frame<'a> {
    out: &'a mut Vec<f32>,
    origin: Point,
    rgb: Point,
    peak: f32,
    subdivision_divisor: usize,
}

impl Frame<'_> {
    fn vertex(&mut self, p: Point, size: f32, alpha: f32, heat: f32, kind: f32, u: f32) {
        let [r, g, b] = self.rgb.map(|c| c + heat * self.peak);
        self.out.extend_from_slice(&[
            self.origin[0] + p[0],
            self.origin[1] + p[1],
            self.origin[2] + p[2],
            size,
            r,
            g,
            b,
            alpha,
            kind,
            u,
        ]);
    }

    // Use the projected tangent so turning points stay continuous in the preview.
    fn strip(
        &mut self,
        segments: usize,
        width: f32,
        opacity: f32,
        closed: bool,
        path: impl Fn(f32) -> Point,
    ) {
        let segments = (segments / self.subdivision_divisor).max(4);
        let mut prev = path(-1.0 / segments as f32);
        let mut p = path(0.0);
        for i in 0..=segments {
            let u = i as f32 / segments as f32;
            let next = path((i + 1) as f32 / segments as f32);
            let (nx, ny) = (prev[1] - next[1], next[0] - prev[0]);
            let taper = if closed { 1.0 } else { 4.0 * u * (1.0 - u) };
            let span = width * taper;
            let scale = 0.5 * span / (nx * nx + ny * ny).sqrt().max(1e-6);
            for side in [-scale, scale] {
                let q = [p[0] + nx * side, p[1] + ny * side, p[2]];
                self.vertex(
                    q,
                    span,
                    opacity * taper,
                    if width < 0.08 { 0.35 } else { 0.0 },
                    if closed { 2.0 } else { 1.0 },
                    u,
                );
            }
            prev = p;
            p = next;
        }
    }

    fn ring(&mut self, r: f32, y: f32, tilt: f32, width: f32, alpha: f32) {
        let (s, c) = tilt.sin_cos();
        self.strip(96, width, alpha, true, |u| {
            let (a, b) = (TAU * u).sin_cos();
            [r * b, y + r * a * c, r * a * s]
        });
    }
}

// Each path is shared by the luminous spine and its stream of shed particles.
fn path(shape: Shape, t: f32, u: f32, lane: f32) -> Point {
    let phase = TAU * t;
    let a = phase + TAU * lane;
    let bell = 4.0 * u * (1.0 - u);
    let ripple = (a + u * TAU).sin();
    match shape {
        Shape::Arc => {
            let theta = (u - 0.5) * 2.82 + 0.24 * phase.sin() + lane * 0.18;
            let r = 2.25 + lane * 0.18 * ripple;
            let x = r * theta.sin();
            let y = r * theta.cos() - 1.24;
            [0.9 * x - 0.44 * y, 0.44 * x + 0.9 * y, 0.48 * ripple]
        }
        Shape::Needle => {
            let x = 4.9 * u - 2.45;
            [
                x,
                0.32 * x + lane * bell * 0.46 * (a + 8.0 * u).cos(),
                lane * bell * 0.6 * ripple,
            ]
        }
        Shape::Ascension | Shape::Cyclone => {
            let (r, angle) = if matches!(shape, Shape::Ascension) {
                (0.82 - 0.55 * bell + 0.1 * ripple, TAU * 1.15 * u - a)
            } else {
                (0.13 + 1.75 * u * u, TAU * 2.35 * u - a)
            };
            [
                r * angle.cos(),
                3.95 * u - 1.86 + 0.22 * r * angle.sin(),
                r * angle.sin(),
            ]
        }
        Shape::Burst => {
            let angle = lane * TAU + 0.12 * phase.sin();
            let r = u * (1.65 + 0.56 * (angle * 7.0 + phase).cos());
            [
                r * angle.cos(),
                r * angle.sin(),
                r * (angle * 5.0).sin() * 0.51,
            ]
        }
        Shape::Vortex => {
            let angle = a + 7.2 * u;
            let r = 0.21 + 2.0 * u * u;
            [
                r * angle.cos(),
                r * angle.sin() * 0.84,
                0.65 * bell - 0.5 * r * angle.sin(),
            ]
        }
        Shape::Halo => {
            let angle = u * TAU + phase;
            let tilt = 0.44 + 0.86 * (a + angle).sin();
            [
                1.82 * angle.cos(),
                1.82 * angle.sin() * tilt.cos(),
                1.82 * angle.sin() * tilt.sin(),
            ]
        }
        Shape::Rift => {
            let crack = (41.0 * u + phase * 2.0).sin() + 0.54 * (115.0 * u - phase * 4.0).cos();
            [
                1.52 * u - 0.76 + bell * (0.16 * crack + lane * 0.36 * ripple),
                4.32 * u - 2.16,
                0.54 * ripple * lane,
            ]
        }
        Shape::Fountain => {
            let r = 2.44 * u;
            [
                r * a.cos(),
                bell * (2.65 + 0.8 * (a * 3.0).sin()) - 1.56 + 0.21 * r * a.sin(),
                r * a.sin(),
            ]
        }
        Shape::Seal => {
            let r = 1.23 + 0.4 * (6.0 * TAU * u).cos();
            let angle = TAU * u + phase;
            [r * angle.cos(), r * angle.sin(), 0.17 * ripple]
        }
        _ => library::curve(shape, t, u, lane),
    }
}

fn geometry(frame: &mut Frame, shape: Shape, t: f32) {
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

fn particles(frame: &mut Frame, shape: Shape, t: f32, seed: u32, count: u32) {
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

pub fn render(
    e: &Effect,
    position: Point,
    seed: u32,
    time: f32,
    out: &mut Vec<f32>,
) -> Result<(), String> {
    render_detail(e, position, seed, time, e.emission, 3, out)
}

/// Particle budgets may reach zero without removing the effect's identifying geometry.
pub fn render_detail(
    e: &Effect,
    position: Point,
    seed: u32,
    time: f32,
    count: u32,
    tier: u32,
    out: &mut Vec<f32>,
) -> Result<(), String> {
    if tier > 3
        || count > e.emission
        || !super::valid_color(&e.color)
        || !(1..=2000).contains(&e.emission)
        || !(0.1..=60.).contains(&e.duration)
        || !(0.0..=3.).contains(&e.intensity)
        || !time.is_finite()
        || !position.iter().all(|x| x.is_finite())
    {
        return Err("Invalid rendering parameters".into());
    }
    let rgb = linear(&e.color).map(|v| v * e.intensity);
    let mut frame = Frame {
        out,
        origin: position,
        subdivision_divisor: [4, 2, 1, 1][tier as usize],
        rgb,
        peak: rgb[0].max(rgb[1]).max(rgb[2]),
    };
    let t = time / e.duration;
    geometry(&mut frame, e.shape, t);
    frame.out.reserve(count as usize * 10);
    particles(&mut frame, e.shape, t, seed, count);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample(shape: Shape, seed: u32, count: u32) -> Vec<f32> {
        let mut out = Vec::new();
        let mut frame = Frame {
            out: &mut out,
            origin: [0.0; 3],
            rgb: linear("#ff6000"),
            peak: 1.0,
            subdivision_divisor: 1,
        };
        geometry(&mut frame, shape, 0.42);
        particles(&mut frame, shape, 0.42, seed, count);
        out
    }

    #[test]
    fn paired_strips_are_bounded_and_complete() {
        use Shape::*;
        for shape in [
            Arc, Needle, Ascension, Burst, Vortex, Halo, Rift, Fountain, Cyclone, Seal,
        ] {
            let data = sample(shape, 0, 0);
            assert_eq!(data.len() % 20, 0);
            let mut last = 1.0;
            for pair in data.as_chunks::<20>().0 {
                assert!(pair.iter().all(|v| v.is_finite()));
                assert_eq!(pair[9], pair[19]);
                assert_eq!(pair[8], pair[18]);
                if last == 1.0 {
                    assert_eq!(pair[9], 0.0);
                } else {
                    assert!(pair[9] > last);
                }
                last = pair[9];
            }
            assert_eq!(last, 1.0);
        }
    }

    #[test]
    fn seed_replays_across_emission_budgets() {
        let small = sample(Shape::Arc, u32::MAX, 16);
        let large = sample(Shape::Arc, u32::MAX, 128);
        assert!(large.starts_with(&small));
        assert_ne!(small, sample(Shape::Arc, 0, 16));
    }
}
