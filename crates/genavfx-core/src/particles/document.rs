//! Versioned particle document: the authoring format of the particle stage.
use serde::{Deserialize, Serialize};

/// Inclusive `[minimum, maximum]` range sampled once per particle.
pub type Range = [f32; 2];

/// Procedural sprite or solid drawn for each particle. Renderers receive the variant index.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Sprite {
    /// Soft rounded cloud with a lit top.
    Puff,
    /// Flat disc with a crisp edge.
    Disc,
    /// Four-point star.
    Sparkle,
    /// Rounded five-point star.
    Star,
    /// Circle outline that thins out with age.
    Ring,
    /// Rounded rectangle, such as confetti.
    Square,
    /// Capsule tapered at both ends.
    Streak,
    /// Crescent covering about a third of a circle.
    Arc,
    /// Gaussian light spot.
    Glow,
    /// Solid rounded box lit by the host scene.
    Chunk,
    /// Rounded heart.
    Heart,
    /// Print of a cat's paw: a pad and four toes.
    Paw,
    /// Lumpy cloud of a comic with a crisp edge, a lit top and a shaded belly.
    Cloud,
}

/// How a particle is oriented.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Facing {
    /// Toward the camera. `spin` rolls it.
    Camera,
    /// Toward the camera with its long side along the velocity. `spin` is ignored.
    Velocity,
    /// Flat on the emitter surface. `spin` turns it about the normal.
    Surface,
    /// Random orientation that tumbles about a random axis.
    Tumble,
}

/// Coordinate space particles live in after emission.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Space {
    /// Independent of the emitter once emitted.
    World,
    /// Moves and turns with the emitter.
    Local,
}

/// Which surface normal a particle is born with.
#[derive(Debug, Default, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Align {
    /// The normal of the emitter.
    #[default]
    Emitter,
    /// The direction given by the volume, such as straight out of a sphere. `lift` and the
    /// `surface` orientation follow it.
    Volume,
}

/// What happens when a particle reaches the ground of the stage.
#[derive(Debug, Default, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Contact {
    /// It passes through.
    #[default]
    None,
    /// It stays where it landed for the rest of its life.
    Rest,
    /// It disappears.
    End,
}

/// Emission volume in the emitter frame, whose surface normal is +Y.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "lowercase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Volume {
    /// The origin, emitting in all directions. The braces make serde reject unknown keys.
    Point {},
    /// Ball emitting outward.
    Sphere {
        /// Outer radius in meters.
        radius: f32,
        /// Hollow fraction of the radius, 0–1.
        inner: f32,
    },
    /// Upper half of a ball emitting outward.
    Hemisphere {
        /// Outer radius in meters.
        radius: f32,
        /// Hollow fraction of the radius, 0–1.
        inner: f32,
    },
    /// Disc on the surface emitting outward along it. `inner: 1` is a circle.
    Disc {
        /// Outer radius in meters.
        radius: f32,
        /// Hollow fraction of the radius, 0–1.
        inner: f32,
    },
    /// Cone around the normal.
    Cone {
        /// Radius of the base in meters.
        radius: f32,
        /// Half angle in radians, 0–π.
        angle: f32,
    },
    /// Box emitting along the normal. A zero size gives a line or a plane.
    Box {
        /// Full extents in meters.
        size: [f32; 3],
    },
}

/// Smooth pseudo-random acceleration.
#[derive(Debug, PartialEq, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Turbulence {
    /// Peak acceleration in m/s², 0–200.
    pub strength: f32,
    /// Oscillations per second, 0–20.
    pub frequency: f32,
}

fn one() -> f32 {
    1.0
}
fn flat() -> Vec<[f32; 2]> {
    vec![[0.0, 1.0]]
}
fn still() -> Range {
    [0.0, 0.0]
}

