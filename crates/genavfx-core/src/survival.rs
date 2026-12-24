//! Fixed-step arena combat. Coordinates are metres on the ground plane.
mod attacks;
use serde::Serialize;
#[cfg(test)]
mod tests;

// Life, movement, base damage, seconds between attacks.
const HEROES: [(i32, f32, i32, f32); 6] = [
    (110, 5.4, 14, 0.79),
    (94, 6.2, 13, 0.72),
    (150, 4.6, 21, 1.06),
    (82, 6.4, 10, 0.62),
    (90, 5.6, 15, 0.84),
    (100, 5.1, 18, 0.97),
];
const DT: f32 = 1.0 / 60.0;

// Keep contacts in snapshots long enough to render even after a lethal hit removes the enemy.
#[derive(Serialize)]
struct Hit {
    x: f32,
    z: f32,
    time: f32,
    amount: i32,
    kind: &'static str,
}

#[derive(Serialize)]
struct Enemy {
    x: f32,
    z: f32,
    kind: usize,
    hp: i32,
    hurt: f32,
    slow: f32,
}

/// Complete state for one run. The UI only supplies input and reads snapshots.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Run {
    x: f32,
    z: f32,
    dx: f32,
    dz: f32,
    moving: bool,
    hp: i32,
    max_hp: i32,
    speed: f32,
    damage: i32,
    total_damage: u32,
    hits: Vec<Hit>,
    interval: f32,
    wave: u32,
    kills: u32,
    xp: u32,
    needed: u32,
    level: u32,
    time: f32,
    state: &'static str,
    dash: f32,
    dodge_cd: f32,
    hurt: f32,
    ultimate_cd: f32,
    attack: i32,
    phase: f32,
    normal: usize,
    ultimate: usize,
    origin: [f32; 2],
    target: [f32; 2],
    enemies: Vec<Enemy>,
    choices: [usize; 3],
    rank: u32,
    power: u32,
    #[serde(skip)]
    rest: f32,
    #[serde(skip)]
    cooldown: f32,
    #[serde(skip)]
    timer: f32,
    #[serde(skip)]
    remaining: u32,
    #[serde(skip)]
    dodge: [f32; 2],
    #[serde(skip)]
    queued: bool,
}

