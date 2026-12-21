use genavfx_core::composition::Document;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Composition(Document);

#[wasm_bindgen]
impl Composition {
    #[wasm_bindgen(constructor)]
    pub fn new(json: &str) -> Result<Self, String> {
        Document::parse(json).map(Self)
    }
    pub fn serialize(&self) -> Result<String, String> {
        self.0.json()
    }
    pub fn seek(&self, seconds: f64) -> Result<Vec<f32>, String> {
        self.0.seek(seconds)
    }
}
