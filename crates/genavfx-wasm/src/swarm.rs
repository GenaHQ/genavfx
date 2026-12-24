//! JavaScript wrapper for a flock.

use genavfx_core::swarm::{Style, Swarm};
use wasm_bindgen::prelude::*;

/// A flock with a borrowed output stream of 8 floats per member.
#[wasm_bindgen]
pub struct Flock(Swarm);

#[wasm_bindgen]
impl Flock {
    /// Creates members around XYZ.
    #[wasm_bindgen(constructor)]
    pub fn new(count: u32, x: f32, y: f32, z: f32, radius: f32, seed: u32) -> Result<Self, String> {
        Swarm::new(count as usize, [x, y, z], radius, seed).map(Self)
    }
    /// Sets speed, agility, sight, separation, alignment, cohesion, attraction, reach, orbit,
    /// wander and the XYZ drift, in this order.
    pub fn style(&mut self, values: &[f32]) -> Result<(), String> {
        let v: [f32; 13] = values
            .try_into()
            .map_err(|_| "Expected 13 numbers".to_string())?;
        self.0.set_style(Style {
            speed: v[0],
            agility: v[1],
            sight: v[2],
            separation: v[3],
            alignment: v[4],
            cohesion: v[5],
            attraction: v[6],
            reach: v[7],
            orbit: v[8],
            wander: v[9],
            drift: [v[10], v[11], v[12]],
        })
    }
    /// Sets the goals from XYZ triples.
    pub fn goals(&mut self, values: &[f32]) -> Result<(), String> {
        if !values.len().is_multiple_of(3) {
            return Err("Expected XYZ triples".into());
        }
        self.0.set_goals(values.as_chunks::<3>().0)
    }
    /// Throws members within `reach` of XYZ away.
    pub fn scatter(&mut self, x: f32, y: f32, z: f32, reach: f32, speed: f32) {
        self.0.scatter([x, y, z], reach, speed);
    }
    /// Advances by up to one second.
    pub fn update(&mut self, seconds: f32) {
        self.0.update(seconds);
    }
    /// Byte offset of the stream.
    #[wasm_bindgen(js_name = streamPointer)]
    pub fn stream_pointer(&self) -> usize {
        self.0.stream().as_ptr() as usize
    }
    /// Length of the stream in floats.
    #[wasm_bindgen(js_name = streamLength)]
    pub fn stream_length(&self) -> usize {
        self.0.stream().len()
    }
}
