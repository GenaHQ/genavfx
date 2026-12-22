//! Element identifiers follow the combat palette, with zero reserved for no mark.
const FIRE: u8 = 1;
const ICE: u8 = 2;
const WATER: u8 = 3;
const LIGHTNING: u8 = 4;
const WIND: u8 = 5;
const EARTH: u8 = 6;
const DARK: u8 = 7;
const LIGHT: u8 = 8;
const HAMMER: u8 = 9;

/// Return a reaction identifier. A physical hammer only shatters existing ice.
fn reaction(mark: u8, incoming: u8) -> u8 {
    match (mark, incoming) {
        (FIRE, ICE) | (ICE, FIRE) => 1,
        (WATER, LIGHTNING) | (LIGHTNING, WATER) => 2,
        (WIND, FIRE) | (FIRE, WIND) => 3,
        (ICE, HAMMER) => 4,
        (DARK, LIGHT) | (LIGHT, DARK) => 5,
        (EARTH, FIRE) | (FIRE, EARTH) => 6,
        _ => 0,
    }
}

#[test]
fn elements_and_physical_strikes() {
    for (a, b, id) in [
        (FIRE, ICE, 1),
        (WATER, LIGHTNING, 2),
        (WIND, FIRE, 3),
        (DARK, LIGHT, 5),
        (EARTH, FIRE, 6),
    ] {
        assert_eq!(reaction(a, b), id);
        assert_eq!(reaction(b, a), id);
        assert_eq!(reaction(a, a), 0);
    }
    assert_eq!(reaction(ICE, HAMMER), 4);
    assert_eq!(reaction(HAMMER, ICE), 0);
    assert_eq!(reaction(0, ICE), 0);
}

const LIFETIME_MS: f64 = 4500.;
const RADIUS: f64 = 1.55;

/// Compile ordered [time_ms, x, z, element] contacts. The two outputs per contact
/// are the reaction id and the exclusive expiry time of its floor mark.
/// Ownership is deliberately absent. The newest compatible live area wins.
pub fn floor_contacts(data: &[f64]) -> Vec<f64> {
    let mut result = Vec::with_capacity(data.len() / 2);
    let mut active = std::collections::VecDeque::<usize>::new();
    for (i, contact) in data.as_chunks::<4>().0.iter().enumerate() {
        let t = contact[0];
        while active.front().is_some_and(|&j| result[2 * j + 1] <= t) {
            active.pop_front();
        }
        let element = contact[3] as u8;
        let mut id = 0;
        for k in (0..active.len()).rev() {
            let j = active[k];
            let dx = data[4 * j + 1] - contact[1];
            let dz = data[4 * j + 2] - contact[2];
            if dx * dx + dz * dz > RADIUS * RADIUS {
                continue;
            }
            id = reaction(data[4 * j + 3] as u8, element);
            if id != 0 {
                result[2 * j + 1] = t;
                active.remove(k);
                break;
            }
        }
        let leaves_mark = id == 0 && (FIRE..=LIGHT).contains(&element);
        if leaves_mark {
            active.push_back(i);
        }
        result.extend([f64::from(id), if leaves_mark { t + LIFETIME_MS } else { t }]);
    }
    result
}

#[test]
fn regions_are_spatial_consumable_and_expire() {
    let data = [
        0., 1., 0., 3., 150., -1., 0., 4., 200., 1., 1.55, 4., 500., 1., 0., 4., 5000., 1., 0., 3.,
    ];
    let result = floor_contacts(&data);
    assert_eq!(result[1], 200.);
    assert_eq!(result[2], 0.);
    assert_eq!(result[4], 2.);
    assert_eq!(result[6], 0.);
    assert_eq!(result[8], 0.);
    assert_eq!(floor_contacts(&data), result);
}

#[test]
fn newest_compatible_mark_wins_and_reactions_do_not_rearm() {
    let data = [
        0., 0., 0., 2., 1., 0., 0., 5., 2., 0., 0., 1., 3., 0., 0., 9., 4., 0., 0., 9.,
    ];
    let output = floor_contacts(&data);
    assert_eq!(output[4], 3.);
    assert_eq!(output[6], 4.);
    assert_eq!(output[8], 0.);
}
