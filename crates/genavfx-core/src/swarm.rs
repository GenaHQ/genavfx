//! Small flocks for ambience: butterflies, fish, fireflies, sparks that follow a goal.
//!
//! Every member steers by its neighbours, by the nearest goal and by smooth noise. The swarm is a
//! picture only. A game that needs members it can hit simulates those itself.

type Vec3 = [f32; 3];

/// Largest number of members. Neighbours are compared pairwise.
pub const MAX_MEMBERS: usize = 512;
/// Largest number of goals.
pub const MAX_GOALS: usize = 16;
/// Floats per member in the stream: position, phase, velocity and size factor.
pub const STRIDE: usize = 8;

/// How the members move. Weights are accelerations in m/s² at full effect.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Style {
    /// Cruising speed in m/s.
    pub speed: f32,
    /// Largest acceleration in m/s².
    pub agility: f32,
    /// Distance at which members notice each other.
    pub sight: f32,
    /// Push away from close neighbours.
    pub separation: f32,
    /// Pull toward the direction of the neighbours.
    pub alignment: f32,
    /// Pull toward the middle of the neighbours.
    pub cohesion: f32,
    /// Pull toward the nearest goal once a member is farther away than `reach`.
    pub attraction: f32,
    /// Distance around a goal in which members move freely.
    pub reach: f32,
    /// Push around the goal about the +Y axis. Negative values turn the other way.
    pub orbit: f32,
    /// Smooth random steering.
    pub wander: f32,
    /// Constant push, such as a common direction or wind.
    pub drift: Vec3,
}

impl Default for Style {
    fn default() -> Self {
        Self {
            speed: 1.0,
            agility: 4.0,
            sight: 0.8,
            separation: 3.0,
            alignment: 0.6,
            cohesion: 0.5,
            attraction: 2.0,
            reach: 1.0,
            orbit: 0.0,
            wander: 2.0,
            drift: [0.0; 3],
        }
    }
}

impl Style {
    fn check(&self) -> Result<(), String> {
        let weights = [
            self.agility,
            self.separation,
            self.alignment,
            self.cohesion,
            self.attraction,
            self.reach,
            self.wander,
        ];
        let valid = (0.001..=100.0).contains(&self.speed)
            && (0.001..=100.0).contains(&self.sight)
            && weights.iter().all(|w| (0.0..=1000.0).contains(w))
            && self.orbit.abs() <= 1000.0
            && self.drift.iter().all(|d| d.abs() <= 1000.0);
        if valid {
            Ok(())
        } else {
            Err("Swarm style outside its range".into())
        }
    }
}

struct Member {
    position: Vec3,
    velocity: Vec3,
    phase: f32,
    size: f32,
}

/// One flock with its goals.
pub struct Swarm {
    style: Style,
    members: Vec<Member>,
    goals: Vec<Vec3>,
    push: Vec<Vec3>,
    stream: Vec<f32>,
    time: f32,
}

fn sub(a: Vec3, b: Vec3) -> Vec3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn add(a: &mut Vec3, b: Vec3, scale: f32) {
    for axis in 0..3 {
        a[axis] += b[axis] * scale;
    }
}
fn length(a: Vec3) -> f32 {
    (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).sqrt()
}
fn limited(a: Vec3, most: f32) -> Vec3 {
    let l = length(a);
    if l > most { a.map(|v| v * most / l) } else { a }
}
/// Mulberry32, 0–1.
fn random(state: &mut u32) -> f32 {
    *state = state.wrapping_add(0x6d2b_79f5);
    let mut t = *state;
    t = (t ^ (t >> 15)).wrapping_mul(t | 1);
    t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
    (t ^ (t >> 14)) as f32 / 4_294_967_296.0
}