/// One emitter of a [`Document`].
#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Emitter {
    /// What each particle looks like.
    pub sprite: Sprite,
    /// How each particle is oriented.
    pub facing: Facing,
    /// Space particles live in.
    pub space: Space,
    /// Where particles start.
    pub volume: Volume,
    /// Middle of the volume in the emitter frame, in meters, each −100–100. Like the distance that a
    /// particle covers, it grows with the square root of the strength, so that a burst stays where a
    /// rising particle of the same effect ends.
    #[serde(default)]
    pub offset: [f32; 3],
    /// Normal that particles are born with.
    #[serde(default)]
    pub align: Align,
    /// Keep the height above the center of gravity, so that particles glide over a round surface.
    /// Without a gravity center they keep their distance from the emitter origin.
    #[serde(default)]
    pub cling: bool,
    /// Reaction to the ground of the stage.
    #[serde(default)]
    pub contact: Contact,
    /// Particles emitted at once when the emitter starts, 0–2000.
    #[serde(default)]
    pub burst: u32,
    /// Particles per second while the emitter runs, 0–2000.
    #[serde(default)]
    pub rate: f32,
    /// Particles per meter travelled by the emitter while it runs, 0–200.
    #[serde(default)]
    pub per_meter: f32,
    /// Seconds before the emitter starts, 0–60.
    #[serde(default)]
    pub delay: f32,
    /// Seconds the emitter runs, 0–600. Zero emits the burst only.
    #[serde(default)]
    pub duration: f32,
    /// Run until stopped. The burst repeats every `duration` when that is not zero.
    #[serde(default, rename = "loop")]
    pub looping: bool,
    /// Particle lifetime in seconds, 0.02–60.
    pub lifetime: Range,
    /// Speed along the direction given by the volume, in m/s. Negative values move inward.
    #[serde(default = "still")]
    pub speed: Range,
    /// Extra speed along the surface normal, in m/s.
    #[serde(default = "still")]
    pub lift: Range,
    /// Extra speed around the surface normal, in m/s. Positive is counterclockwise seen from its tip.
    #[serde(default = "still")]
    pub swirl: Range,
    /// Fraction of the emitter velocity added at birth, 0–1.
    #[serde(default)]
    pub inherit_velocity: f32,
    /// Diameter in meters, or the long side when `aspect` is not 1.
    pub size: Range,
    /// Long side divided by the short side, 1–40.
    #[serde(default = "one")]
    pub aspect: f32,
    /// Initial roll in radians.
    #[serde(default = "still")]
    pub angle: Range,
    /// Angular speed in rad/s. Its sign is random for `tumble`.
    #[serde(default = "still")]
    pub spin: Range,
    /// Multiplier of the stage gravity, −10–10.
    #[serde(default)]
    pub gravity: f32,
    /// Linear drag per second, 0–60.
    #[serde(default)]
    pub drag: f32,
    /// Rotation about the emitter normal, in rad/s.
    #[serde(default)]
    pub orbit: f32,
    /// Acceleration toward the emitter origin in m/s². Negative repels.
    #[serde(default)]
    pub attract: f32,
    /// Response to the stage wind, 0–10.
    #[serde(default)]
    pub wind: f32,
    /// Optional noise.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub turbulence: Option<Turbulence>,
    /// One to eight `#RRGGBB` colors, picked at random per particle.
    pub colors: Vec<String>,
    /// Optional `#RRGGBB` color reached at the end of life.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub end_color: Option<String>,
    /// Tint over life as `[age, "#RRGGBB"]` keys, multiplied with the color of the particle. Put
    /// `#ffffff` into `colors` to see it as it is. Empty leaves the color alone.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub color_curve: Vec<(f32, String)>,
    /// Multiplier of the linear color, 0–8.
    #[serde(default = "one")]
    pub intensity: f32,
    /// 0 covers what is behind it, 1 only adds light.
    #[serde(default)]
    pub additive: f32,
    /// Size multiplier over life as `[age, value]` keys.
    #[serde(default = "flat")]
    pub size_curve: Vec<[f32; 2]>,
    /// Opacity over life as `[age, value]` keys.
    #[serde(default = "flat")]
    pub opacity_curve: Vec<[f32; 2]>,
}

/// Version 1.0 particle document: one to sixteen emitters that play together.
#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Document {
    /// Document format version. Must be `"1.0"`.
    pub schema_version: String,
    /// Identifier of 1–64 lowercase ASCII letters, digits or hyphens.
    pub id: String,
    /// Display name of 1–80 characters.
    pub name: String,
    /// Catalog category of 1–80 characters.
    pub category: String,
    /// Emitters. Use `delay` to put them in sequence.
    pub emitters: Vec<Emitter>,
}

impl Document {
    /// Parses and validates a JSON document.
    ///
    /// # Errors
    ///
    /// Returns a message when the text exceeds 64 KiB, does not match this structure, or holds a
    /// value outside its documented range.
    pub fn parse(json: &str) -> Result<Self, String> {
        if json.len() > 65536 {
            return Err("Document exceeds 64 KiB".into());
        }
        let doc: Self = serde_json::from_str(json).map_err(|e| e.to_string())?;
        doc.validate()?;
        Ok(doc)
    }

    /// Serializes the document to compact JSON.
    ///
    /// # Errors
    ///
    /// Returns the serializer's message on failure.
    pub fn json(&self) -> Result<String, String> {
        serde_json::to_string(self).map_err(|e| e.to_string())
    }

