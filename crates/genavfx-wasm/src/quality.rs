use super::{World, wasm_bindgen};

pub(super) struct Policy {
    pub tier: u32,
    pub particles: u32,
    pub instances: usize,
}

impl Default for Policy {
    fn default() -> Self {
        Self {
            tier: 3,
            particles: 512000,
            instances: 256,
        }
    }
}

pub(super) struct View {
    planes: [[f32; 4]; 6],
    camera: [f32; 3],
    w: [f32; 4],
    scale: f32,
}

fn dot(row: [f32; 4], p: [f32; 3]) -> f32 {
    row[0] * p[0] + row[1] * p[1] + row[2] * p[2] + row[3]
}
fn length(v: [f32; 4]) -> f32 {
    (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt()
}

impl View {
    pub fn tier(&self, p: [f32; 3]) -> Option<u32> {
        if self.planes.iter().any(|&plane| dot(plane, p) < 0.) {
            return None;
        }
        let distance2: f32 = self
            .camera
            .iter()
            .zip(p)
            .map(|(a, b)| (a - b).powi(2))
            .sum();
        // Approximate projected diameter of the five-meter central motif.
        let pixels = self.scale / dot(self.w, p).abs().max(1e-6);
        Some(if distance2 > 80. * 80. || pixels < 32. {
            0
        } else if distance2 > 40. * 40. || pixels < 80. {
            1
        } else if distance2 > 20. * 20. || pixels < 160. {
            2
        } else {
            3
        })
    }
}

#[wasm_bindgen]
impl World {
    pub fn view(
        &mut self,
        matrix: &[f32],
        x: f32,
        y: f32,
        z: f32,
        height: f32,
    ) -> Result<(), String> {
        if matrix.is_empty() {
            self.view = None;
            return Ok(());
        }
        if matrix.len() != 16
            || height <= 0.
            || !matrix
                .iter()
                .chain(&[x, y, z, height])
                .all(|v| v.is_finite())
        {
            return Err(
                "Expected finite view projection, camera and positive viewport height".into(),
            );
        }
        let row = |i: usize| std::array::from_fn::<_, 4, _>(|j| matrix[4 * j + i]);
        let w = row(3);
        // WebGL clip planes w +/- x,y,z expanded by a shared sphere:
        // path < 3.4 m, scatter <= sqrt(3)*1.395, lift <= .8, billboard radius < .46.
        let planes = std::array::from_fn(|i| {
            let axis = row(i / 2);
            let sign = if i % 2 == 0 { 1. } else { -1. };
            let mut plane = std::array::from_fn(|j| w[j] + sign * axis[j]);
            plane[3] += 7. * length(plane);
            plane
        });
        self.view = Some(View {
            planes,
            camera: [x, y, z],
            w,
            scale: 2.5 * height * length(row(1)),
        });
        Ok(())
    }
    pub fn policy(&mut self, tier: u32, max_particles: u32, max_active: u32) -> Result<(), String> {
        if tier > 3 || max_particles > 512000 || !(1..=256).contains(&max_active) {
            return Err("Invalid quality policy".into());
        }
        if self.live.iter().filter(|entry| entry.0 <= 3).count() > max_active as usize {
            return Err("Instance budget cannot hide critical effects".into());
        }
        self.policy = Policy {
            tier,
            particles: max_particles,
            instances: max_active as usize,
        };
        Ok(())
    }
    pub fn priority(&mut self, id: u32, value: u32) -> Result<(), String> {
        if !(1..=7).contains(&value) {
            return Err("Invalid priority".into());
        }
        let critical = self
            .live
            .iter()
            .filter(|entry| entry.0 <= 3 && entry.1 != id)
            .count();
        let entry = self
            .live
            .iter_mut()
            .find(|entry| entry.1 == id)
            .ok_or("Unknown instance")?;
        if value <= 3 && critical >= self.policy.instances {
            return Err("Critical effects exceed instance budget".into());
        }
        entry.0 = value;
        self.live.sort_unstable();
        Ok(())
    }
    pub fn active(&self) -> usize {
        self.active
    }
    pub fn culled(&self) -> usize {
        self.culled
    }
    pub fn skipped(&self) -> usize {
        self.skipped
    }
    pub fn reduced(&self) -> usize {
        self.reduced
    }
    pub fn pooled(&self) -> usize {
        self.free.len()
    }
    pub fn reused(&self) -> usize {
        self.reused
    }
}
