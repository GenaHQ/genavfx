//! Versioned authoring boundary and engine-neutral simulation.
//!
//! [`Effect::parse`] validates a version 1.0 effect document and [`render`] samples it
//! at a point in time into render packets. [`composition`] is a separate multi-layer
//! document format with its own instance stream. [`particles`] steps pooled particle systems
//! for gameplay effects that move, stop and react to forces.
//!
//! Sampling is stateless: the same document, position, seed and time produce the same
//! output regardless of what was sampled before. Coordinates are right-handed with Y up,
//! in meters. Times are seconds and angles are radians.
//!
//! # Render packets
//!
//! [`render`] and [`render_detail`] append 10 `f32` values per packet:
//!
//! | Offset | Meaning |
//! |---|---|
//! | 0–2 | World XYZ |
//! | 3 | Particle diameter, or strip width at this point |
//! | 4–6 | Linear RGB multiplied by intensity |
//! | 7 | Opacity |
//! | 8 | 0 billboard, 1 open strip, 2 closed strip |
//! | 9 | Normalized strip coordinate `u`, or particle age in 0–1 |
//!
//! A billboard is one packet. Strips are consecutive pairs of edge vertices sharing the
//! same `u`. A pair at `u = 0` starts a new strip and `u = 1` ends it.
#![warn(missing_docs)]

pub mod composition;
pub mod elements;
mod metadata;
pub mod particles;
pub mod survival;
pub mod swarm;
pub use metadata::*;
mod simulation;
use serde::{Deserialize, Serialize};
pub use simulation::{render, render_detail};

/// Procedural shape that selects an effect's strip geometry and particle motion.
///
/// Serialized as the lowercase variant name.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Shape {
    /// Wide crescent slash made of nested arcs.
    Arc,
    /// Tilted straight lance with strands coiling around it.
    Needle,
    /// Strands spiralling up a column, above rings at the base.
    Ascension,
    /// Rays from the center with expanding rings.
    Burst,
    /// Three spiral arms around a small central ring.
    Vortex,
    /// Three closed, tilting loops of constant radius.
    Halo,
    /// Vertical jagged crack.
    Rift,
    /// Jets that rise and fall outward, above rings at the base.
    Fountain,
    /// Three helices that widen with height, above rings at the base.
    Cyclone,
    /// Six-lobed closed outline with concentric rings and tick marks.
    Seal,
    /// Short swirling filaments around concentric rings.
    Furnace,
    /// Circle of rising spikes above rings at the base.
    Crown,
    /// Sixteen outward shards with expanding rings.
    Shatter,
    /// Jagged diagonal bolts with side branches.
    Fang,
    /// Jagged helices around a vertical bolt between two rings.
    Conductor,
    /// Radial filaments with contracting rings.
    Collapse,
    /// Closed undulating loops with expanding tilted rings.
    Tide,
    /// Wavy strands along X with loops travelling through them.
    Current,
    /// Curved quill with paired barbs.
    Feather,
    /// Tall scalloped loops around a ring, a lobed outline and tick marks.
    Gate,
    /// Diamond-shaped outlines around the Y axis with expanding rings.
    Pulse,
    /// Winding vertical tendrils with short wisps.
    Shadow,
    /// Nested broad slashes with side branches.
    Cleave,
    /// Strands converging toward +X with loops travelling through them.
    Thrust,
    /// Diagonal trail ending in closed loops at its lower end.
    Hammer,
    /// Chords between points on a circle around a ring, a lobed outline and tick marks.
    Prism,
    /// Meridian arches above rings at the base.
    Dome,
    /// Nested five-lobed loops around a ring, a lobed outline and tick marks.
    Ward,
    /// Looping petals above rings at the base.
    Bloom,
    /// Sixteen rays around a ring, a lobed outline and tick marks.
    Reveal,
}

/// Version 1.0 effect document describing one procedural shape.
///
/// Serialized with camelCase keys. Unknown keys are rejected. The fields are public, so only
/// values returned by [`Effect::parse`] are known to satisfy the ranges below.
#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Effect {
    /// Document format version. Must be `"1.0"`.
    pub schema_version: String,
    /// Identifier of 1–64 lowercase ASCII letters, digits or hyphens.
    pub id: String,
    /// Display name of 1–80 characters, not only whitespace.
    pub name: String,
    /// Catalog category of 1–80 characters, not only whitespace.
    pub category: String,
    /// Length of one cycle in seconds, 0.1–60.
    pub duration: f32,
    /// Whether playback wraps at `duration`. Serialized as `loop`.
    #[serde(rename = "loop")]
    pub looping: bool,
    /// Default seed for the particle noise.
    pub seed: u32,
    /// Base sRGB color as `#RRGGBB`.
    pub color: String,
    /// Multiplier applied to the linear color, 0–3.
    pub intensity: f32,
    /// Number of particles at full detail, 1–2000.
    pub emission: u32,
    /// Procedural shape to render.
    pub shape: Shape,
    /// Optional catalog metadata. The key may be absent but not `null`.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "metadata::optional"
    )]
    pub metadata: Option<PresetMetadata>,
}

