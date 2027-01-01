//! Particle stage: stateful, pooled particle systems for gameplay effects.
//!
//! [`crate::render`] samples a closed-form shape at any time. A [`Stage`] steps particles instead,
//! so emitters can move, turn, stop early and react to gravity and wind that change while playing.
//! A [`Document`] describes one effect as emitters that play together. Runs are reproducible: the
//! same calls with the same seeds and time steps give the same output.
//!
//! # Particle stream
//!
//! [`Stage::packets`] holds [`STRIDE`] `f32` values per particle in emission order:
//!
//! | Offset | Meaning |
//! |---|---|
//! | 0–2 | World XYZ |
//! | 3 | Diameter, or long side when the aspect is not 1 |
//! | 4–7 | By facing: camera (roll, 0, 0, 0), velocity (world direction, 0), others a world quaternion |
//! | 8–10 | Linear RGB multiplied by intensity |
//! | 11 | Opacity |
//! | 12 | Sprite index plus 16 × facing index, in declaration order |
//! | 13 | 0 covers, 1 adds light |
//! | 14 | Long side divided by short side |
//! | 15 | Age, 0–1 |
//!
//! Surface and tumbling sprites lie in the local XZ plane with their normal along local +Y.
mod control;
mod document;
mod effect;
mod math;
#[cfg(test)]
mod tests;
mod trail;

pub use document::{
    Align, Contact, Document, Emitter, Facing, Range, Space, Sprite, Turbulence, Volume,
};
use effect::{Effect, Particle};
use math::{Quat, Vec3, add, between, conjugate, dot, length, multiply, normalize, rotate, sample};
use math::{scale, sub, tint_at, turn};
use std::rc::Rc;
use trail::Trail;
pub use trail::TrailStyle;

/// Number of `f32` values per particle in the stream.
pub const STRIDE: usize = 16;
/// Number of `f32` values per trail vertex.
///
/// They are world XYZ, side (−1 or 1), tangent XYZ, width, linear RGB, opacity and additivity.
pub const TRAIL_STRIDE: usize = 13;
/// Most effects that can play at once.
pub const MAX_EFFECTS: usize = 512;
/// Most trails that can exist at once.
pub const MAX_TRAILS: usize = 64;
/// Most particles that `rate` and `perMeter` of one emitter give in one [`Stage::update`].
///
/// The parts of a long step share it evenly. What a long frame or a jump of the emitter would
/// add beyond it is left out and not owed later.
pub const MAX_FLOW: u32 = 2000;
const STEP: f32 = 1.0 / 60.0;
/// Longest distance in meters that counts as travel in one update. It keeps the arithmetic finite.
const MAX_TRAVEL: f32 = 1.0e9;

/// Placement and variation of one [`Stage::play`] call.
#[derive(Debug, Clone, Copy)]
pub struct Placement {
    /// World position in meters.
    pub position: [f32; 3],
    /// World rotation as an XYZW quaternion. The surface normal is its +Y axis.
    pub rotation: [f32; 4],
    /// Uniform size multiplier, 0.001–1000. Speeds scale with it.
    pub scale: f32,
    /// Energy multiplier, 0–8. Counts scale with it and speeds with its square root.
    pub strength: f32,
    /// Seed of all random choices.
    pub seed: u32,
}

/// Pull felt by emitters with a `gravity` response.
#[derive(Clone, Copy)]
enum Gravity {
    Uniform(Vec3),
    /// Constant pull toward a point, as on the surface of a small planet.
    Center {
        point: Vec3,
        acceleration: f32,
    },
}

impl Gravity {
    fn at(self, position: Vec3) -> Vec3 {
        match self {
            Self::Uniform(pull) => pull,
            Self::Center {
                point,
                acceleration,
            } => {
                let toward = sub(point, position);
                if length(toward) < 1e-6 {
                    return [0.0; 3];
                }
                scale(normalize(toward), acceleration)
            }
        }
    }
}

