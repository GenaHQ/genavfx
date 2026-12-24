//! WebAssembly bindings for the GenaVFX simulation.
//!
//! [`World`] plays effect documents and exposes their render packets through a borrowed buffer.
//! `Composition` samples multi-layer compositions into owned arrays. `Particles` steps pooled
//! particle effects and trails. Fallible exports throw
//! their error message as a string in JavaScript.
#![warn(missing_docs)]

use genavfx_core::{Effect, render_detail, valid_color};
use std::collections::BTreeMap;
use std::rc::Rc;
mod composition;
mod particles;
mod quality;
mod survival;
mod swarm;
use quality::{Policy, View};
#[cfg(test)]
mod tests;
use wasm_bindgen::prelude::*;

struct Instance {
    effect: Rc<Effect>,
    seed: u32,
    position: [f32; 3],
    time: f32,
    stopped: bool,
}
/// Playback world with up to 256 compiled definitions and 256 live instances.
///
/// Handles are positive integers that are never reused within a world. An instance keeps its handle
/// after it stops or finishes, until it is destroyed.
#[wasm_bindgen]
#[derive(Default)]
pub struct World {
    definitions: BTreeMap<u32, Rc<Effect>>,
    // Ordered by priority then monotonic handle. Slot indices never escape the world.
    live: Vec<(u32, u32, usize)>,
    slots: Vec<Option<Instance>>,
    free: Vec<usize>,
    reused: usize,
    view: Option<View>,
    policy: Policy,
    active: usize,
    reduced: usize,
    skipped: usize,
    culled: usize,
    serial: u32,
    buffer: Vec<f32>,
    particles: usize,
}
impl World {
    fn handle(&mut self) -> Result<u32, String> {
        self.serial = self.serial.checked_add(1).ok_or("Handle space exhausted")?;
        Ok(self.serial)
    }
    fn instance(&mut self, id: u32) -> Result<&mut Instance, String> {
        let slot = self
            .live
            .iter()
            .find(|entry| entry.1 == id)
            .ok_or("Unknown instance")?
            .2;
        Ok(self.slots[slot].as_mut().unwrap())
    }
}

