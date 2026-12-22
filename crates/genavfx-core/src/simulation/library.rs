//! Centerline curves for the shapes beyond the ten base ones.

use super::Point;
use crate::Shape::{self, *};
use std::f32::consts::{PI, TAU};

pub(super) fn polar(r: f32, angle: f32, z: f32) -> Point {
    let (s, c) = angle.sin_cos();
    [r * c, r * s, z]
}

// Triangular kinks keep bolt corners sharp even with reduced subdivisions.
fn zig(x: f32) -> f32 {
    4.0 * (x.rem_euclid(1.0) - 0.5).abs() - 1.0
}

pub(super) fn curve(shape: Shape, t: f32, u: f32, lane: f32) -> Point {
    let phase = t * TAU;
    let a = TAU * lane;
    let wave = (phase + a).sin();
    let bell = 4.0 * u * (1.0 - u);
    let v = 2.0 * u - 1.0;
    let bolt = 0.26 * zig(5.0 * u + wave * 0.33) + 0.11 * zig(13.0 * u - phase.sin());
    match shape {
        Furnace => {
            let angle = a + phase + 0.62 * v;
            let r = 0.92 + bell * (0.59 + 0.4 * (3.0 * a + phase).sin());
            polar(r, angle, 0.38 * (angle * 2.0).cos())
        }
        Crown => {
            let (s, c) = (a + phase).sin_cos();
            let r = 1.42 + 0.37 * u;
            [
                c * r,
                -1.12 + 0.38 * s + u * (2.2 + 0.72 * (a * 5.0).cos()),
                r * s,
            ]
        }
        Shatter => {
            let r = 0.92 + 0.48 * (phase + a * 4.0).sin() + u * (0.85 + 0.4 * (a * 7.0).cos());
            polar(r, a + 0.24 * phase.sin() + 0.12 * bell, 0.77 * wave)
        }
        Fang => {
            let branch = if lane == 0.0 {
                0.0
            } else {
                (u - 0.25).max(0.0) * 2.1 * a.sin()
            };
            [
                1.46 * v + bell * (zig(u * 2.0) * 0.7 + bolt) + branch,
                1.86 * v - branch * 0.46,
                bolt + 0.23 * a.cos(),
            ]
        }
        Conductor => {
            let angle = phase + a + u * TAU * 1.6;
            let r = 1.56 - bell + bolt;
            [r * angle.cos(), 3.72 * u - 1.86 + bolt, r * angle.sin()]
        }
        Collapse => {
            let r = 0.21 + u * (1.65 + 0.42 * wave);
            polar(r, a + 0.33 * phase.cos() + bell * (0.52 + bolt), bolt)
        }
        Tide => {
            let angle = TAU * u + phase;
            let r = 1.36 + lane + 0.16 * (4.0 * angle + a + phase).sin();
            [
                r * angle.cos(),
                0.63 * r * angle.sin() + 0.32 * (3.0 * angle - a).sin(),
                r * angle.sin(),
            ]
        }
        Current => {
            let angle = phase + a - TAU * u;
            [
                4.96 * u - 2.48,
                0.72 * (7.0 * u - phase).sin() + angle.sin() * (0.8 - 0.53 * bell),
                0.6 * angle.cos(),
            ]
        }
        Feather => {
            let y = 1.96 * v;
            let x = 0.38 * (3.7 * u + phase).sin() + 0.76 * v + 0.32 * phase.cos();
            [x + lane * 0.54 * bell, y + lane * 0.23 * bell, 0.36 * wave]
        }
        Gate => {
            let theta = TAU * u;
            let r = 1.18 + 0.26 * lane + 0.055 * (12.0 * theta + phase + a).cos();
            [r * theta.cos(), 1.45 * r * theta.sin(), 0.22 * wave]
        }
        Pulse => {
            let x = (1.0 - v.abs()) * (1.0 + 0.22 * phase.cos());
            [x * (a + phase).cos(), 1.8 * v, x * (a + phase).sin()]
        }
        Shadow => {
            let angle = 6.0 * u - phase + a * 0.5;
            [
                1.25 * angle.cos() + 0.48 * (15.0 * u - phase).sin(),
                1.94 * v + 0.24 * wave,
                angle.sin(),
            ]
        }
        Cleave => {
            let theta = 2.03 * v + 0.94 * phase.cos() - 0.56;
            let r = 2.03 - lane * 0.83 * bell;
            [r * theta.cos() - 0.48, r * theta.sin() * 0.85, 0.5 * v]
        }
        Thrust => {
            let r = 0.66 * (1.0 - u) * (1.0 + 0.29 * wave);
            [
                4.6 * u - 2.42 + 0.42 * phase.sin(),
                r * (a + phase).cos() + 0.4 * v,
                r * (a + phase).sin(),
            ]
        }
        Hammer => {
            let d = 0.26 * bell * (a + phase + 13.0 * u).sin();
            [
                1.06 - 2.85 * u + d,
                -1.26 + 3.3 * u + d + 0.38 * phase.cos(),
                0.45 * wave * bell,
            ]
        }
        Prism => {
            let p = polar(1.91, a + phase, 0.0);
            let q = polar(1.91, a + phase + TAU / 3.0, 0.0);
            [
                p[0] + (q[0] - p[0]) * u,
                p[1] + (q[1] - p[1]) * u,
                0.5 * bell * wave,
            ]
        }
        Dome => {
            let (s, c) = (PI * u).sin_cos();
            let (x, z) = (phase + a * 0.5).sin_cos();
            [2.07 * c * x, 2.6 * s - 1.0 + 0.52 * c * z, 2.07 * c * z]
        }
        Ward => {
            let theta = TAU * u;
            let r = 1.41 - 0.24 * lane + 0.16 * (5.0 * theta + phase).sin();
            [
                r * theta.cos(),
                r * theta.sin() - 0.37 * theta.sin().powi(8),
                0.22 * wave,
            ]
        }
        Bloom => {
            let radius = 1.98 * bell * (0.8 + 0.22 * phase.sin());
            let theta = a + phase + 0.48 * v;
            [
                radius * theta.cos(),
                -1.12 + bell * (1.94 + 0.86 * theta.sin()) + 0.54 * v,
                radius * theta.sin(),
            ]
        }
        Reveal => {
            let angle = a + 0.09 * phase.sin();
            let r = 0.43 + u * (1.18 + 0.53 * (a * 4.0).cos() + 0.18 * wave);
            polar(r, angle, 0.3 * wave)
        }
        _ => unreachable!("handled by base paths"),
    }
}