/// Pool of playing effects, their particles and trails.
pub struct Stage {
    definitions: Vec<(u32, Rc<Document>)>,
    effects: Vec<Option<Effect>>,
    particles: Vec<Particle>,
    trails: Vec<Trail>,
    serial: u32,
    gravity: Gravity,
    ground: Option<(Vec3, f32)>,
    wind: Vec3,
    density: f32,
    limit: usize,
    dropped: u32,
    finished: Vec<u32>,
    packets: Vec<f32>,
    ribbon: Vec<f32>,
    strips: Vec<u32>,
}

impl Default for Stage {
    fn default() -> Self {
        Self {
            definitions: Vec::new(),
            effects: Vec::new(),
            particles: Vec::new(),
            trails: Vec::new(),
            serial: 0,
            gravity: Gravity::Uniform([0.0, -9.81, 0.0]),
            ground: None,
            wind: [0.0; 3],
            density: 1.0,
            limit: 10_000,
            dropped: 0,
            finished: Vec::new(),
            packets: Vec::new(),
            ribbon: Vec::new(),
            strips: Vec::new(),
        }
    }
}

fn finite(v: &[f32]) -> bool {
    v.iter().all(|x| x.is_finite())
}

fn unit(rotation: Quat) -> Result<Quat, String> {
    let l = rotation.iter().map(|v| v * v).sum::<f32>().sqrt();
    if !l.is_finite() || l < 1e-6 {
        return Err("Invalid rotation".into());
    }
    Ok(rotation.map(|v| v / l))
}

impl Stage {
    fn next(&mut self) -> Result<u32, String> {
        self.serial = self.serial.checked_add(1).ok_or("Handle space exhausted")?;
        Ok(self.serial)
    }
    fn effect(&mut self, id: u32) -> Option<&mut Effect> {
        self.effects.iter_mut().flatten().find(|e| e.id == id)
    }

    /// Stores a validated document and returns its definition handle.
    ///
    /// # Errors
    ///
    /// Fails when 256 definitions are already stored.
    pub fn define(&mut self, document: Document) -> Result<u32, String> {
        if self.definitions.len() >= 256 {
            return Err("Definition limit 256".into());
        }
        let id = self.next()?;
        self.definitions.push((id, Rc::new(document)));
        Ok(id)
    }
    /// Removes a definition. Playing effects continue. Unknown handles are ignored.
    pub fn undefine(&mut self, id: u32) {
        self.definitions.retain(|entry| entry.0 != id);
    }

    /// Starts an effect and returns its handle. Particles appear on the next [`Stage::update`].
    ///
    /// The slot is reclaimed by itself once the effect has nothing left to emit or draw.
    ///
    /// # Errors
    ///
    /// Fails for an unknown definition, a value outside the ranges of [`Placement`] or when
    /// [`MAX_EFFECTS`] effects are playing.
    pub fn play(&mut self, definition: u32, at: Placement) -> Result<u32, String> {
        let document = self
            .definitions
            .iter()
            .find(|entry| entry.0 == definition)
            .ok_or("Unknown definition")?
            .1
            .clone();
        if !finite(&at.position) {
            return Err("Invalid position".into());
        }
        let rotation = unit(at.rotation)?;
        if !(0.001..=1000.0).contains(&at.scale) || !(0.0..=8.0).contains(&at.strength) {
            return Err("scale must be 0.001–1000 and strength 0–8".into());
        }
        let slot = match self.effects.iter().position(Option::is_none) {
            Some(slot) => slot,
            None if self.effects.len() < MAX_EFFECTS => {
                self.effects.push(None);
                self.effects.len() - 1
            }
            None => return Err(format!("Effect limit {MAX_EFFECTS}")),
        };
        let id = self.next()?;
        let at = Placement { rotation, ..at };
        self.effects[slot] = Some(Effect::new(id, document, at));
        Ok(id)
    }

