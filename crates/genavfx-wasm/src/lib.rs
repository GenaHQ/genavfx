use genavfx_core::{Effect, render, valid_color};
use std::collections::BTreeMap;
use wasm_bindgen::prelude::*;

struct Instance {
    effect: Effect,
    position: [f32; 3],
    time: f32,
    stopped: bool,
}
#[wasm_bindgen]
#[derive(Default)]
pub struct World {
    definitions: BTreeMap<u32, Effect>,
    live: BTreeMap<u32, Instance>,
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
        self.live
            .get_mut(&id)
            .ok_or_else(|| "Unknown instance".into())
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
        self.definitions.insert(id, e);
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
        if self.live.len() >= 64 {
            return Err("Instance limit 64".into());
        }
        let position = [x, y, z];
        if !position.iter().all(|v| v.is_finite()) {
            return Err("Invalid position".into());
        }
        let mut effect = self
            .definitions
            .get(&def)
            .ok_or("Unknown definition")?
            .clone();
        if let Some(seed) = seed {
            effect.seed = seed;
        }
        let id = self.handle()?;
        self.live.insert(
            id,
            Instance {
                effect,
                position,
                time: 0.,
                stopped: false,
            },
        );
        Ok(id)
    }
    pub fn set(&mut self, id: u32, key: &str, value: &str) -> Result<(), String> {
        let e = &mut self.instance(id)?.effect;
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
        self.live.remove(&id);
    }
    pub fn update(&mut self, seconds: f32, absolute: bool) -> Result<(), String> {
        if !(0.0..=86400.).contains(&seconds) {
            return Err("Expected seconds in 0..86400".into());
        }
        self.buffer.clear();
        for i in self.live.values_mut().filter(|i| !i.stopped) {
            let t = if absolute { seconds } else { i.time + seconds };
            i.time = i.effect.sample_time(t).unwrap_or(i.effect.duration);
            if i.time < i.effect.duration {
                render(
                    &i.effect,
                    i.position,
                    i.effect.seed,
                    i.time,
                    &mut self.buffer,
                )?
            }
        }
        self.particles = self
            .buffer
            .as_chunks::<10>()
            .0
            .iter()
            .filter(|v| v[8] == 0.)
            .count();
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
