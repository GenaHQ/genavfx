//! Trails: a fading history of points pushed by the host.
use super::math::{Vec3, add, length, normalize, scale, sub};

/// Look and limits of a trail, see [`Stage::trail`](super::Stage::trail).
#[derive(Debug, Clone, Copy)]
pub struct TrailStyle {
    /// Width at the newest point, in meters. It narrows to zero toward the oldest.
    pub width: f32,
    /// Seconds a point stays visible.
    pub lifetime: f32,
    /// Smallest distance between stored points, in meters.
    pub spacing: f32,
    /// Largest number of stored points, 2–256.
    pub points: usize,
    /// Linear RGB at the newest point.
    pub head: Vec3,
    /// Linear RGB at the oldest point.
    pub tail: Vec3,
    /// Opacity at the newest point, 0–1.
    pub opacity: f32,
    /// 0 covers what is behind it, 1 only adds light.
    pub additive: f32,
}

impl TrailStyle {
    pub(super) fn valid(&self) -> bool {
        (0.0..=100.0).contains(&self.width)
            && (0.01..=60.0).contains(&self.lifetime)
            && (0.0..=100.0).contains(&self.spacing)
            && (2..=256).contains(&self.points)
            && (0.0..=1.0).contains(&self.opacity)
            && (0.0..=1.0).contains(&self.additive)
            && self.head.iter().chain(&self.tail).all(|v| v.is_finite())
    }
}

struct Point {
    position: Vec3,
    age: f32,
}

/// World-space point history. The newest stored point follows the last pushed position.
pub(super) struct Trail {
    pub(super) id: u32,
    pub(super) style: TrailStyle,
    segments: Vec<Vec<Point>>,
    pub(super) released: bool,
}

impl Trail {
    pub(super) fn new(id: u32, style: TrailStyle) -> Self {
        Self {
            id,
            style,
            segments: vec![Vec::new()],
            released: false,
        }
    }
    pub(super) fn push(&mut self, position: Vec3) {
        let TrailStyle {
            spacing, points, ..
        } = self.style;
        let current = self.segments.last_mut().expect("a trail has a segment");
        let fresh = Point { position, age: 0.0 };
        match current.len() {
            0 => current.push(fresh),
            n => {
                // The last point is provisional until it is far enough from the one before it.
                let settled = n == 1
                    || length(sub(current[n - 1].position, current[n - 2].position)) >= spacing;
                if !settled {
                    current[n - 1] = fresh;
                } else if length(sub(position, current[n - 1].position)) > 1e-5 {
                    current.push(fresh);
                }
            }
        }
        if current.len() > points {
            current.remove(0);
        }
    }
    /// Starts a new segment so the next point is not joined to the previous ones.
    pub(super) fn cut(&mut self) {
        if self.segments.last().is_some_and(|s| !s.is_empty()) {
            self.segments.push(Vec::new());
        }
    }
    pub(super) fn update(&mut self, seconds: f32) {
        let lifetime = self.style.lifetime;
        for segment in &mut self.segments {
            for point in segment.iter_mut() {
                point.age += seconds;
            }
            segment.retain(|p| p.age < lifetime);
        }
        let last = self.segments.len() - 1;
        let mut index = 0;
        self.segments.retain(|s| {
            index += 1;
            index > last || !s.is_empty()
        });
    }
    pub(super) fn finished(&self) -> bool {
        self.released && self.segments.iter().all(|s| s.len() < 2)
    }
    /// Appends 13 floats per vertex, two vertices per point, and the vertex count per strip.
    pub(super) fn write(&self, out: &mut Vec<f32>, strips: &mut Vec<u32>) {
        for segment in self.segments.iter().filter(|s| s.len() > 1) {
            strips.push(segment.len() as u32 * 2);
            let last = segment.len() - 1;
            for (i, point) in segment.iter().enumerate() {
                let before = segment[i.saturating_sub(1)].position;
                let after = segment[(i + 1).min(last)].position;
                let tangent = normalize(sub(after, before));
                let life = 1.0 - point.age / self.style.lifetime;
                let along = i as f32 / last as f32;
                let k = life * along;
                let color = add(scale(self.style.head, k), scale(self.style.tail, 1.0 - k));
                for side in [-1.0, 1.0] {
                    out.extend_from_slice(&point.position);
                    out.push(side);
                    out.extend_from_slice(&tangent);
                    out.push(self.style.width * k.sqrt());
                    out.extend_from_slice(&color);
                    out.push(self.style.opacity * k);
                    out.push(self.style.additive);
                }
            }
        }
    }
}