    /// Moves an effect. Its speed for `inheritVelocity` comes from the distance per update,
    /// unless [`Stage::set_velocity`] gave one.
    ///
    /// Returns false when the effect has already finished.
    ///
    /// # Errors
    ///
    /// Fails for a position or rotation that is not finite.
    pub fn place(&mut self, id: u32, position: Vec3, rotation: Quat) -> Result<bool, String> {
        if !finite(&position) {
            return Err("Invalid position".into());
        }
        let rotation = unit(rotation)?;
        Ok(self.effect(id).is_some_and(|e| {
            e.position = position;
            e.rotation = rotation;
            true
        }))
    }
    /// Replaces the palette of all emitters of one effect for particles emitted from now on.
    ///
    /// Colors are packed as `0xRRGGBB` in sRGB. An empty slice restores the authored palette.
    /// Returns false when the effect has already finished.
    pub fn tint(&mut self, id: u32, colors: &[u32]) -> bool {
        self.effect(id).is_some_and(|e| {
            e.colors = colors.iter().map(|&c| crate::linear_rgb(c)).collect();
            true
        })
    }
    /// Stops emitting. Living particles finish. Returns false when the effect has already finished.
    pub fn stop(&mut self, id: u32) -> bool {
        self.effect(id).is_some_and(|e| {
            e.stopped = true;
            true
        })
    }
    /// Removes an effect and its particles at once. Unknown handles are ignored.
    pub fn kill(&mut self, id: u32) {
        let slot = self
            .effects
            .iter()
            .position(|e| e.as_ref().is_some_and(|e| e.id == id));
        if let Some(slot) = slot {
            self.particles.retain(|p| p.slot as usize != slot);
            self.effects[slot] = None;
            self.finished.push(id);
        }
    }
    /// Removes every effect, particle and trail. Definitions stay.
    pub fn clear(&mut self) {
        self.finished
            .extend(self.effects.iter().flatten().map(|e| e.id));
        self.effects.clear();
        self.particles.clear();
        self.trails.clear();
        self.write();
    }

    /// Sets gravity in m/s². It applies to living particles as well.
    ///
    /// # Errors
    ///
    /// Fails for a value that is not finite.
    pub fn set_gravity(&mut self, gravity: Vec3) -> Result<(), String> {
        if !finite(&gravity) {
            return Err("Invalid gravity".into());
        }
        self.gravity = Gravity::Uniform(gravity);
        Ok(())
    }
    /// Pulls every particle toward a world point with the same acceleration in m/s², instead of along
    /// one direction. It applies to living particles as well. A negative value pushes them away.
    ///
    /// # Errors
    ///
    /// Fails for a value that is not finite.
    pub fn set_gravity_center(&mut self, point: Vec3, acceleration: f32) -> Result<(), String> {
        if !finite(&point) || !acceleration.is_finite() {
            return Err("Invalid gravity center".into());
        }
        self.gravity = Gravity::Center {
            point,
            acceleration,
        };
        Ok(())
    }
    /// Sets a ball that particles with a `contact` rest on or end at. A radius of zero removes it.
    ///
    /// # Errors
    ///
    /// Fails for a value that is not finite or a negative radius.
    pub fn set_ground(&mut self, center: Vec3, radius: f32) -> Result<(), String> {
        if !finite(&center) || !(0.0..=1e6).contains(&radius) {
            return Err("Invalid ground".into());
        }
        self.ground = (radius > 0.0).then_some((center, radius));
        Ok(())
    }
    /// Sets the wind acceleration in m/s² felt by emitters with a `wind` response.
    ///
    /// # Errors
    ///
    /// Fails for a value that is not finite.
    pub fn set_wind(&mut self, wind: Vec3) -> Result<(), String> {
        if !finite(&wind) {
            return Err("Invalid wind".into());
        }
        self.wind = wind;
        Ok(())
    }
    /// Sets the share of authored particles to emit, 0–1, and the largest number alive.
    ///
    /// A burst keeps at least one particle unless the density is 0.
    ///
    /// # Errors
    ///
    /// Fails for a density outside 0–1 or a limit above 100,000.
    pub fn budget(&mut self, density: f32, limit: usize) -> Result<(), String> {
        if !(0.0..=1.0).contains(&density) || limit > 100_000 {
            return Err("density must be 0–1 and limit at most 100000".into());
        }
        self.density = density;
        self.limit = limit;
        Ok(())
    }

