//! Versioned authoring boundary and engine-neutral simulation.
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
