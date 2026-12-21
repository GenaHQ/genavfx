//! Versioned authoring boundary and engine-neutral simulation.
pub mod composition;
mod metadata;
pub use metadata::*;
mod simulation;
use serde::{Deserialize, Serialize};
pub use simulation::{render, render_detail};

#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Shape {
    Arc,
    Needle,
    Ascension,
    Burst,
    Vortex,
    Halo,
    Rift,
    Fountain,
    Cyclone,
    Seal,
    Furnace,
    Crown,
    Shatter,
    Fang,
    Conductor,
    Collapse,
    Tide,
    Current,
    Feather,
    Gate,
    Pulse,
    Shadow,
    Cleave,
    Thrust,
    Hammer,
    Prism,
    Dome,
    Ward,
    Bloom,
    Reveal,
}

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Effect {
    pub schema_version: String,
    pub id: String,
    pub name: String,
    pub category: String,
    pub duration: f32,
    #[serde(rename = "loop")]
    pub looping: bool,
    pub seed: u32,
    pub color: String,
    pub intensity: f32,
    pub emission: u32,
    pub shape: Shape,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "metadata::optional"
    )]
    pub metadata: Option<PresetMetadata>,
}

pub fn valid_color(value: &str) -> bool {
    value.len() == 7
        && value.starts_with('#')
        && value.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
}

impl Effect {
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
    pub fn json(&self) -> Result<String, String> {
        serde_json::to_string(self).map_err(|e| e.to_string())
    }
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
