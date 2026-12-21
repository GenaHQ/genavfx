use genavfx_core::{Effect, render_detail, valid_color};
use std::collections::BTreeMap;
use std::rc::Rc;
mod composition;
mod quality;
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
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn validate(&self, json: &str) -> Result<String, String> {
        Effect::parse(json)?.json()
    }
    pub fn compile(&mut self, json: &str) -> Result<u32, String> {
        if self.definitions.len() >= 256 {
            return Err("Definition limit 256".into());
        }
        let e = Effect::parse(json)?;
        let id = self.handle()?;
        self.definitions.insert(id, Rc::new(e));
        Ok(id)
    }
    pub fn release(&mut self, id: u32) {
        self.definitions.remove(&id);
    }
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
    pub fn stop(&mut self, id: u32) -> Result<(), String> {
        self.instance(id)?.stopped = true;
        Ok(())
    }
    pub fn restart(&mut self, id: u32) -> Result<(), String> {
        let i = self.instance(id)?;
        i.time = 0.;
        i.stopped = false;
        Ok(())
    }
    pub fn destroy(&mut self, id: u32) {
        if let Some(index) = self.live.iter().position(|entry| entry.1 == id) {
            let slot = self.live.remove(index).2;
            self.slots[slot] = None;
            self.free.push(slot);
        }
    }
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
    pub fn count(&self) -> usize {
        self.live.len()
    }
    pub fn particles(&self) -> usize {
        self.particles
    }
    pub fn pointer(&self) -> usize {
        self.buffer.as_ptr() as usize
    }
    pub fn length(&self) -> usize {
        self.buffer.len()
    }
}
