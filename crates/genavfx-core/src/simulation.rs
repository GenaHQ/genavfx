//! Stateless sampling of one effect into render packets.
//!
//! `geometry` emits the strips and `particles` the billboards. Both follow the curves in
//! `paths` and write through `frame`. `details` and `library` hold the geometry and curves of
//! the shapes beyond the ten base ones.

use super::Effect;

mod details;
mod frame;
mod geometry;
mod library;
mod particles;
mod paths;

use frame::Frame;
use geometry::geometry;
use particles::particles;

type Point = [f32; 3];

pub(crate) fn linear(hex: &str) -> Point {
    let packed = u32::from_str_radix(&hex[1..], 16).expect("validated effect color");
    [16, 8, 0].map(|shift| {
        let v = ((packed >> shift) & 255u32) as f32 / 255.0;
        if v <= 0.04045 {
            v / 12.92
        } else {
            ((v + 0.055) / 1.055).powf(2.4)
        }
    })
}

/// Appends one frame of `e` to `out` at full detail.
///
/// Equivalent to [`render_detail`] with `count` set to `e.emission` and `tier` set to 3.
///
/// # Errors
///
/// See [`render_detail`].
pub fn render(
    e: &Effect,
    position: Point,
    seed: u32,
    time: f32,
    out: &mut Vec<f32>,
) -> Result<(), String> {
    render_detail(e, position, seed, time, e.emission, 3, out)
}

/// Appends one frame of `e` to `out` with a particle budget and a geometry tier.
///
/// `position` offsets the effect in world meters. `time` is in seconds and is not wrapped or
/// clamped, so pass it through [`Effect::sample_time`] first. The packet layout is described in
/// the crate documentation. Existing contents of `out` are kept.
///
/// `count` is the number of particles, from 0 to `e.emission`. Lowering it keeps the first
/// particles unchanged for a given seed. A count of zero still emits the strip geometry.
///
/// `tier` controls strip subdivision only: 0 uses a quarter of the segments, 1 half, 2 and 3 all.
///
/// # Errors
///
/// Returns a message and leaves `out` unchanged when `tier` exceeds 3, `count` exceeds
/// `e.emission`, `time` or `position` is not finite, or the color, emission, duration or
/// intensity of `e` is outside its documented range.
pub fn render_detail(
    e: &Effect,
    position: Point,
    seed: u32,
    time: f32,
    count: u32,
    tier: u32,
    out: &mut Vec<f32>,
) -> Result<(), String> {
    if tier > 3
        || count > e.emission
        || !super::valid_color(&e.color)
        || !(1..=2000).contains(&e.emission)
        || !(0.1..=60.).contains(&e.duration)
        || !(0.0..=3.).contains(&e.intensity)
        || !time.is_finite()
        || !position.iter().all(|x| x.is_finite())
    {
        return Err("Invalid rendering parameters".into());
    }
    let rgb = linear(&e.color).map(|v| v * e.intensity);
    let mut frame = Frame {
        out,
        origin: position,
        subdivision_divisor: [4, 2, 1, 1][tier as usize],
        rgb,
        peak: rgb[0].max(rgb[1]).max(rgb[2]),
    };
    let t = time / e.duration;
    geometry(&mut frame, e.shape, t);
    frame.out.reserve(count as usize * 10);
    particles(&mut frame, e.shape, t, seed, count);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Shape;
    fn sample(shape: Shape, seed: u32, count: u32) -> Vec<f32> {
        let mut out = Vec::new();
        let mut frame = Frame {
            out: &mut out,
            origin: [0.0; 3],
            rgb: linear("#ff6000"),
            peak: 1.0,
            subdivision_divisor: 1,
        };
        geometry(&mut frame, shape, 0.42);
        particles(&mut frame, shape, 0.42, seed, count);
        out
    }

    #[test]
    fn paired_strips_are_bounded_and_complete() {
        use Shape::*;
        for shape in [
            Arc, Needle, Ascension, Burst, Vortex, Halo, Rift, Fountain, Cyclone, Seal,
        ] {
            let data = sample(shape, 0, 0);
            assert_eq!(data.len() % 20, 0);
            let mut last = 1.0;
            for pair in data.as_chunks::<20>().0 {
                assert!(pair.iter().all(|v| v.is_finite()));
                assert_eq!(pair[9], pair[19]);
                assert_eq!(pair[8], pair[18]);
                if last == 1.0 {
                    assert_eq!(pair[9], 0.0);
                } else {
                    assert!(pair[9] > last);
                }
                last = pair[9];
            }
            assert_eq!(last, 1.0);
        }
    }

    #[test]
    fn seed_replays_across_emission_budgets() {
        let small = sample(Shape::Arc, u32::MAX, 16);
        let large = sample(Shape::Arc, u32::MAX, 128);
        assert!(large.starts_with(&small));
        assert_ne!(small, sample(Shape::Arc, 0, 16));
    }
}