    /// Creates an empty trail and returns its handle.
    ///
    /// # Errors
    ///
    /// Fails for a style outside its documented limits or when [`MAX_TRAILS`] exist.
    pub fn trail(&mut self, style: TrailStyle) -> Result<u32, String> {
        if self.trails.len() >= MAX_TRAILS {
            return Err(format!("Trail limit {MAX_TRAILS}"));
        }
        if !style.valid() {
            return Err("Invalid trail style".into());
        }
        let id = self.next()?;
        self.trails.push(Trail::new(id, style));
        Ok(id)
    }
    /// Adds the current world position of the followed object. Returns false for an unknown trail.
    ///
    /// # Errors
    ///
    /// Fails for a position that is not finite.
    pub fn extend_trail(&mut self, id: u32, position: Vec3) -> Result<bool, String> {
        if !finite(&position) {
            return Err("Invalid position".into());
        }
        let trail = self.trails.iter_mut().find(|t| t.id == id && !t.released);
        Ok(trail.map(|t| t.push(position)).is_some())
    }
    /// Breaks a trail so a teleport is not drawn as a line. Unknown handles are ignored.
    pub fn cut_trail(&mut self, id: u32) {
        if let Some(trail) = self.trails.iter_mut().find(|t| t.id == id) {
            trail.cut();
        }
    }
    /// Lets a trail fade out and frees it afterwards. Unknown handles are ignored.
    pub fn release_trail(&mut self, id: u32) {
        if let Some(trail) = self.trails.iter_mut().find(|t| t.id == id) {
            trail.released = true;
        }
    }

    /// Advances everything by `seconds` and rebuilds the streams.
    ///
    /// Long steps are divided, up to 16 parts, to keep curved paths stable. However long the step
    /// and however far an emitter moved, each emitter gives at most [`MAX_FLOW`] particles from
    /// `rate` and `perMeter` and owes less than one particle afterwards. An update of 0 seconds
    /// still starts bursts, but a move in it gives no `perMeter` particles.
    ///
    /// # Errors
    ///
    /// Fails unless `seconds` is within 0–10 inclusive.
    pub fn update(&mut self, seconds: f32) -> Result<(), String> {
        if !(0.0..=10.0).contains(&seconds) {
            return Err("Expected seconds in 0..10".into());
        }
        let steps = (seconds / STEP - 0.001).ceil().clamp(1.0, 16.0);
        let dt = seconds / steps;
        if seconds > 0.0 {
            for e in self.effects.iter_mut().flatten() {
                e.velocity = scale(sub(e.position, e.previous), 1.0 / seconds);
            }
        }
        for _ in 0..steps as u32 {
            self.advance(dt);
            self.emit(dt, 1.0 / steps);
        }
        for slot in &mut self.effects {
            let Some(effect) = slot else { continue };
            effect.previous = effect.position;
            if effect.alive == 0 && effect.exhausted() && !effect.held() {
                self.finished.push(effect.id);
                *slot = None;
            }
        }
        for trail in &mut self.trails {
            trail.update(seconds);
        }
        self.trails.retain(|t| !t.finished());
        self.write();
        Ok(())
    }

