use genavfx_core::survival::Run;
use wasm_bindgen::prelude::*;

/// A single local survival run.
#[wasm_bindgen]
pub struct SurvivalRun(Run);

#[wasm_bindgen]
impl SurvivalRun {
    /// Choose a hero, basic attack and ultimate by their catalog indices.
    #[wasm_bindgen(constructor)]
    pub fn new(hero: usize, normal: usize, ultimate: usize) -> Self {
        Self(Run::new(hero, normal, ultimate))
    }
    /// Apply movement and one-shot requests.
    pub fn advance(&mut self, dt: f32, x: f32, z: f32, dash: bool, cast: bool) {
        self.0.advance(dt, x, z, dash, cast);
    }
    /// Read the current render state as JSON.
    pub fn frame(&self) -> String {
        self.0.frame()
    }
    /// Select an upgrade.
    pub fn choose(&mut self, slot: usize) {
        self.0.choose(slot);
    }
}
