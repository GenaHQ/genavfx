//! Instances emitted by each composition primitive.

use super::{Kind, transform::Frame};
use std::f32::consts::{FRAC_PI_2, TAU};
const ZERO: [f32; 3] = [0.; 3];

// Stateless hashes keep a particle's random channels independent of seek history.
fn noise(mut v: u32) -> f32 {
    v = (v ^ (v >> 16)).wrapping_mul(0x7feb352d);
    v = (v ^ (v >> 15)).wrapping_mul(0x846ca68b);
    (v ^ (v >> 16)) as f32 / u32::MAX as f32
}

pub(super) fn sample(f: &mut Frame, kind: Kind, seed: u32, t: f32, n: u32) {
    use Kind::*;
    let phase = TAU * noise(seed);
    let pulse = 1. + 0.08 * (phase + 12. * t).sin();
    let spin = phase + t * 3.;
    let floor = [-FRAC_PI_2, 0., spin];
    let radius = 0.15 + 1.95 * t;
    match kind {
        ShockwaveRing => f.emit(6, [0., 0.05, 0.], floor, [radius * pulse; 3], 1. - 0.5 * t),
        GroundDecal => f.emit(
            5,
            ZERO,
            [-FRAC_PI_2, 0., phase],
            [3.6 * (1. + 0.1 * t); 3],
            0.8,
        ),
        MagicCircle => f.emit(5, [0., 0.03, 0.], floor, [4. * pulse; 3], 1.),
        EnergySphere => {
            let size = pulse * (0.25 + t);
            f.emit(2, ZERO, [0., spin, 0.], [size; 3], 1.);
            f.emit(0, ZERO, ZERO, [size * 4.4; 3], 0.75);
        }
        DistortionField => f.emit(2, ZERO, [spin, 0., 0.], [radius * pulse; 3], 0.8),
        AuraField => f.emit(
            2,
            [0., 0.6, 0.],
            [0., spin, 0.],
            [pulse, 1.5 * pulse, pulse],
            0.75,
        ),
        DissolveMesh => f.emit(2, ZERO, [t, spin, 0.], [pulse; 3], 1. - t),
        ImpactFlash => {
            let d = (0.5 + 4. * t.sqrt()) * pulse;
            f.emit(0, ZERO, [0., 0., spin], [d, d, 0.1], (1. - t).powi(3));
        }
        EnergyBeam => {
            let w = (0.06 + 0.15 * (t * std::f32::consts::PI).sin()) * pulse;
            f.emit(4, ZERO, [0., 0., -FRAC_PI_2], [w, 4., w], 1.);
        }
        LightningBolt => bolt(f, seed, t, n.clamp(8, 128)),
        RibbonTrail | WeaponTrail => {
            let steps = n.clamp(8, 128);
            let mut prev = ZERO;
            for i in 0..=steps {
                let u = i as f32 / steps as f32;
                let a = spin + u * 4.8;
                let p = match kind {
                    RibbonTrail => [1.35 * a.cos(), 1.6 * u - 0.8, 1.35 * a.sin()],
                    _ => {
                        let angle = u * 2.7 + 3. * t - 2.8;
                        [1.9 * angle.cos(), 1.25 * angle.sin(), 0.12 * (a * 2.).sin()]
                    }
                };
                if i > 0 {
                    if i % 2 == 0 {
                        f.emit(0, p, ZERO, [0.61; 3], 0.17 * u);
                    }
                    match kind {
                        RibbonTrail => f.segment(1, prev, p, 0.06, 0.22 * u, 0.95 * u),
                        _ => f.segment(1, prev, p, 0.26 * u, 0.065, u),
                    }
                }
                prev = p;
            }
        }
        _ => {
            for i in 0..n {
                let h = seed.wrapping_add(i * 4);
                let [a, b, c, d] = [0, 1, 2, 3].map(|j| noise(h.wrapping_add(j)));
                let angle = phase + a * TAU;
                let (z, x) = angle.sin_cos();
                let r = 0.25 + b * 1.7;
                let size = 0.06 + 0.14 * d;
                let age = (t + c).fract();
                let fade = (age * std::f32::consts::PI).sin();
                match kind {
                    ParticleEmitter => {
                        let theta = angle + t * (1.8 + 3. * d);
                        let spread = r * t * (1. + 0.14 * (theta * 3.).sin());
                        f.emit(
                            0,
                            [
                                spread * theta.cos(),
                                t * (3. * c - 0.65),
                                spread * theta.sin(),
                            ],
                            ZERO,
                            [size * (0.65 + 0.5 * b); 3],
                            0.48 + 0.52 * fade,
                        );
                    }
                    MeshEmitter => {
                        let flutter = (angle + t * (7. + d * 6.)).sin();
                        let drift = t * (0.15 + c * 0.55) + 0.23 * flutter;
                        let lift = t * ((4. + c * 4.) * (1. - t) + b + 0.18 * flutter);
                        let spread = r * (0.12 + 1.1 * t * (2. - t));
                        f.emit(
                            3,
                            [x * spread + drift, lift, z * spread],
                            [
                                0.7 * flutter,
                                angle + t * (2. + c * 6.),
                                -0.6 + flutter * (0.55 + b),
                            ],
                            [size * 0.42, size * 1.65, size * 0.14],
                            1.,
                        );
                    }
                    RadialBurst => f.emit(
                        0,
                        [x * r * t, (c - 0.5) * r * t, z * r * t],
                        ZERO,
                        [size; 3],
                        1. - 0.8 * t,
                    ),
                    CrystalShard => {
                        // A central spear leads the staggered ring of smaller spires.
                        let reach = if i == 0 { 0.12 } else { r * 0.72 };
                        let delay = reach * 0.14 + d * 0.07;
                        let growth = ((t - delay) * 2.4).clamp(0., 1.);
                        let height = if i == 0 { 1.62 } else { 0.44 + 0.94 * c };
                        let length = height * (0.01 + growth * (2. - growth));
                        let lean = 0.1 + reach * (0.19 + a * 0.33);
                        let width = (size + 0.14) * length.sqrt();
                        f.emit(
                            3,
                            [x * reach, length * lean.cos() * 0.84, z * reach],
                            [z * lean, 0., -x * lean],
                            [width, length, width * (0.55 + d * 0.35)],
                            1.,
                        );
                    }
                    SmokeVolume => f.emit(
                        0,
                        [
                            x * r * (0.2 + t * 0.65),
                            t * (1. + c),
                            z * r * (0.2 + t * 0.65),
                        ],
                        ZERO,
                        [0.45 + t * d; 3],
                        0.24 * (1. - t),
                    ),
                    FlameVolume => {
                        let expansion = t * (2. - t);
                        let swirl = angle + age * 1.6;
                        let w = r * (0.1 + 0.56 * expansion) * (1. - age * 0.66);
                        let rise = age * (1.45 + d) * (0.24 + expansion);
                        let width = (0.38 + c * 0.44) * (1. - age * 0.44);
                        f.emit(
                            0,
                            [
                                swirl.cos() * w + 0.18 * (angle + age * 8.).sin(),
                                rise,
                                swirl.sin() * w,
                            ],
                            ZERO,
                            [width, width * (1.6 + b), width],
                            fade * (0.64 - 0.26 * t),
                        );
                    }
                    ProjectileTrail => {
                        let u = t - 0.38 * c;
                        f.emit(
                            0,
                            [4. * u - 2., 2. * u * (1. - u) + x * 0.09, z * 0.09],
                            ZERO,
                            [size * (2. - c); 3],
                            1. - c,
                        );
                    }
                    SparkEmitter => {
                        // Local +X is the launch axis. Trail follows the ballistic arc.
                        let speed = 2.6 + b * 3.;
                        let lateral = 0.45 + 2.3 * c;
                        let point =
                            |u: f32| [u * (speed - 3.7 * u), x * lateral * u, z * lateral * u];
                        let width = 0.009 + 0.013 * d;
                        f.segment(
                            7,
                            point(t),
                            point(t - (0.018 + size * 0.24).min(t + 0.001)),
                            width,
                            width,
                            1. - t * 0.8,
                        );
                    }
                    _ => unreachable!(),
                }
            }
        }
    }
}