    fn advance(&mut self, dt: f32) {
        let Self {
            effects,
            particles,
            gravity,
            ground,
            wind,
            ..
        } = self;
        particles.retain_mut(|p| {
            let effect = effects[p.slot as usize]
                .as_mut()
                .expect("a particle keeps its effect");
            p.age += dt;
            if p.age >= p.lifetime {
                effect.alive -= 1;
                return false;
            }
            if p.resting {
                return true;
            }
            let e = &effect.document.emitters[p.emitter as usize];
            let (center, normal, to_frame) = match e.space {
                Space::World => (
                    effect.position,
                    rotate(effect.rotation, [0.0, 1.0, 0.0]),
                    [0.0, 0.0, 0.0, 1.0],
                ),
                Space::Local => ([0.0; 3], [0.0, 1.0, 0.0], conjugate(effect.rotation)),
            };
            let pull = if e.gravity == 0.0 {
                [0.0; 3]
            } else {
                gravity.at(match e.space {
                    Space::World => p.position,
                    Space::Local => add(effect.position, rotate(effect.rotation, p.position)),
                })
            };
            let outside = add(scale(pull, e.gravity), scale(*wind, e.wind));
            let mut force = rotate(to_frame, outside);
            if e.attract != 0.0 {
                let inward = normalize(sub(center, p.position));
                force = add(force, scale(inward, e.attract));
            }
            if let Some(t) = e.turbulence {
                let w = p.age * t.frequency * std::f32::consts::TAU;
                let wave = |i: usize| {
                    ((w + p.phase[i]).sin() + 0.5 * (w * 1.7 + p.phase[(i + 1) % 3]).sin()) / 1.5
                };
                force = add(force, scale([wave(0), wave(1), wave(2)], t.strength));
            }
            p.velocity = scale(add(p.velocity, scale(force, dt)), 1.0 / (1.0 + e.drag * dt));
            // World points expressed in the space of this particle.
            let inside = |point: Vec3| match e.space {
                Space::World => point,
                Space::Local => rotate(to_frame, sub(point, effect.position)),
            };
            let before = p.position;
            p.position = add(p.position, scale(p.velocity, dt));
            if e.orbit != 0.0 {
                let q = turn(normal, e.orbit * dt);
                p.position = add(center, rotate(q, sub(p.position, center)));
                p.velocity = rotate(q, p.velocity);
            }
            if e.cling {
                let middle = match *gravity {
                    Gravity::Center { point, .. } => inside(point),
                    Gravity::Uniform(_) => center,
                };
                let from = sub(before, middle);
                let height = length(from);
                let up = normalize(sub(p.position, middle));
                if height > 1e-6 && up != [0.0; 3] {
                    p.position = add(middle, scale(up, height));
                    p.velocity = sub(p.velocity, scale(up, dot(p.velocity, up)));
                    p.rotation = multiply(between(normalize(from), up), p.rotation);
                }
            }
            p.roll += p.spin * dt;
            if e.contact != Contact::None
                && let Some((point, radius)) = *ground
            {
                let middle = inside(point);
                let from = sub(p.position, middle);
                // Only a falling particle lands. One born below the ground may still leave it.
                if length(from) <= radius && dot(p.velocity, from) < 0.0 {
                    if e.contact == Contact::End {
                        effect.alive -= 1;
                        return false;
                    }
                    p.position = add(middle, scale(normalize(from), radius));
                    p.resting = true;
                }
            }
            true
        });
    }

    fn emit(&mut self, dt: f32, share: f32) {
        for slot in 0..self.effects.len() {
            let Some(effect) = self.effects[slot].as_mut() else {
                continue;
            };
            if effect.stopped || effect.paused {
                continue;
            }
            let document = effect.document.clone();
            let before = effect.time;
            effect.time += dt;
            let shared = if effect.essential { 1.0 } else { self.density };
            let amount = effect.strength * effect.density * shared;
            // While the time stands still a move leaves nothing behind, and nothing is owed for it.
            let travelled = if dt > 0.0 {
                (length(sub(effect.position, effect.previous)) * share).min(MAX_TRAVEL)
            } else {
                0.0
            };
            let allowance = (MAX_FLOW as f32 * share) as u32;
            for (index, e) in document.emitters.iter().enumerate() {
                let now = effect.time - e.delay;
                if now < 0.0 {
                    continue;
                }
                let state = &mut effect.progress[index];
                let cycle = if e.looping && e.duration > 0.0 {
                    (now / e.duration) as u32
                } else {
                    0
                };
                let mut count = 0;
                if e.burst > 0 && amount > 0.0 && (!state.started || cycle > state.cycle) {
                    count += ((e.burst as f32 * amount).round() as u32).max(1);
                }
                state.started = true;
                state.cycle = cycle;
                if e.looping || before - e.delay < e.duration {
                    state.carry += (e.rate * dt + e.per_meter * travelled) * amount;
                    count += (state.carry as u32).min(allowance);
                    state.carry = state.carry.fract();
                }
                for _ in 0..count {
                    if self.particles.len() >= self.limit && !effect.essential {
                        self.dropped = self.dropped.saturating_add(1);
                        continue;
                    }
                    let particle = effect.birth(slot, index, e, dt);
                    self.particles.push(particle);
                    effect.alive += 1;
                }
            }
        }
    }

