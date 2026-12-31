//! JavaScript wrapper for the particle stage.

use genavfx_core::particles::{Document, Placement, Stage, TrailStyle};
use wasm_bindgen::prelude::*;

/// Pool of particle effects and trails with borrowed output streams.
///
/// The streams are read through pointers into WebAssembly memory. Read them before the next call
/// into WebAssembly, which may move them or grow the memory.
#[wasm_bindgen]
#[derive(Default)]
pub struct Particles(Stage);

fn array<const N: usize>(values: &[f32]) -> Result<[f32; N], String> {
    values
        .try_into()
        .map_err(|_| format!("Expected {N} numbers"))
}

#[wasm_bindgen]
impl Particles {
    /// Creates an empty stage with gravity (0, −9.81, 0).
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    /// Validates a particle document and returns it as normalized JSON without storing it.
    pub fn validate(&self, json: &str) -> Result<String, String> {
        Document::parse(json)?.json()
    }
    /// Validates and stores a particle document and returns its definition handle.
    pub fn define(&mut self, json: &str) -> Result<u32, String> {
        self.0.define(Document::parse(json)?)
    }
    /// Removes a definition. Playing effects continue.
    pub fn undefine(&mut self, id: u32) {
        self.0.undefine(id);
    }
    /// Starts an effect from XYZ and an XYZW quaternion and returns its handle.
    pub fn play(
        &mut self,
        definition: u32,
        pose: &[f32],
        scale: f32,
        strength: f32,
        seed: u32,
    ) -> Result<u32, String> {
        let [x, y, z, qx, qy, qz, qw] = array(pose)?;
        let at = Placement {
            position: [x, y, z],
            rotation: [qx, qy, qz, qw],
            scale,
            strength,
            seed,
        };
        self.0.play(definition, at)
    }
    /// Moves an effect to XYZ and an XYZW quaternion. Returns false when it has finished.
    pub fn place(&mut self, id: u32, pose: &[f32]) -> Result<bool, String> {
        let [x, y, z, qx, qy, qz, qw] = array(pose)?;
        self.0.place(id, [x, y, z], [qx, qy, qz, qw])
    }
    /// Moves an effect to XYZ and an XYZW quaternion without travel: no velocity and no `perMeter`
    /// particles come from the jump. Returns false when it has finished.
    pub fn warp(&mut self, id: u32, pose: &[f32]) -> Result<bool, String> {
        let [x, y, z, qx, qy, qz, qw] = array(pose)?;
        self.0.warp(id, [x, y, z], [qx, qy, qz, qw])
    }
    /// Sets the world velocity that new particles inherit from XYZ in m/s. An empty slice derives
    /// it again from the distance per update. Returns false when the effect has finished.
    pub fn velocity(&mut self, id: u32, velocity: &[f32]) -> Result<bool, String> {
        let velocity = match velocity {
            [] => None,
            values => Some(array(values)?),
        };
        self.0.set_velocity(id, velocity)
    }
    /// Changes the energy of a playing effect, 0–8. Returns false when it has finished.
    pub fn strength(&mut self, id: u32, strength: f32) -> Result<bool, String> {
        self.0.set_strength(id, strength)
    }
    /// Changes the share of the authored particles that an effect emits, 0–1. Returns false when it
    /// has finished.
    pub fn density(&mut self, id: u32, density: f32) -> Result<bool, String> {
        self.0.set_density(id, density)
    }
    /// Lets an effect ignore the budget of the stage. Returns false when it has finished.
    pub fn essential(&mut self, id: u32, essential: bool) -> bool {
        self.0.set_essential(id, essential)
    }
    /// Suspends emission and keeps the slot. Returns false when the effect has finished.
    pub fn pause(&mut self, id: u32) -> bool {
        self.0.pause(id)
    }
    /// Continues emission after `pause`. Returns false when the effect has finished.
    pub fn resume(&mut self, id: u32) -> bool {
        self.0.resume(id)
    }
    /// Replaces the palette of one effect with packed `0xRRGGBB` colors.
    pub fn tint(&mut self, id: u32, colors: &[u32]) -> bool {
        self.0.tint(id, colors)
    }
    /// Stops emitting and lets living particles finish.
    pub fn stop(&mut self, id: u32) -> bool {
        self.0.stop(id)
    }
    /// Removes an effect and its particles at once.
    pub fn kill(&mut self, id: u32) {
        self.0.kill(id);
    }
    /// Removes every effect, particle and trail.
    pub fn clear(&mut self) {
        self.0.clear();
    }
    /// Sets gravity in m/s².
    pub fn gravity(&mut self, x: f32, y: f32, z: f32) -> Result<(), String> {
        self.0.set_gravity([x, y, z])
    }
    /// Pulls particles toward XYZ with one acceleration in m/s² instead of along a direction.
    #[wasm_bindgen(js_name = gravityCenter)]
    pub fn gravity_center(
        &mut self,
        x: f32,
        y: f32,
        z: f32,
        acceleration: f32,
    ) -> Result<(), String> {
        self.0.set_gravity_center([x, y, z], acceleration)
    }
    /// Sets the ball that particles with a `contact` land on. A radius of zero removes it.
    pub fn ground(&mut self, x: f32, y: f32, z: f32, radius: f32) -> Result<(), String> {
        self.0.set_ground([x, y, z], radius)
    }
    /// Sets wind in m/s².
    pub fn wind(&mut self, x: f32, y: f32, z: f32) -> Result<(), String> {
        self.0.set_wind([x, y, z])
    }
    /// Sets the emitted share, 0–1, and the largest number of living particles.
    pub fn budget(&mut self, density: f32, limit: u32) -> Result<(), String> {
        self.0.budget(density, limit as usize)
    }
    /// Creates a trail from width, lifetime, spacing, opacity, additivity, point limit and two
    /// packed `0xRRGGBB` colors.
    #[allow(clippy::too_many_arguments)]
    pub fn trail(
        &mut self,
        width: f32,
        lifetime: f32,
        spacing: f32,
        opacity: f32,
        additive: f32,
        points: u32,
        head: u32,
        tail: u32,
    ) -> Result<u32, String> {
        self.0.trail(TrailStyle {
            width,
            lifetime,
            spacing,
            points: points as usize,
            head: genavfx_core::linear_rgb(head),
            tail: genavfx_core::linear_rgb(tail),
            opacity,
            additive,
        })
    }
    /// Adds the current position of the followed object to a trail.
    #[wasm_bindgen(js_name = extendTrail)]
    pub fn extend_trail(&mut self, id: u32, x: f32, y: f32, z: f32) -> Result<bool, String> {
        self.0.extend_trail(id, [x, y, z])
    }
    /// Breaks a trail, for example after a teleport.
    #[wasm_bindgen(js_name = cutTrail)]
    pub fn cut_trail(&mut self, id: u32) {
        self.0.cut_trail(id);
    }
    /// Lets a trail fade out and frees it afterwards.
    #[wasm_bindgen(js_name = releaseTrail)]
    pub fn release_trail(&mut self, id: u32) {
        self.0.release_trail(id);
    }
    /// Advances by 0–10 seconds and rebuilds the streams.
    pub fn update(&mut self, seconds: f32) -> Result<(), String> {
        self.0.update(seconds)
    }
    /// Byte offset of the particle stream, 16 floats per particle.
    #[wasm_bindgen(js_name = packetPointer)]
    pub fn packet_pointer(&self) -> usize {
        self.0.packets().as_ptr() as usize
    }
    /// Length of the particle stream in floats.
    #[wasm_bindgen(js_name = packetLength)]
    pub fn packet_length(&self) -> usize {
        self.0.packets().len()
    }
    /// Byte offset of the trail vertices, 13 floats each.
    #[wasm_bindgen(js_name = ribbonPointer)]
    pub fn ribbon_pointer(&self) -> usize {
        self.0.ribbon().as_ptr() as usize
    }
    /// Length of the trail vertices in floats.
    #[wasm_bindgen(js_name = ribbonLength)]
    pub fn ribbon_length(&self) -> usize {
        self.0.ribbon().len()
    }
    /// Vertex count of each trail strip.
    pub fn strips(&self) -> Vec<u32> {
        self.0.strips().to_vec()
    }
    /// Handles of effects that ended since the last call.
    pub fn finished(&mut self) -> Vec<u32> {
        self.0.take_finished()
    }
    /// Whether an effect is still playing.
    pub fn playing(&self, id: u32) -> bool {
        self.0.playing(id)
    }
    /// Playing effects, living particles, trails and particles dropped so far.
    pub fn statistics(&self) -> Vec<u32> {
        self.0.statistics().to_vec()
    }
}
