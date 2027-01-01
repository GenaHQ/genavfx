//! Controls of a playing effect for emitters that sit on moving parts of a host.
use super::math::{Quat, Vec3};
use super::{Stage, finite, unit};

impl Stage {
    /// Moves an effect without travel, for a respawn, a rebuild or a replay seek.
    ///
    /// Unlike [`Stage::place`], the jump gives no velocity, no `perMeter` particles and no births
    /// on the way. Local particles move with the effect. Returns false when the effect has
    /// already finished.
    ///
    /// # Errors
    ///
    /// Fails for a position or rotation that is not finite.
    pub fn warp(&mut self, id: u32, position: Vec3, rotation: Quat) -> Result<bool, String> {
        if !finite(&position) {
            return Err("Invalid position".into());
        }
        let rotation = unit(rotation)?;
        Ok(self.effect(id).is_some_and(|e| {
            e.position = position;
            e.previous = position;
            e.rotation = rotation;
            e.velocity = [0.0; 3];
            true
        }))
    }

    /// Sets the world velocity of the emitter point in m/s, or derives it again with `None`.
    ///
    /// A given velocity is what new particles inherit through `inheritVelocity`, as it is. The
    /// distance per update still drives `perMeter` and still spreads births behind a fast
    /// emitter. Give the velocity of the point itself: for a point on a turning body that is the
    /// linear velocity plus angular velocity × arm, counted once. Returns false when the effect
    /// has already finished.
    ///
    /// # Errors
    ///
    /// Fails for a velocity that is not finite.
    pub fn set_velocity(&mut self, id: u32, velocity: Option<Vec3>) -> Result<bool, String> {
        if velocity.is_some_and(|v| !finite(&v)) {
            return Err("Invalid velocity".into());
        }
        Ok(self.effect(id).is_some_and(|e| {
            e.supplied = velocity;
            true
        }))
    }

    /// Changes the energy of a playing effect for particles emitted from now on.
    ///
    /// It has the meaning of [`Placement::strength`](super::Placement::strength): counts scale
    /// with it and speeds with its square root. At 0 nothing is emitted. Returns false when the
    /// effect has already finished.
    ///
    /// # Errors
    ///
    /// Fails for a value outside 0–8.
    pub fn set_strength(&mut self, id: u32, strength: f32) -> Result<bool, String> {
        if !(0.0..=8.0).contains(&strength) {
            return Err("strength must be 0–8".into());
        }
        Ok(self.effect(id).is_some_and(|e| {
            e.strength = strength;
            true
        }))
    }

    /// Changes the share of the authored particles that an effect emits from now on, 0–1.
    ///
    /// It multiplies the density of the stage. Unlike the strength it leaves the speeds alone, so
    /// an effect far away can be thinned without looking weaker. Returns false when the effect
    /// has already finished.
    ///
    /// # Errors
    ///
    /// Fails for a value outside 0–1.
    pub fn set_density(&mut self, id: u32, density: f32) -> Result<bool, String> {
        if !(0.0..=1.0).contains(&density) {
            return Err("density must be 0–1".into());
        }
        Ok(self.effect(id).is_some_and(|e| {
            e.density = density;
            true
        }))
    }

    /// Lets an effect emit whatever the density and the particle limit of [`Stage::budget`] say.
    ///
    /// Its particles still count, so the others find less room. Returns false when the effect has
    /// already finished.
    pub fn set_essential(&mut self, id: u32, essential: bool) -> bool {
        self.effect(id).is_some_and(|e| {
            e.essential = essential;
            true
        })
    }

    /// Suspends emission. Living particles finish, the clock of the effect stands still and its
    /// slot stays until [`Stage::resume`], [`Stage::stop`] or [`Stage::kill`].
    ///
    /// Returns false when the effect has already finished.
    pub fn pause(&mut self, id: u32) -> bool {
        self.effect(id).is_some_and(|e| {
            e.paused = true;
            true
        })
    }

    /// Continues emission after [`Stage::pause`]. Nothing is owed for the time or the distance
    /// in between. Returns false when the effect has already finished.
    pub fn resume(&mut self, id: u32) -> bool {
        self.effect(id).is_some_and(|e| {
            e.paused = false;
            true
        })
    }
}
