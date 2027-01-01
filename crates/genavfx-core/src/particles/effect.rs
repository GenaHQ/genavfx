//! One playing effect and the birth of its particles.
use super::Placement;
use super::document::{Align, Document, Emitter, Facing, Space, Volume};
use super::math::{
    Noise, Quat, Vec3, add, between, cross, multiply, normalize, rotate, scale, turn,
};
use crate::simulation::linear;
use std::f32::consts::TAU;
use std::rc::Rc;

/// Living particle. Position and velocity are in the space chosen by its emitter.
pub(super) struct Particle {
    pub(super) slot: u32,
    pub(super) emitter: u32,
    pub(super) position: Vec3,
    pub(super) velocity: Vec3,
    pub(super) rotation: Quat,
    pub(super) axis: Vec3,
    pub(super) roll: f32,
    pub(super) spin: f32,
    pub(super) size: f32,
    pub(super) age: f32,
    pub(super) lifetime: f32,
    pub(super) color: Vec3,
    pub(super) phase: Vec3,
    /// Lies on the ground and no longer moves.
    pub(super) resting: bool,
}

/// Emission state of one emitter.
#[derive(Clone, Copy, Default)]
pub(super) struct Progress {
    pub(super) started: bool,
    /// Fraction of a particle owed by `rate` and `perMeter`.
    pub(super) carry: f32,
    pub(super) cycle: u32,
}

pub(super) struct Effect {
    pub(super) id: u32,
    pub(super) document: Rc<Document>,
    pub(super) end_colors: Vec<Option<Vec3>>,
    /// Linear tints over life of every emitter. Mostly empty, which allocates nothing.
    pub(super) tints: Vec<Vec<(f32, Vec3)>>,
    pub(super) position: Vec3,
    pub(super) rotation: Quat,
    pub(super) previous: Vec3,
    pub(super) velocity: Vec3,
    /// World velocity given by the host, which new particles inherit instead of `velocity`.
    pub(super) supplied: Option<Vec3>,
    scale: f32,
    pub(super) strength: f32,
    /// Share of the authored particles that this effect emits, next to the one of the stage.
    pub(super) density: f32,
    /// Emits whatever the density and the limit of the stage say.
    pub(super) essential: bool,
    seed: u32,
    /// Palette override. Empty keeps the authored colors.
    pub(super) colors: Vec<Vec3>,
    pub(super) time: f32,
    pub(super) progress: Vec<Progress>,
    emitted: u32,
    pub(super) alive: u32,
    pub(super) stopped: bool,
    /// Emission is suspended, and the slot stays until the effect resumes, stops or is killed.
    pub(super) paused: bool,
}

impl Effect {
    pub(super) fn new(id: u32, document: Rc<Document>, at: Placement) -> Self {
        let end = |e: &Emitter| {
            let color = e.end_color.as_deref()?;
            Some(scale(linear(color), e.intensity))
        };
        let tints = |e: &Emitter| {
            let keys = e.color_curve.iter();
            keys.map(|(age, color)| (*age, linear(color))).collect()
        };
        Self {
            id,
            end_colors: document.emitters.iter().map(end).collect(),
            tints: document.emitters.iter().map(tints).collect(),
            progress: vec![Progress::default(); document.emitters.len()],
            document,
            position: at.position,
            previous: at.position,
            rotation: at.rotation,
            velocity: [0.0; 3],
            supplied: None,
            scale: at.scale,
            strength: at.strength,
            density: 1.0,
            essential: false,
            seed: at.seed,
            colors: Vec::new(),
            time: 0.0,
            emitted: 0,
            alive: 0,
            stopped: false,
            paused: false,
        }
    }

    /// Whether the slot stays although nothing is left to emit or draw.
    pub(super) fn held(&self) -> bool {
        self.paused && !self.stopped
    }

    /// Whether no emitter will produce another particle.
    pub(super) fn exhausted(&self) -> bool {
        let done = |e: &Emitter| !e.looping && self.time >= e.delay + e.duration;
        self.stopped || self.document.emitters.iter().all(done)
    }