impl Swarm {
    /// Creates `count` members spread around `center` inside `radius`.
    pub fn new(count: usize, center: Vec3, radius: f32, seed: u32) -> Result<Self, String> {
        if count == 0 || count > MAX_MEMBERS {
            return Err(format!("A swarm has 1–{MAX_MEMBERS} members"));
        }
        if !center.iter().all(|v| v.is_finite()) || !(0.0..=1000.0).contains(&radius) {
            return Err("Swarm place outside its range".into());
        }
        let mut state = seed;
        let mut signed = || random(&mut state) * 2.0 - 1.0;
        let members = (0..count)
            .map(|_| Member {
                position: center.map(|c| c + signed() * radius),
                velocity: [signed() * 0.3, signed() * 0.1, signed() * 0.3],
                phase: (signed() + 1.0) * std::f32::consts::PI,
                size: 1.0 + signed() * 0.18,
            })
            .collect();
        let mut swarm = Self {
            style: Style::default(),
            members,
            goals: vec![center],
            push: vec![[0.0; 3]; count],
            stream: vec![0.0; count * STRIDE],
            time: 0.0,
        };
        swarm.write();
        Ok(swarm)
    }
    /// Changes how the members move.
    pub fn set_style(&mut self, style: Style) -> Result<(), String> {
        style.check()?;
        self.style = style;
        Ok(())
    }
    /// Sets the places the members stay near. Each member follows the nearest one.
    pub fn set_goals(&mut self, goals: &[Vec3]) -> Result<(), String> {
        if goals.len() > MAX_GOALS || goals.iter().flatten().any(|v| !v.is_finite()) {
            return Err(format!("A swarm has up to {MAX_GOALS} finite goals"));
        }
        self.goals = goals.to_vec();
        Ok(())
    }
    /// Throws members away from a point, for example when something lands among them.
    pub fn scatter(&mut self, from: Vec3, reach: f32, speed: f32) {
        for member in &mut self.members {
            let away = sub(member.position, from);
            let distance = length(away);
            if distance < reach && distance > 1e-5 {
                let share = (1.0 - distance / reach) * speed / distance;
                add(&mut member.velocity, away, share);
            }
        }
    }
    /// Advances by elapsed seconds, at most one, in steps of at most 1/30 s.
    pub fn update(&mut self, seconds: f32) {
        if !seconds.is_finite() || seconds <= 0.0 {
            return;
        }
        let total = seconds.min(1.0);
        let steps = (total * 30.0).ceil().max(1.0);
        for _ in 0..steps as usize {
            self.step(total / steps);
        }
        self.write();
    }
    /// The stream described at [`STRIDE`].
    pub fn stream(&self) -> &[f32] {
        &self.stream
    }

