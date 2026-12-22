//! Output frame: appends render packets and tessellates camera-facing strips.
use super::Point;
use std::f32::consts::TAU;

pub(super) struct Frame<'a> {
    pub(super) out: &'a mut Vec<f32>,
    pub(super) origin: Point,
    pub(super) rgb: Point,
    pub(super) peak: f32,
    pub(super) subdivision_divisor: usize,
}

impl Frame<'_> {
    pub(super) fn vertex(&mut self, p: Point, size: f32, alpha: f32, heat: f32, kind: f32, u: f32) {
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
    pub(super) fn strip(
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

    pub(super) fn ring(&mut self, r: f32, y: f32, tilt: f32, width: f32, alpha: f32) {
        let (s, c) = tilt.sin_cos();
        self.strip(96, width, alpha, true, |u| {
            let (a, b) = (TAU * u).sin_cos();
            [r * b, y + r * a * c, r * a * s]
        });
    }
}
