use serde::{Deserialize, Deserializer, Serialize};

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PresetMetadata {
    pub kind: CompositionKind,
    pub tags: Vec<String>,
    pub author: String,
    pub license: String,
    pub quality_profiles: Vec<Profile>,
    pub performance: Performance,
    pub preview: Preview,
    pub compatibility: Vec<String>,
}

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CompositionKind {
    Original,
    Variation,
    User,
}

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
pub enum Profile {
    Low,
    Medium,
    High,
    Ultra,
}

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Performance {
    pub max_draw_calls: u8,
}

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Preview {
    pub phase: f64,
}

// Permit absence on older documents but reject explicit null, matching JSON Schema.
pub(super) fn optional<'de, D: Deserializer<'de>>(
    d: D,
) -> Result<Option<PresetMetadata>, D::Error> {
    PresetMetadata::deserialize(d).map(Some)
}

fn unique<T: PartialEq>(values: &[T]) -> bool {
    !values.is_empty()
        && values.len() <= 16
        && values
            .iter()
            .enumerate()
            .all(|(i, item)| !values[..i].contains(item))
}

impl PresetMetadata {
    pub(super) fn validate(&self) -> Result<(), String> {
        if !unique(&self.tags) || !unique(&self.compatibility) || !unique(&self.quality_profiles) {
            return Err("metadata lists require 1–16 unique entries".into());
        }
        for value in self
            .tags
            .iter()
            .chain(&self.compatibility)
            .chain([&self.author, &self.license])
        {
            if value.trim().is_empty() || value.chars().count() > 80 {
                return Err("metadata strings require 1–80 characters".into());
            }
        }
        if !(1..=2).contains(&self.performance.max_draw_calls)
            || !(0.0..1.0).contains(&self.preview.phase)
        {
            return Err("invalid metadata performance or preview range".into());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::Effect;

    #[test]
    fn metadata_is_optional_but_strict_when_present() {
        let mut doc: serde_json::Value =
            serde_json::from_str(include_str!("../../../presets/fire/ember-arc.genavfx.json"))
                .unwrap();
        for bad in [
            serde_json::Value::Null,
            serde_json::json!(1),
            serde_json::json!(-0.01),
        ] {
            doc["metadata"]["preview"]["phase"] = bad;
            assert!(Effect::parse(&doc.to_string()).is_err());
        }
        doc["metadata"] = serde_json::Value::Null;
        assert!(Effect::parse(&doc.to_string()).is_err());
        doc.as_object_mut().unwrap().remove("metadata");
        let effect = Effect::parse(&doc.to_string()).unwrap();
        let serialized = effect.json().unwrap();
        assert!(!serialized.contains("metadata"));
        assert_eq!(Effect::parse(&serialized).unwrap(), effect);
    }
}