    fn step(&mut self, dt: f32) {
        self.time += dt;
        let style = self.style;
        for i in 0..self.members.len() {
            self.push[i] = limited(self.steer(i), style.agility);
        }
        for (member, push) in self.members.iter_mut().zip(&self.push) {
            add(&mut member.velocity, *push, dt);
            // Ease to the cruising speed instead of clamping, so that a scattered member glides back.
            let speed = length(member.velocity).max(1e-5);
            let wanted = speed + (style.speed * member.size - speed) * (1.0 - (-3.0 * dt).exp());
            member.velocity = member.velocity.map(|v| v * wanted / speed);
            add(&mut member.position, member.velocity, dt);
        }
    }
    fn steer(&self, i: usize) -> Vec3 {
        let (style, me) = (&self.style, &self.members[i]);
        let mut push = style.drift;
        let (mut middle, mut heading, mut seen) = ([0.0; 3], [0.0; 3], 0.0);
        for (j, other) in self.members.iter().enumerate() {
            if i == j {
                continue;
            }
            let away = sub(me.position, other.position);
            let distance = length(away);
            if distance >= style.sight {
                continue;
            }
            seen += 1.0;
            add(&mut middle, other.position, 1.0);
            add(&mut heading, other.velocity, 1.0);
            let close = 1.0 - distance / style.sight;
            add(
                &mut push,
                away,
                style.separation * close * close / distance.max(1e-4),
            );
        }
        if seen > 0.0 {
            let toward = sub(middle.map(|v| v / seen), me.position);
            add(&mut push, toward, style.cohesion / style.sight);
            let same = sub(heading.map(|v| v / seen), me.velocity);
            add(&mut push, same, style.alignment / style.speed);
        }
        let nearest = self
            .goals
            .iter()
            .min_by(|a, b| length(sub(**a, me.position)).total_cmp(&length(sub(**b, me.position))));
        if let Some(goal) = nearest {
            let toward = sub(*goal, me.position);
            let distance = length(toward).max(1e-4);
            let outside = ((distance - style.reach) / style.reach.max(0.1)).clamp(0.0, 1.0);
            add(&mut push, toward, style.attraction * outside / distance);
            let flat = (toward[0] * toward[0] + toward[2] * toward[2])
                .sqrt()
                .max(1e-4);
            add(
                &mut push,
                [toward[2] / flat, 0.0, -toward[0] / flat],
                style.orbit,
            );
        }
        // Sums of sines with unrelated periods are smooth and never repeat noticeably.
        let (t, p) = (self.time, me.phase);
        let wave = |a: f32, b: f32| (t * a + p * 7.3).sin() + (t * b + p * 13.7).sin();
        add(
            &mut push,
            [wave(0.9, 1.7), wave(1.3, 2.3) * 0.7, wave(1.1, 1.9)],
            style.wander * 0.5,
        );
        push
    }
    fn write(&mut self) {
        for (member, out) in self
            .members
            .iter()
            .zip(self.stream.as_chunks_mut::<STRIDE>().0)
        {
            out[..3].copy_from_slice(&member.position);
            out[3] = member.phase;
            out[4..7].copy_from_slice(&member.velocity);
            out[7] = member.size;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(swarm: &mut Swarm, seconds: f32, rate: f32) {
        for _ in 0..(seconds * rate) as usize {
            swarm.update(1.0 / rate);
        }
    }
    fn farthest(swarm: &Swarm, from: Vec3) -> f32 {
        swarm
            .members
            .iter()
            .map(|m| length(sub(m.position, from)))
            .fold(0.0, f32::max)
    }

    #[test]
    fn members_gather_at_a_far_goal_and_stay() {
        let mut swarm = Swarm::new(40, [0.0; 3], 1.0, 7).unwrap();
        swarm.set_goals(&[[8.0, 2.0, 0.0]]).unwrap();
        run(&mut swarm, 20.0, 60.0);
        assert!(farthest(&swarm, [8.0, 2.0, 0.0]) < 3.5);
        run(&mut swarm, 60.0, 60.0);
        assert!(farthest(&swarm, [8.0, 2.0, 0.0]) < 3.5);
        assert!(swarm.stream().iter().all(|v| v.is_finite()));
    }
    #[test]
    fn separation_keeps_members_apart() {
        let mut swarm = Swarm::new(12, [0.0; 3], 0.05, 3).unwrap();
        run(&mut swarm, 6.0, 60.0);
        let mut nearest = f32::MAX;
        for i in 0..12 {
            for j in 0..i {
                let gap = sub(swarm.members[i].position, swarm.members[j].position);
                nearest = nearest.min(length(gap));
            }
        }
        assert!(nearest > 0.08, "{nearest}");
    }
    #[test]
    fn scattering_moves_near_members_away_and_they_return() {
        let mut swarm = Swarm::new(20, [0.0; 3], 0.5, 5).unwrap();
        run(&mut swarm, 2.0, 60.0);
        let before = farthest(&swarm, [0.0; 3]);
        swarm.scatter([0.0; 3], 4.0, 12.0);
        run(&mut swarm, 0.5, 60.0);
        assert!(farthest(&swarm, [0.0; 3]) > before + 0.8);
        run(&mut swarm, 12.0, 60.0);
        assert!(farthest(&swarm, [0.0; 3]) < 2.8);
    }
    #[test]
    fn the_same_calls_give_the_same_flight() {
        let make = || {
            let mut swarm = Swarm::new(30, [1.0, 2.0, 3.0], 2.0, 99).unwrap();
            run(&mut swarm, 3.0, 60.0);
            swarm.stream().to_vec()
        };
        assert_eq!(make(), make());
    }
    #[test]
    fn bad_values_are_refused() {
        assert!(Swarm::new(0, [0.0; 3], 1.0, 1).is_err());
        assert!(Swarm::new(MAX_MEMBERS + 1, [0.0; 3], 1.0, 1).is_err());
        assert!(Swarm::new(1, [f32::NAN, 0.0, 0.0], 1.0, 1).is_err());
        let mut swarm = Swarm::new(1, [0.0; 3], 1.0, 1).unwrap();
        let style = Style {
            speed: 0.0,
            ..Style::default()
        };
        assert!(swarm.set_style(style).is_err());
        assert!(swarm.set_goals(&[[f32::INFINITY, 0.0, 0.0]]).is_err());
    }
}