    fn write(&mut self) {
        self.packets.clear();
        self.packets.reserve(self.particles.len() * STRIDE);
        for p in &self.particles {
            let effect = self.effects[p.slot as usize]
                .as_ref()
                .expect("a particle keeps its effect");
            let e = &effect.document.emitters[p.emitter as usize];
            let age = p.age / p.lifetime;
            let local = e.space == Space::Local;
            let position = if local {
                add(effect.position, rotate(effect.rotation, p.position))
            } else {
                p.position
            };
            let rotation = match e.facing {
                Facing::Camera => [p.roll, 0.0, 0.0, 0.0],
                Facing::Velocity => {
                    let v = if local {
                        rotate(effect.rotation, p.velocity)
                    } else {
                        p.velocity
                    };
                    let [x, y, z] = normalize(v);
                    [x, y, z, 0.0]
                }
                Facing::Surface | Facing::Tumble => {
                    let turned = multiply(p.rotation, turn(p.axis, p.roll));
                    if local {
                        multiply(effect.rotation, turned)
                    } else {
                        turned
                    }
                }
            };
            let color = match effect.end_colors[p.emitter as usize] {
                Some(end) => add(scale(p.color, 1.0 - age), scale(end, age)),
                None => p.color,
            };
            let color = match effect.tints[p.emitter as usize].as_slice() {
                [] => color,
                tints => {
                    let tint = tint_at(tints, age);
                    [0, 1, 2].map(|i| color[i] * tint[i])
                }
            };
            self.packets.extend_from_slice(&position);
            self.packets.push(p.size * sample(&e.size_curve, age));
            self.packets.extend_from_slice(&rotation);
            self.packets.extend_from_slice(&color);
            self.packets.extend_from_slice(&[
                sample(&e.opacity_curve, age).min(1.0),
                (e.sprite as u8 + 16 * e.facing as u8) as f32,
                e.additive,
                e.aspect,
                age,
            ]);
        }
        self.ribbon.clear();
        self.strips.clear();
        for trail in &self.trails {
            trail.write(&mut self.ribbon, &mut self.strips);
        }
    }

    /// Particle stream of the last update. See the module documentation for its layout.
    pub fn packets(&self) -> &[f32] {
        &self.packets
    }
    /// Trail vertices of the last update, [`TRAIL_STRIDE`] values each.
    pub fn ribbon(&self) -> &[f32] {
        &self.ribbon
    }
    /// Vertex count of each consecutive strip in [`Stage::ribbon`].
    pub fn strips(&self) -> &[u32] {
        &self.strips
    }
    /// Returns the handles of effects that ended since the last call.
    pub fn take_finished(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.finished)
    }
    /// Whether an effect is still playing.
    pub fn playing(&self, id: u32) -> bool {
        self.effects.iter().flatten().any(|e| e.id == id)
    }
    /// Playing effects, living particles, trails and particles dropped by the limit so far.
    pub fn statistics(&self) -> [u32; 4] {
        [
            self.effects.iter().flatten().count() as u32,
            self.particles.len() as u32,
            self.trails.len() as u32,
            self.dropped,
        ]
    }
}