    fn validate(&self) -> Result<(), String> {
        if self.schema_version != "1.0" {
            return Err(format!(
                "Unsupported schemaVersion {}. Expected 1.0",
                self.schema_version
            ));
        }
        let valid = |b: u8| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-';
        if !(1..=64).contains(&self.id.len()) || !self.id.bytes().all(valid) {
            return Err("id must contain 1–64 lowercase letters, digits or hyphens".into());
        }
        for (key, text) in [("name", &self.name), ("category", &self.category)] {
            if text.trim().is_empty() || text.chars().count() > 80 {
                return Err(format!("{key} must contain 1–80 characters"));
            }
        }
        if !(1..=16).contains(&self.emitters.len()) {
            return Err("emitters must contain 1–16 entries".into());
        }
        for (index, emitter) in self.emitters.iter().enumerate() {
            emitter
                .validate()
                .map_err(|e| format!("emitters[{index}]: {e}"))?;
        }
        Ok(())
    }
}

fn curve(name: &str, keys: &[[f32; 2]]) -> Result<(), String> {
    let ordered = keys.windows(2).all(|pair| pair[0][0] < pair[1][0]);
    let bounded = keys
        .iter()
        .all(|[t, v]| (0.0..=1.0).contains(t) && (0.0..=16.0).contains(v));
    if !(1..=8).contains(&keys.len()) || !ordered || !bounded {
        return Err(format!(
            "{name} must contain 1–8 keys with rising ages in 0–1 and values in 0–16"
        ));
    }
    Ok(())
}

impl Emitter {
    fn validate(&self) -> Result<(), String> {
        let ranges = [
            ("lifetime", self.lifetime, 0.02, 60.0),
            ("speed", self.speed, -200.0, 200.0),
            ("lift", self.lift, -200.0, 200.0),
            ("swirl", self.swirl, -200.0, 200.0),
            ("size", self.size, 0.0, 100.0),
            ("angle", self.angle, -100.0, 100.0),
            ("spin", self.spin, -100.0, 100.0),
        ];
        for (name, [low, high], min, max) in ranges {
            if !(min..=max).contains(&low) || !(min..=max).contains(&high) || low > high {
                return Err(format!("{name} must be an ordered range in {min}–{max}"));
            }
        }
        let scalars = [
            ("rate", self.rate, 0.0, 2000.0),
            ("perMeter", self.per_meter, 0.0, 200.0),
            ("delay", self.delay, 0.0, 60.0),
            ("duration", self.duration, 0.0, 600.0),
            ("inheritVelocity", self.inherit_velocity, 0.0, 1.0),
            ("aspect", self.aspect, 1.0, 40.0),
            ("gravity", self.gravity, -10.0, 10.0),
            ("drag", self.drag, 0.0, 60.0),
            ("orbit", self.orbit, -100.0, 100.0),
            ("attract", self.attract, -200.0, 200.0),
            ("wind", self.wind, 0.0, 10.0),
            ("intensity", self.intensity, 0.0, 8.0),
            ("additive", self.additive, 0.0, 1.0),
        ];
        for (name, value, min, max) in scalars {
            if !(min..=max).contains(&value) {
                return Err(format!("{name} must be {min}–{max}"));
            }
        }
        if self.burst > 2000 {
            return Err("burst must be 0–2000".into());
        }
        if self.burst == 0 && self.rate == 0.0 && self.per_meter == 0.0 {
            return Err("one of burst, rate or perMeter must be above 0".into());
        }
        let volume = match self.volume {
            Volume::Point {} => true,
            Volume::Sphere { radius, inner }
            | Volume::Hemisphere { radius, inner }
            | Volume::Disc { radius, inner } => {
                (0.0..=100.0).contains(&radius) && (0.0..=1.0).contains(&inner)
            }
            Volume::Cone { radius, angle } => {
                (0.0..=100.0).contains(&radius) && (0.0..=std::f32::consts::PI).contains(&angle)
            }
            Volume::Box { size } => size.iter().all(|v| (0.0..=100.0).contains(v)),
        };
        if !volume {
            return Err("volume is outside its range".into());
        }
        if !self.offset.iter().all(|v| (-100.0..=100.0).contains(v)) {
            return Err("offset must hold values in −100–100".into());
        }
        if let Some(t) = self.turbulence
            && !((0.0..=200.0).contains(&t.strength) && (0.0..=20.0).contains(&t.frequency))
        {
            return Err("turbulence is outside its range".into());
        }
        if !(1..=8).contains(&self.colors.len())
            || !self
                .colors
                .iter()
                .chain(&self.end_color)
                .all(|c| crate::valid_color(c))
        {
            return Err("colors must be 1–8 #RRGGBB values".into());
        }
        let tints = &self.color_curve;
        if tints.len() > 8
            || !tints.windows(2).all(|pair| pair[0].0 < pair[1].0)
            || !tints
                .iter()
                .all(|(age, color)| (0.0..=1.0).contains(age) && crate::valid_color(color))
        {
            return Err(
                "colorCurve must contain up to 8 #RRGGBB keys with rising ages in 0–1".into(),
            );
        }
        curve("sizeCurve", &self.size_curve)?;
        curve("opacityCurve", &self.opacity_curve)
    }
}
