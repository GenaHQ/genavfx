//! Centerline curves for the ten base shapes. Remaining shapes defer to `library`.
use super::{Point, library};
use crate::Shape;
use std::f32::consts::TAU;

// Each path is shared by the luminous spine and its stream of shed particles.
pub(super) fn path(shape: Shape, t: f32, u: f32, lane: f32) -> Point {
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
