//! JavaScript wrapper for multi-layer compositions.

use genavfx_core::composition::Document;
use wasm_bindgen::prelude::*;

/// Validated multi-layer composition.
#[wasm_bindgen]
pub struct Composition(Document);

#[wasm_bindgen]
impl Composition {
    /// Parses and validates a JSON composition of up to 64 KiB. Fails when it is invalid.
    #[wasm_bindgen(constructor)]
    pub fn new(json: &str) -> Result<Self, String> {
        Document::parse(json).map(Self)
    }
    /// Returns the composition as compact JSON.
    pub fn serialize(&self) -> Result<String, String> {
        self.0.json()
    }
    /// Samples all active layers at `seconds` into a new array of 17 floats per instance.
    ///
    /// Values are geometry ID, primitive ID, XYZ position, XYZW quaternion, XYZ scale, linear RGB,
    /// opacity and quality tier. Fails when `seconds` is negative or not finite.
    pub fn seek(&self, seconds: f64) -> Result<Vec<f32>, String> {
        self.0.seek(seconds)
    }
}