fn bolt(f: &mut Frame, seed: u32, t: f32, steps: u32) {
    let strike = seed.wrapping_add((t * 18.) as u32);
    let mut prev = [-2., 0., 0.];
    for i in 1..=steps {
        let u = i as f32 / steps as f32;
        let h = strike.wrapping_add(i * 31);
        // Broad bends survive changes in resolution. Fine noise breaks up each bend.
        let bend = |salt: u32| {
            let k = u * 7.;
            let key = (strike ^ salt).wrapping_add(k as u32);
            let a = noise(key);
            let b = noise(key.wrapping_add(1));
            let rough = noise(h ^ salt) - 0.5;
            (a + (b - a) * k.fract() - 0.5 + 0.32 * rough) * (4. * u * (1. - u))
        };
        let p = [4. * u - 2., bend(71), bend(312)];
        let width = 0.019 + 0.013 * noise(h);
        f.segment(4, prev, p, width, width, 1.);
        f.emit(0, p, ZERO, [0.43; 3], 0.18);
        if i < steps && i % 7 == 3 {
            let angle = TAU * noise(h ^ 55);
            let mut root = p;
            for j in 0..4 {
                let key = h.wrapping_add(j);
                let a = angle + (noise(key ^ 88) - 0.5) * 1.65;
                let tip = [
                    root[0] + 0.22 * noise(key),
                    root[1] + 0.17 * a.cos(),
                    root[2] + 0.17 * a.sin(),
                ];
                let w = 0.014 - j as f32 * 0.003;
                f.segment(4, root, tip, w, w, 0.85 - 0.13 * j as f32);
                root = tip;
            }
        }
        prev = p;
    }
}
