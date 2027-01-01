//! Vector, quaternion and noise helpers of the particle stage.

pub(super) type Vec3 = [f32; 3];
pub(super) type Quat = [f32; 4];

pub(super) fn add(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub(super) fn sub(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub(super) fn scale(a: Vec3, s: f32) -> Vec3 {
    a.map(|v| v * s)
}
pub(super) fn dot(a: Vec3, b: Vec3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub(super) fn cross(a: Vec3, b: Vec3) -> Vec3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub(super) fn length(a: Vec3) -> f32 {
    dot(a, a).sqrt()
}
pub(super) fn normalize(a: Vec3) -> Vec3 {
    let l = length(a);
    if l > 1e-6 {
        scale(a, 1.0 / l)
    } else {
        [0.0; 3]
    }
}

/// Rotates `v` by the unit quaternion `q`.
pub(super) fn rotate(q: Quat, v: Vec3) -> Vec3 {
    let u = [q[0], q[1], q[2]];
    let t = scale(cross(u, v), 2.0);
    add(add(v, scale(t, q[3])), cross(u, t))
}
pub(super) fn conjugate(q: Quat) -> Quat {
    [-q[0], -q[1], -q[2], q[3]]
}
pub(super) fn multiply(a: Quat, b: Quat) -> Quat {
    [
        a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
        a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
        a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ]
}
/// Rotation of `angle` radians about the unit `axis`.
pub(super) fn turn(axis: Vec3, angle: f32) -> Quat {
    let (s, c) = (angle * 0.5).sin_cos();
    [axis[0] * s, axis[1] * s, axis[2] * s, c]
}

/// Shortest rotation between two unit vectors.
pub(super) fn between(from: Vec3, to: Vec3) -> Quat {
    let w = 1.0 + dot(from, to);
    if w < 1e-5 {
        // Opposite directions: half a turn about any axis across them.
        let side = if from[0].abs() < 0.9 {
            [1.0, 0.0, 0.0]
        } else {
            [0.0, 0.0, 1.0]
        };
        let [x, y, z] = normalize(cross(from, side));
        return [x, y, z, 0.0];
    }
    let [x, y, z] = cross(from, to);
    let size = (x * x + y * y + z * z + w * w).sqrt();
    [x / size, y / size, z / size, w / size]
}

/// Random source of one particle: a hash, so a draw depends only on its key and channel.
#[derive(Clone, Copy)]
pub(super) struct Noise(pub(super) u32);

impl Noise {
    pub(super) fn of(seed: u32, index: u32) -> Self {
        Self(seed ^ index.wrapping_mul(0x9e37_79b9).rotate_left(7))
    }
    /// Uniform value in 0–1.
    pub(super) fn unit(self, channel: u32) -> f32 {
        let mut x = self.0.wrapping_add(channel.wrapping_mul(0x85eb_ca6b));
        x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
        x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
        ((x ^ (x >> 16)) >> 8) as f32 / 16_777_216.0
    }
    pub(super) fn range(self, channel: u32, [low, high]: [f32; 2]) -> f32 {
        low + (high - low) * self.unit(channel)
    }
    /// Uniform direction on the unit sphere. Uses `channel` and the next one.
    pub(super) fn direction(self, channel: u32) -> Vec3 {
        let y = 2.0 * self.unit(channel) - 1.0;
        let (s, c) = (std::f32::consts::TAU * self.unit(channel + 1)).sin_cos();
        let r = (1.0 - y * y).max(0.0).sqrt();
        [r * c, y, r * s]
    }
}

/// Piecewise linear value of validated `[age, value]` keys.
pub(super) fn sample(keys: &[[f32; 2]], age: f32) -> f32 {
    let mut previous = keys[0];
    for &key in keys {
        if age <= key[0] {
            let span = key[0] - previous[0];
            let k = if span > 0.0 {
                (age - previous[0]) / span
            } else {
                1.0
            };
            return previous[1] + (key[1] - previous[1]) * k;
        }
        previous = key;
    }
    previous[1]
}

/// Piecewise linear color of validated `(age, color)` keys.
pub(super) fn tint_at(keys: &[(f32, Vec3)], age: f32) -> Vec3 {
    let mut previous = keys[0];
    for &key in keys {
        if age <= key.0 {
            let span = key.0 - previous.0;
            if span <= 0.0 {
                return key.1;
            }
            let k = (age - previous.0) / span;
            return add(scale(previous.1, 1.0 - k), scale(key.1, k));
        }
        previous = key;
    }
    previous.1
}