#[wasm_bindgen]
impl World {
    /// Creates an empty world with full quality limits and no view.
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    /// Validates an effect document and returns it as normalized JSON without storing it.
    ///
    /// Fails when the document is invalid.
    pub fn validate(&self, json: &str) -> Result<String, String> {
        Effect::parse(json)?.json()
    }
    /// Validates and stores an effect document and returns its definition handle.
    ///
    /// Fails when the document is invalid or 256 definitions are already stored.
    pub fn compile(&mut self, json: &str) -> Result<u32, String> {
        if self.definitions.len() >= 256 {
            return Err("Definition limit 256".into());
        }
        let e = Effect::parse(json)?;
        let id = self.handle()?;
        self.definitions.insert(id, Rc::new(e));
        Ok(id)
    }
    /// Removes a definition. Live instances keep playing. Unknown handles are ignored.
    pub fn release(&mut self, id: u32) {
        self.definitions.remove(&id);
    }
    /// Creates an instance of definition `def` at a world position in meters and returns its handle.
    ///
    /// The instance starts at time 0 with priority 4. Without `seed` it uses the seed of the document.
    /// Packets appear after the next `update`. Fails when 256 instances are live, the position is not
    /// finite or the definition is unknown.
    pub fn spawn(
        &mut self,
        def: u32,
        x: f32,
        y: f32,
        z: f32,
        seed: Option<u32>,
    ) -> Result<u32, String> {
        if self.live.len() >= 256 {
            return Err("Instance limit 256".into());
        }
        let position = [x, y, z];
        if !position.iter().all(|v| v.is_finite()) {
            return Err("Invalid position".into());
        }
        let effect = self
            .definitions
            .get(&def)
            .ok_or("Unknown definition")?
            .clone();
        let id = self.handle()?;
        let slot = if let Some(index) = self.free.pop() {
            self.reused += 1;
            index
        } else {
            self.slots.push(None);
            self.slots.len() - 1
        };
        self.slots[slot] = Some(Instance {
            seed: seed.unwrap_or(effect.seed),
            effect,
            position,
            time: 0.,
            stopped: false,
        });
        self.live.push((4, id, slot));
        self.live.sort_unstable();
        Ok(id)
    }
    /// Changes one parameter of an instance without affecting its definition or other instances.
    ///
    /// `key` is `color` (`#RRGGBB`), `intensity` (0–3) or `emission` (integer 1–2000). Packets change
    /// after the next `update`. Fails for an unknown instance, key or invalid value.
    pub fn set(&mut self, id: u32, key: &str, value: &str) -> Result<(), String> {
        let e = Rc::make_mut(&mut self.instance(id)?.effect);
        match key {
            "color" if valid_color(value) => e.color = value.into(),
            "intensity" => {
                e.intensity = value
                    .parse()
                    .ok()
                    .filter(|v| (0.0..=3.).contains(v))
                    .ok_or("Invalid intensity")?
            }
            "emission" => {
                e.emission = value
                    .parse()
                    .ok()
                    .filter(|v| (1..=2000).contains(v))
                    .ok_or("Invalid emission")?
            }
            _ => return Err(format!("Invalid parameter {key}")),
        }
        Ok(())
    }
    /// Hides an instance from later updates and freezes its clock. The instance stays live.
    ///
    /// Fails when the instance is unknown.
    pub fn stop(&mut self, id: u32) -> Result<(), String> {
        self.instance(id)?.stopped = true;
        Ok(())
    }
    /// Resets an instance to time 0 and resumes it if stopped.
    ///
    /// Fails when the instance is unknown.
    pub fn restart(&mut self, id: u32) -> Result<(), String> {
        let i = self.instance(id)?;
        i.time = 0.;
        i.stopped = false;
        Ok(())
    }
    /// Destroys an instance and returns its slot to the pool. Unknown handles are ignored.
    pub fn destroy(&mut self, id: u32) {
        if let Some(index) = self.live.iter().position(|entry| entry.1 == id) {
            let slot = self.live.remove(index).2;
            self.slots[slot] = None;
            self.free.push(slot);
        }
    }
    /// Advances the clocks and rebuilds the packet buffer and per-update counters.
    ///
    /// Adds `seconds` to each clock, or sets every clock to `seconds` when `absolute` is true. Looping
    /// effects wrap and others finish at their duration. Stopped instances are skipped. Culled and
    /// skipped instances still advance. Fails unless `seconds` is within 0–86400 inclusive.
    pub fn update(&mut self, seconds: f32, absolute: bool) -> Result<(), String> {
        if !(0.0..=86400.).contains(&seconds) {
            return Err("Expected seconds in 0..86400".into());
        }
        self.buffer.clear();
        self.active = 0;
        self.particles = 0;
        self.reduced = 0;
        self.culled = 0;
        self.skipped = 0;
        for &(priority, _, slot) in &self.live {
            let i = self.slots[slot].as_mut().unwrap();
            if i.stopped {
                continue;
            }
            let t = if absolute { seconds } else { i.time + seconds };
            i.time = i.effect.sample_time(t).unwrap_or(i.effect.duration);
            if i.time >= i.effect.duration {
                continue;
            }
            let lod = match &self.view {
                Some(view) => match view.tier(i.position) {
                    None => {
                        self.culled += 1;
                        continue;
                    }
                    Some(level) if priority > 3 => level,
                    _ => 3,
                },
                None => 3,
            };
            if self.active >= self.policy.instances {
                self.skipped += 1;
                continue;
            }
            let tier = lod.min(self.policy.tier);
            let requested = (i.effect.emission * [20, 45, 75, 100][tier as usize] + 50) / 100;
            let count = requested
                .max(1)
                .min(self.policy.particles - self.particles as u32);
            render_detail(
                &i.effect,
                i.position,
                i.seed,
                i.time,
                count,
                tier,
                &mut self.buffer,
            )?;
            self.active += 1;
            self.particles += count as usize;
            if tier < 3 || count < i.effect.emission {
                self.reduced += 1;
            }
        }
        Ok(())
    }
    /// Number of live instances, including stopped and finished ones.
    pub fn count(&self) -> usize {
        self.live.len()
    }
    /// Number of particles generated by the last update, excluding strip vertices.
    pub fn particles(&self) -> usize {
        self.particles
    }
    /// Byte offset of the packet buffer in WebAssembly linear memory.
    ///
    /// The buffer belongs to the world and holds 32-bit floats, 10 per packet. Read it before the next
    /// call into WebAssembly, which may rewrite or move it, or grow memory and detach existing views.
    pub fn pointer(&self) -> usize {
        self.buffer.as_ptr() as usize
    }
    /// Length of the packet buffer in 32-bit floats, a multiple of 10.
    pub fn length(&self) -> usize {
        self.buffer.len()
    }
}

/// Resolve ordered time, X, Z and element groups into reaction and expiry pairs.
#[wasm_bindgen(js_name = floorContacts)]
pub fn floor_contacts(contacts: &[f64]) -> Vec<f64> {
    genavfx_core::elements::floor_contacts(contacts)
}