/// Converts a packed `0xRRGGBB` sRGB color to linear RGB. Higher bits are ignored.
pub fn linear_rgb(color: u32) -> [f32; 3] {
    simulation::linear(&format!("#{:06x}", color & 0xff_ffff))
}

/// Returns whether `value` is `#` followed by exactly six hexadecimal digits.
pub fn valid_color(value: &str) -> bool {
    value.len() == 7
        && value.starts_with('#')
        && value.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
}

impl Effect {
    /// Parses and validates a JSON document.
    ///
    /// # Errors
    ///
    /// Returns a message when the text exceeds 16 KiB, is not valid JSON for this structure, has
    /// a `schemaVersion` other than `1.0`, or contains a value outside its documented range.
    pub fn parse(json: &str) -> Result<Self, String> {
        if json.len() > 16384 {
            return Err("Document exceeds 16 KiB".into());
        }
        let e: Self = serde_json::from_str(json).map_err(|e| e.to_string())?;
        if e.schema_version != "1.0" {
            return Err(format!(
                "Unsupported schemaVersion {}. Expected 1.0",
                e.schema_version
            ));
        }
        if e.id.is_empty()
            || e.id.len() > 64
            || !e
                .id
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return Err("id must contain 1–64 lowercase letters, digits or hyphens".into());
        }
        for (key, text) in [("name", &e.name), ("category", &e.category)] {
            if text.trim().is_empty() || text.chars().count() > 80 {
                return Err(format!("{key} must contain 1–80 characters"));
            }
        }
        if !(0.1..=60.).contains(&e.duration) {
            return Err("duration must be 0.1–60 seconds".into());
        }
        if !(0.0..=3.).contains(&e.intensity) {
            return Err("intensity must be 0–3".into());
        }
        if !(1..=2000).contains(&e.emission) {
            return Err("emission must be 1–2000".into());
        }
        if !valid_color(&e.color) {
            return Err("color must be #RRGGBB".into());
        }
        if let Some(m) = &e.metadata {
            m.validate()?;
        }
        Ok(e)
    }
    /// Serializes the document to compact JSON, omitting absent metadata.
    ///
    /// # Errors
    ///
    /// Returns the serializer's message on failure.
    pub fn json(&self) -> Result<String, String> {
        serde_json::to_string(self).map_err(|e| e.to_string())
    }
    /// Maps elapsed seconds to a time within the effect.
    ///
    /// Looping effects wrap into `0..duration`. Others return `time` unchanged, or `None` once it
    /// reaches `duration`.
    pub fn sample_time(&self, time: f32) -> Option<f32> {
        if self.looping {
            Some(time.rem_euclid(self.duration))
        } else {
            (time < self.duration).then_some(time)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const SAMPLE: &str = include_str!("../../../presets/fire/ember-arc.genavfx.json");
    #[test]
    fn authored_effects_replay_and_fit_culling_sphere() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../presets");
        let mut shapes = Vec::new();
        for category in std::fs::read_dir(root).unwrap() {
            let directory = category.unwrap().path();
            if !directory.is_dir() {
                continue;
            }
            for entry in std::fs::read_dir(directory).unwrap() {
                let path = entry.unwrap().path();
                if !path.to_string_lossy().ends_with(".genavfx.json") {
                    continue;
                }
                let e = Effect::parse(&std::fs::read_to_string(path).unwrap()).unwrap();
                assert_eq!(Effect::parse(&e.json().unwrap()).unwrap(), e);
                assert_eq!(e.metadata.as_ref().unwrap().kind, CompositionKind::Original);
                assert!(!shapes.contains(&e.shape));
                shapes.push(e.shape);
                for tier in 0..4 {
                    for step in 0..12 {
                        let time = step as f32 * e.duration / 12.0;
                        let sample = |count| {
                            let mut data = Vec::new();
                            render_detail(&e, [0.0; 3], e.seed, time, count, tier, &mut data)
                                .unwrap();
                            data
                        };
                        let data = sample(e.emission);
                        assert!(data.starts_with(&sample(32)));
                        assert!(data.len() > 10 * e.emission as usize);
                        for vertex in data.as_chunks::<10>().0 {
                            assert!(vertex.iter().all(|v| v.is_finite()));
                            let distance = vertex[..3].iter().map(|v| v * v).sum::<f32>().sqrt();
                            assert!(distance + vertex[3] < 7.0, "{}", e.id);
                        }
                    }
                }
            }
        }
        assert_eq!(shapes.len(), 30);
    }
    #[test]
    fn roundtrip() {
        let e = Effect::parse(SAMPLE).unwrap();
        assert_eq!(Effect::parse(&e.json().unwrap()).unwrap(), e);
        assert_eq!(e.sample_time(e.duration), Some(0.));
    }
    #[test]
    fn reject() {
        for (from, to, key) in [
            ("1.0", "2.0", "schemaVersion"),
            ("600", "0", "emission"),
            ("color", "script", "script"),
        ] {
            assert!(
                Effect::parse(&SAMPLE.replace(from, to))
                    .unwrap_err()
                    .contains(key)
            )
        }
    }
}
