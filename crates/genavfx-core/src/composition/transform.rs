//! Layer transforms and encoding of the 17-value instance stream.

use super::Layer;
type V = [f32; 3];
type Q = [f32; 4];
fn product([x, y, z, w]: Q, [a, b, c, d]: Q) -> Q {
    [
        w * a + x * d + y * c - z * b,
        w * b + y * d + z * a - x * c,
        w * c + z * d + x * b - y * a,
        w * d - x * a - y * b - z * c,
    ]
}
fn euler(v: V) -> Q {
    let [(x, a), (y, b), (z, c)] = v.map(|angle| (angle * 0.5).sin_cos());
    [
        x * b * c + a * y * z,
        a * y * c - x * b * z,
        a * b * z + x * y * c,
        a * b * c - x * y * z,
    ]
}
fn linear(hex: &str) -> V {
    std::array::from_fn(|i| {
        let j = 1 + 2 * i;
        let v = u8::from_str_radix(&hex[j..j + 2], 16).unwrap() as f32 / 255.;
        if v <= 0.04045 {
            v / 12.92
        } else {
            ((v + 0.055) / 1.055).powf(2.4)
        }
    })
}
pub(super) struct Frame<'a> {
    kind: super::Kind,
    quality: f32,
    position: V,
    scale: V,
    rotation: Q,
    rgb: V,
    opacity: f32,
    out: &'a mut Vec<f32>,
}
impl<'a> Frame<'a> {
    /// Prepares a layer for color progress `u` (0–1) and a fade factor capped at 1.
    pub fn new(l: &'a Layer, u: f32, fade: f32, out: &'a mut Vec<f32>) -> Self {
        let a = linear(&l.color);
        let b = linear(&l.end_color);
        Self {
            kind: l.kind,
            quality: l.quality as u8 as f32,
            position: l.position.map(|v| v as f32),
            scale: l.scale.map(|v| v as f32),
            rotation: euler(l.rotation.map(|v| v as f32)),
            rgb: std::array::from_fn(|i| a[i] * (1. - u) + b[i] * u),
            opacity: l.opacity as f32 * fade.min(1.),
            out,
        }
    }
    /// Appends one instance given a geometry ID, local position, XYZ Euler rotation and scale.
    pub fn emit(&mut self, id: u8, p: V, r: V, s: V, alpha: f32) {
        let scale = self.scale;
        let [x, y, z, w] = self.rotation;
        let point = [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2], 0.];
        let world = product(product(self.rotation, point), [-x, -y, -z, w]);
        self.out.extend([id as f32, self.kind as u8 as f32]);
        for (i, v) in world[..3].iter().enumerate() {
            self.out.push(self.position[i] + v);
        }
        self.out.extend(product(self.rotation, euler(r)));
        self.out.extend(s.iter().zip(scale).map(|(a, b)| a * b));
        self.out.extend(self.rgb);
        self.out.push(self.opacity * alpha.clamp(0., 1.));
        self.out.push(self.quality);
    }
    // Align a Y-axis mesh between endpoints after applying anisotropic layer scale.
    pub fn segment(&mut self, id: u8, a: V, b: V, width: f32, depth: f32, alpha: f32) {
        let s = self.scale;
        let [x, y, z]: V = std::array::from_fn(|i| (b[i] - a[i]) * s[i]);
        let length = x.hypot(z).hypot(y);
        if length < 1e-6 {
            return;
        }
        let center = std::array::from_fn(|i| (a[i] + b[i]) * 0.5);
        self.emit(
            id,
            center,
            [z.atan2(y), 0., (-x / length).clamp(-1., 1.).asin()],
            [width, length / s[1], depth],
            alpha,
        );
    }
}