impl Run {
    /// Create a run from the hero, regular attack and zero-based ultimate indexes.
    pub fn new(hero: usize, normal: usize, ultimate: usize) -> Self {
        let (hp, speed, damage, interval) = HEROES[hero.min(5)];
        Self {
            x: 0.,
            z: 0.,
            dx: 1.,
            dz: 0.,
            moving: false,
            hp,
            max_hp: hp,
            speed,
            damage,
            total_damage: 0,
            hits: Vec::new(),
            interval,
            wave: 1,
            kills: 0,
            xp: 0,
            needed: 4,
            level: 1,
            time: 0.,
            state: "playing",
            dash: 0.,
            dodge_cd: 0.,
            hurt: 0.,
            ultimate_cd: 0.,
            attack: -1,
            phase: 0.,
            normal: normal.min(11),
            ultimate: 12 + ultimate.min(46),
            origin: [0.; 2],
            target: [0.; 2],
            enemies: Vec::with_capacity(48),
            choices: [0; 3],
            rank: 1,
            power: 1,
            rest: 0.,
            cooldown: 0.,
            timer: 0.,
            remaining: 7,
            dodge: [1., 0.],
            queued: false,
        }
    }
    /// Serialize a read-only frame for the renderer.
    pub fn frame(&self) -> String {
        serde_json::to_string(self).expect("finite arena state")
    }
    /// Apply one offered upgrade and consume one level, even after a multi-kill.
    pub fn choose(&mut self, slot: usize) {
        if self.state != "upgrade" || slot >= 3 {
            return;
        }
        match self.choices[slot] {
            0 => self.rank += 1,
            1 => self.power += 1,
            2 => {
                self.max_hp += 20;
                self.hp = (self.hp + 45).min(self.max_hp)
            }
            3 => self.speed += 0.55,
            4 => self.interval *= 0.88,
            _ => self.damage += 4,
        }
        self.state = "playing";
        self.progress();
    }
    fn progress(&mut self) {
        if self.remaining == 0 && self.enemies.is_empty() {
            if self.wave == 6 {
                self.state = "victory";
                return;
            }
            self.wave += 1;
            self.remaining = 4 + self.wave * 3;
            self.timer = 1.3;
        }
        if self.xp >= self.needed {
            self.xp -= self.needed;
            self.level += 1;
            self.needed += 2;
            self.choices = [
                if self.rank < 3 { 0 } else { 5 },
                if self.power < 3 { 1 } else { 4 },
                if self.level.is_multiple_of(2) { 2 } else { 3 },
            ];
            self.state = "upgrade";
        }
    }
    /// Advance at sixty simulation ticks per second with edge-triggered abilities.
    pub fn advance(&mut self, seconds: f32, x: f32, z: f32, dash: bool, cast: bool) {
        if self.state != "playing" || ![seconds, x, z].iter().all(|v| v.is_finite()) {
            return;
        }
        let norm = x.hypot(z).max(1.);
        let (x, z) = (x / norm, z / norm);
        self.moving = x.hypot(z) > 0.01;
        if dash && self.dodge_cd <= 0. {
            self.dodge = if self.moving {
                [x, z]
            } else {
                [self.dx, self.dz]
            };
            self.dash = 1.;
            self.dodge_cd = 1.6;
        }
        if cast && self.ultimate_cd <= 0. {
            self.queued = true
        }
        self.rest += seconds.clamp(0., 0.25);
        while self.rest >= DT && self.state == "playing" {
            self.rest -= DT;
            self.tick(x, z);
        }
    }
    fn spawn(&mut self) {
        let n = self.kills + self.enemies.len() as u32;
        let angle = n as f32 * 2.399963 + self.wave as f32 * 0.68;
        let kind = if self.wave >= 3 && n % 5 == 2 {
            2
        } else if self.wave >= 2 && n % 3 == 1 {
            1
        } else {
            0
        };
        self.enemies.push(Enemy {
            x: 12.6 * angle.cos(),
            z: 12.6 * angle.sin(),
            kind,
            hp: [15, 10, 39][kind] + self.wave as i32 * 3 + self.wave.saturating_sub(3) as i32 * 3,
            hurt: 0.,
            slow: 0.,
        });
        self.remaining -= 1;
        self.timer = 0.85 - 0.095 * self.wave as f32;
    }
    fn tick(&mut self, x: f32, z: f32) {
        self.time += DT;
        self.hits.retain(|hit| self.time - hit.time < 0.85);
        for timer in [
            &mut self.dodge_cd,
            &mut self.cooldown,
            &mut self.ultimate_cd,
            &mut self.timer,
        ] {
            *timer = (*timer - DT).max(0.);
        }
        self.hurt = (self.hurt - DT / 0.62).max(0.);
        self.dash = (self.dash - DT / 0.21).max(0.);
        let (vx, vz) = if self.dash > 0. {
            (self.dodge[0] * 16., self.dodge[1] * 16.)
        } else {
            (x * self.speed, z * self.speed)
        };
        self.x += DT * vx;
        self.z += DT * vz;
        let scale = (self.x.hypot(self.z) / 13.).max(1.);
        self.x /= scale;
        self.z /= scale;
        if self.moving && self.attack < 0 {
            self.dx = x;
            self.dz = z
        }
        if self.remaining > 0 && self.timer <= 0. {
            self.spawn()
        }
        self.combat();
        self.pursuit();
        if self.hp <= 0 {
            self.hp = 0;
            self.state = "defeat"
        } else {
            self.progress()
        }
    }
    fn pursuit(&mut self) {
        for i in 0..self.enemies.len() {
            let (past, tail) = self.enemies.split_at_mut(i);
            let e = &mut tail[0];
            e.hurt = (e.hurt - DT * 4.).max(0.);
            e.slow = (e.slow - DT).max(0.);
            let (dx, dz) = (self.x - e.x, self.z - e.z);
            let d = dx.hypot(dz).max(0.001);
            let speed = [1.52, 2.82, 1.17][e.kind] + self.wave as f32 * 0.17;
            let step = DT * speed * if e.slow > 0. { 0.22 } else { 1. };
            if d > 0.68 {
                e.x += dx / d * step;
                e.z += dz / d * step;
            }
            for other in past {
                let (a, b) = (e.x - other.x, e.z - other.z);
                let sep = a.hypot(b).max(0.001);
                if sep < 0.88 {
                    let shift = (0.88 - sep) * 0.5 / sep;
                    e.x += a * shift;
                    e.z += b * shift;
                    other.x -= a * shift;
                    other.z -= b * shift;
                }
            }
            if d < 1.16 && self.dash <= 0. && self.hurt <= 0. {
                let amount = [9, 7, 16][e.kind];
                self.hp -= amount;
                self.hits.push(Hit {
                    x: self.x,
                    z: self.z,
                    time: self.time,
                    amount,
                    kind: "received",
                });
                self.hurt = 1.;
                e.x -= dx / d;
                e.z -= dz / d;
            }
        }
    }
}
