//! Stateless timeline. A validated document owns every layer and can be dropped as a unit.
//!
//! Compositions use their own version 1 document format and a stream of 17 `f32` values per
//! instance, unrelated to the 10-value render packets:
//!
//! | Offset | Meaning |
//! |---|---|
//! | 0 | Geometry ID |
//! | 1 | Primitive ID, in schema `kind` order from 0 |
//! | 2–4 | World XYZ |
//! | 5–8 | Rotation quaternion XYZW |
//! | 9–11 | Scale XYZ |
//! | 12–14 | Linear RGB |
//! | 15 | Opacity |
//! | 16 | Quality tier, 0 low to 3 ultra |

use serde::{Deserialize, Serialize};
mod primitives;
#[cfg(test)]
mod tests;
mod transform;

// Discriminants are part of the instance stream ABI.
#[derive(Clone, Copy, Serialize, Deserialize)]
#[repr(u8)]
enum Kind {
    ParticleEmitter = 0,
    MeshEmitter = 1,
    RibbonTrail = 2,
    WeaponTrail = 3,
    EnergyBeam = 4,
    LightningBolt = 5,
    ShockwaveRing = 6,
    RadialBurst = 7,
    GroundDecal = 8,
    EnergySphere = 9,
    MagicCircle = 10,
    CrystalShard = 11,
    SmokeVolume = 12,
    FlameVolume = 13,
    DissolveMesh = 14,
    ImpactFlash = 15,
    DistortionField = 16,
    AuraField = 17,
    ProjectileTrail = 18,
    SparkEmitter = 19,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Quality {
    Low,
    Medium,
    High,
    Ultra,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Curve {
    Linear,
    EaseIn,
    EaseOut,
    Smooth,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Motion {
    In,
    Out,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Layer {
    kind: Kind,
    position: [f64; 3],
    rotation: [f64; 3],
    scale: [f64; 3],
    seed: u32,
    color: String,
    end_color: String,
    opacity: f64,
    delay: f64,
    duration: f64,
    quality: Quality,
    curve: Curve,
    motion: Motion,
    count: u32,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Data {
    version: u8,
    name: String,
    layers: Vec<Layer>,
}
/// Validated composition of 1–64 layers.
pub struct Document(Data);

impl Document {
    /// Parses and validates a JSON composition.
    ///
    /// # Errors
    ///
    /// Returns a message when the text exceeds 64 KiB, does not match the document structure, has a
    /// `version` other than 1, or contains a name, layer count or layer value outside its range.
    pub fn parse(json: &str) -> Result<Self, String> {
        if json.len() > 65536 {
            return Err("Composition exceeds 64 KiB".into());
        }
        // Serde also accepts positional structs and externally tagged unit variants.
        // Require the JSON object and string representations from the schema.
        let raw: serde_json::Value = serde_json::from_str(json).map_err(|e| e.to_string())?;
        if !raw.is_object()
            || !raw["layers"].as_array().is_some_and(|layers| {
                layers.iter().all(|layer| {
                    layer.is_object()
                        && ["kind", "quality", "curve", "motion"]
                            .iter()
                            .all(|k| layer[*k].is_string())
                })
            })
        {
            return Err("Expected an object with layer objects and string enum fields".into());
        }
        let d: Data = serde_json::from_value(raw).map_err(|e| e.to_string())?;
        if d.version != 1
            || !(1..=128).contains(&d.name.chars().count())
            || !(1..=64).contains(&d.layers.len())
        {
            return Err("Expected version 1, name of 1–128 characters and 1–64 layers".into());
        }
        for (i, l) in d.layers.iter().enumerate() {
            if !crate::valid_color(&l.color)
                || !crate::valid_color(&l.end_color)
                || !(1..=512).contains(&l.count)
                || !(0.0..=1.0).contains(&l.opacity)
                || !(0.0..=60.0).contains(&l.delay)
                || !(0.01..=60.0).contains(&l.duration)
                || !l.scale.iter().all(|s| (0.001..=1000.).contains(s))
                || !l
                    .position
                    .iter()
                    .chain(&l.rotation)
                    .all(|v| (-1000.0..=1000.).contains(v))
            {
                return Err(format!("Invalid layer {i} parameters"));
            }
        }
        Ok(Self(d))
    }
    /// Serializes the composition to compact JSON.
    ///
    /// # Errors
    ///
    /// Returns the serializer's message on failure.
    pub fn json(&self) -> Result<String, String> {
        serde_json::to_string(&self.0).map_err(|e| e.to_string())
    }
    /// Samples every active layer at `seconds` and returns the instances in layer order.
    ///
    /// A layer is active from its delay until its delay plus duration, excluding the end.
    /// Layers with zero opacity emit nothing. The result depends only on the document and
    /// `seconds`, and is empty when no layer is active.
    ///
    /// # Errors
    ///
    /// Returns a message when `seconds` is negative or not finite.
    pub fn seek(&self, seconds: f64) -> Result<Vec<f32>, String> {
        if !seconds.is_finite() || seconds < 0. {
            return Err("Expected nonnegative finite time".into());
        }
        let mut out = Vec::new();
        for l in &self.0.layers {
            if seconds < l.delay || seconds >= l.delay + l.duration || l.opacity == 0. {
                continue;
            }
            let t = ((seconds - l.delay) / l.duration) as f32;
            let u = match l.curve {
                Curve::Linear => t,
                Curve::EaseIn => t * t,
                Curve::EaseOut => t * (2. - t),
                Curve::Smooth => t * t * (3. - 2. * t),
            };
            let progress = match l.motion {
                Motion::Out => u,
                Motion::In => 1. - u,
            };
            let count = (l.count * [20, 45, 75, 100][l.quality as usize] + 50) / 100;
            let fade = match l.kind {
                Kind::ImpactFlash => (1. - t) * 5.,
                _ => (t * 25.).min((1. - t) * 5.),
            };
            let mut frame = transform::Frame::new(l, u, fade, &mut out);
            primitives::sample(&mut frame, l.kind, l.seed, progress, count.max(1));
        }
        Ok(out)
    }
}
