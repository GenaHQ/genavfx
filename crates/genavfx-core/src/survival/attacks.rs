use super::{DT, Hit, Run};

impl Run {
    pub(super) fn combat(&mut self) {
        if self.attack < 0 && (self.cooldown <= 0. || self.queued) {
            let skill = if self.queued {
                self.ultimate
            } else {
                self.normal
            };
            let range = if skill >= 12 {
                28.
            } else {
                [3.3, 4.2, 3.6, 10., 8., 9., 3.4, 3.8, 4.6, 3.5, 9., 10.][skill]
            };
            let dist = |x: f32, z: f32| (self.x - x).hypot(self.z - z);
            if let Some(e) = self
                .enemies
                .iter()
                .min_by(|a, b| dist(a.x, a.z).total_cmp(&dist(b.x, b.z)))
                && dist(e.x, e.z) <= range
            {
                self.attack = skill as i32;
                self.phase = 0.;
                self.origin = [self.x, self.z];
                let d = dist(e.x, e.z).max(0.001);
                self.dx = (e.x - self.x) / d;
                self.dz = (e.z - self.z) / d;
                let lead = (d - 0.85).clamp(0., if skill >= 12 { 1.9 } else { 0.7 });
                self.target = [e.x - self.dx * lead, e.z - self.dz * lead];
                self.cooldown = self.interval;
                if self.queued {
                    self.queued = false;
                    self.ultimate_cd = if self.power == 3 { 6. } else { 9. };
                }
            }
        }
        if self.attack < 0 {
            return;
        }
        let skill = self.attack as usize;
        let before = self.phase;
        // Sweeping hits travel with the fighter until contact; projectiles keep their aim.
        if matches!(skill, 0 | 6 | 7 | 9) && before < 0.68 {
            self.target[0] += self.x - self.origin[0];
            self.target[1] += self.z - self.origin[1];
            self.origin = [self.x, self.z];
        }
        self.phase += DT
            / if skill >= 12 {
                1.65
            } else {
                (self.interval * 0.81).min(0.65)
            };
        if before < 0.68 && self.phase >= 0.68 {
            self.strike(skill)
        }
        if self.phase >= 1. {
            self.attack = -1;
            self.phase = 0.;
        }
    }

    fn strike(&mut self, id: usize) {
        let ult = id >= 12;
        let tier = if ult { self.power } else { self.rank };
        let growth = if tier == 3 { 1.55 } else { 1. };
        let damage = (self.damage as f32
            * (1. + (tier - 1) as f32 * 0.36)
            * if ult { 4.6 } else { 1. }) as i32;
        let [tx, tz] = self.target;
        for e in &mut self.enemies {
            let (x, z) = (e.x - self.origin[0], e.z - self.origin[1]);
            let d = x.hypot(z);
            let along = x * self.dx + z * self.dz;
            let side = (x * self.dz - z * self.dx).abs();
            let near = (tx - e.x).hypot(tz - e.z);
            let hit = match id {
                0 | 6 | 9 => d < 3.9 * growth && (along >= -0.4 || tier == 3),
                1 | 11 => {
                    along >= -0.4 && along < if id == 1 { 5. } else { 11. } && side < 1.25 * growth
                        || near < 1.5
                }
                2 | 5 | 8 => near < if id == 5 { 3.1 } else { 2.55 } * growth,
                3 => near < 1.65 * growth,
                4 => near < 3.35 * growth,
                7 => d < 4.15 * growth,
                10 => near < 2.6 * growth || (along > 0. && along < 9. && side < 1.1),
                14
                | 18
                | 19
                | 21
                | 22
                | 25
                | 26
                | 30
                | 31
                | 33
                | 37
                | 41
                | 43
                | 44
                | 46
                | 47
                | 54..=57 => {
                    near < 3.25 * growth || (along >= 0. && side < 2. * growth && along < 16.)
                }
                _ => {
                    let radius = match id {
                        12 | 28 | 42 | 49 => 4.8,
                        13 | 29 | 32 | 35 | 40 | 53 | 58 => 5.4,
                        16 | 34 | 45 | 51 => 4.6,
                        17 => 4.2,
                        20 | 23 | 27 | 36 | 38 | 48 | 50 => 5.,
                        24 | 39 | 52 => 5.2,
                        _ => 4.,
                    };
                    near < radius * growth
                }
            };
            if !hit {
                continue;
            }
            // Show the strike's power, but count only HP removed toward the run total.
            self.total_damage += damage.min(e.hp) as u32;
            self.hits.push(Hit {
                x: e.x,
                z: e.z,
                time: self.time,
                amount: damage,
                kind: if ult { "ultimate" } else { "normal" },
            });
            e.hp -= damage;
            e.hurt = 1.;
            if matches!(id, 3 | 15 | 17 | 21 | 35 | 36 | 39 | 53 | 56) {
                e.slow = 2.
            }
            let push = if matches!(id, 13 | 23 | 35) {
                -1.1
            } else if ult {
                1.5
            } else {
                0.47
            };
            e.x += x / d.max(0.01) * push;
            e.z += z / d.max(0.01) * push;
        }
        let before = self.enemies.len();
        self.enemies.retain(|e| e.hp > 0);
        let count = (before - self.enemies.len()) as u32;
        self.kills += count;
        self.xp += count;
    }
}