    pub(super) fn birth(&mut self, slot: usize, index: usize, e: &Emitter, dt: f32) -> Particle {
        let noise = Noise::of(self.seed, self.emitted);
        self.emitted = self.emitted.wrapping_add(1);
        let up = [0.0, 1.0, 0.0];

        let (start, direction) = volume(&e.volume, noise);
        let mut position = scale(start, self.scale);
        let radial = normalize([position[0], 0.0, position[2]]);
        let mut velocity = scale(direction, noise.range(3, e.speed));
        let normal = match e.align {
            Align::Emitter => up,
            Align::Volume => direction,
        };
        velocity = add(velocity, scale(normal, noise.range(4, e.lift)));
        velocity = add(velocity, scale(cross(up, radial), noise.range(5, e.swirl)));
        let reach = self.scale * self.strength.sqrt();
        velocity = scale(velocity, reach);
        position = add(position, scale(e.offset, reach));

        let mut spin = noise.range(6, e.spin);
        let (mut rotation, axis) = if e.facing == Facing::Tumble {
            if noise.unit(7) < 0.5 {
                spin = -spin;
            }
            let start = turn(noise.direction(8), TAU * noise.unit(10));
            (start, noise.direction(11))
        } else {
            (between(up, normal), up)
        };

        if e.space == Space::World {
            // Spread births between the last two emitter positions of a fast mover.
            let back = scale(self.velocity, -dt * noise.unit(13));
            position = add(add(self.position, back), rotate(self.rotation, position));
            let carried = self.supplied.unwrap_or(self.velocity);
            velocity = add(
                rotate(self.rotation, velocity),
                scale(carried, e.inherit_velocity),
            );
            rotation = multiply(self.rotation, rotation);
        }

        let pick = |count: usize| ((noise.unit(14) * count as f32) as usize).min(count - 1);
        let color = if self.colors.is_empty() {
            linear(&e.colors[pick(e.colors.len())])
        } else {
            self.colors[pick(self.colors.len())]
        };
        Particle {
            slot: slot as u32,
            emitter: index as u32,
            position,
            velocity,
            rotation,
            axis,
            roll: noise.range(18, e.angle),
            spin,
            size: noise.range(19, e.size) * self.scale,
            age: 0.0,
            lifetime: noise.range(20, e.lifetime),
            color: scale(color, e.intensity),
            phase: [15, 16, 17].map(|channel| TAU * noise.unit(channel)),
            resting: false,
        }
    }
}

/// Start point and unit direction in the emitter frame. Uses noise channels 0–2.
fn volume(volume: &Volume, noise: Noise) -> (Vec3, Vec3) {
    let ball = |radius: f32, inner: f32, direction: Vec3| {
        let hollow = inner.powi(3);
        let r = radius * (hollow + (1.0 - hollow) * noise.unit(2)).cbrt();
        (scale(direction, r), direction)
    };
    let (s, c) = (TAU * noise.unit(0)).sin_cos();
    match *volume {
        Volume::Point {} => ([0.0; 3], noise.direction(0)),
        Volume::Sphere { radius, inner } => ball(radius, inner, noise.direction(0)),
        Volume::Hemisphere { radius, inner } => {
            let [x, y, z] = noise.direction(0);
            ball(radius, inner, [x, y.abs(), z])
        }
        Volume::Disc { radius, inner } => {
            let hollow = inner * inner;
            let r = radius * (hollow + (1.0 - hollow) * noise.unit(1)).sqrt();
            ([r * c, 0.0, r * s], [c, 0.0, s])
        }
        Volume::Cone { radius, angle } => {
            let (ts, tc) = (angle * noise.unit(1).sqrt()).sin_cos();
            let r = radius * noise.unit(2).sqrt();
            ([r * c, 0.0, r * s], [ts * c, tc, ts * s])
        }
        Volume::Box { size } => {
            let at = |i: usize| (noise.unit(i as u32) - 0.5) * size[i];
            ([at(0), at(1), at(2)], [0.0, 1.0, 0.0])
        }
    }
}
