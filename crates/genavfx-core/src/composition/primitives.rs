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
        EnergySphere => f.emit(2, ZERO, [0., spin, 0.], [pulse * (0.25 + t); 3], 1.),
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
        LightningBolt | RibbonTrail | WeaponTrail => {
            let steps = n.clamp(8, 128);
            let mut prev = ZERO;
            for i in 0..=steps {
                let u = i as f32 / steps as f32;
                let a = spin + u * 4.8;
                let p = match kind {
                    LightningBolt => {
                        let h = seed.wrapping_add(i * 31).wrapping_add((t * 24.) as u32);
                        let amp = 0.55 * (std::f32::consts::PI * u).sin();
                        [
                            4. * u - 2.,
                            amp * (noise(h) - 0.5),
                            amp * (noise(h ^ 91) - 0.5),
                        ]
                    }
                    RibbonTrail => [1.35 * a.cos(), 1.6 * u - 0.8, 1.35 * a.sin()],
                    _ => {
                        let angle = u * 2.7 + 3. * t - 2.8;
                        [1.9 * angle.cos(), 1.25 * angle.sin(), 0.12 * (a * 2.).sin()]
                    }
                };
                if i > 0 {
                    match kind {
                        LightningBolt => {
                            f.segment(4, prev, p, 0.026, 0.026, 1.);
                            if i % 5 == 2 {
                                let tip =
                                    [p[0] + 0.38, p[1] + 0.55 * a.cos(), p[2] + 0.5 * a.sin()];
                                f.segment(4, p, tip, 0.012, 0.012, 0.7);
                            }
                        }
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
                        let theta = angle + 3. * t;
                        f.emit(
                            0,
                            [r * theta.cos(), age * 3. - 1., r * theta.sin()],
                            ZERO,
                            [size; 3],
                            fade,
                        );
                    }
                    MeshEmitter => {
                        let flutter = (angle + t * (7. + d * 6.)).sin();
                        let drift = t * (0.45 + c) + 0.2 * flutter;
                        let lift = t * ((4. + c * 3.) * (1. - t) + b);
                        let spread = r * (0.3 + 0.7 * t);
                        f.emit(
                            3,
                            [x * spread + drift, lift, z * spread],
                            [0.7 * flutter, angle + t * 3., -0.6 + flutter],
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
                        let height = (0.3 + 1.15 * c) * (0.04 + t);
                        f.emit(
                            3,
                            [x * r * 0.7, height * 0.82, z * r * 0.7],
                            [z * 0.5, angle, -x * 0.5],
                            [size * 1.6, height, size],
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
                        let w = r * 0.42 * (1. - age);
                        f.emit(
                            0,
                            [x * w + 0.15 * (a + age * 8.).sin(), age * (1. + b), z * w],
                            ZERO,
                            [0.45, 0.9, 0.45],
                            fade * 0.55,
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
                        let p = [t * (1. + b * 1.4), x * t - t * t * 0.6, z * t];
                        f.emit(7, p, [angle, 0., -1.1], [0.018, size * 1.6, 0.018], 1. - t);
                    }
                    _ => unreachable!(),
                }
            }
        }
    }
}
