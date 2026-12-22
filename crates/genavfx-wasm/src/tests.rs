//! Tests for instance pooling, budgets, culling and detail reduction.

use super::*;

const SAMPLE: &str = include_str!("../../../presets/fire/ember-arc.genavfx.json");
const ID: [f32; 16] = [
    1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1.,
];

#[test]
fn reuse_resets_state_without_recycling_handles() {
    let mut w = World::new();
    let def = w.compile(SAMPLE).unwrap();
    let old = w.spawn(def, 2., 0., 0., Some(1)).unwrap();
    w.set(old, "emission", "1").unwrap();
    w.stop(old).unwrap();
    w.priority(old, 1).unwrap();
    w.destroy(old);
    assert_eq!(w.pooled(), 1);
    let new = w.spawn(def, 0., 0., 0., None).unwrap();
    w.release(def);
    assert_ne!(old, new);
    assert!(w.stop(old).is_err());
    w.destroy(old);
    assert_eq!((w.pooled(), w.reused(), w.count()), (0, 1, 1));
    w.update(0.25, false).unwrap();
    let effect = Effect::parse(SAMPLE).unwrap();
    let mut reference = Vec::new();
    genavfx_core::render(&effect, [0.; 3], effect.seed, 0.25, &mut reference).unwrap();
    assert_eq!(w.buffer, reference);
}

#[test]
fn all_slots_render_and_limit_is_enforced() {
    let mut w = World::new();
    let def = w.compile(SAMPLE).unwrap();
    for _ in 0..256 {
        w.spawn(def, 0., 0., 0., None).unwrap();
    }
    assert!(w.spawn(def, 0., 0., 0., None).is_err());
    w.update(0., true).unwrap();
    assert_eq!((w.active(), w.particles()), (256, 256 * 600));
}

#[test]
fn critical_geometry_survives_particle_and_instance_pressure() {
    let mut w = World::new();
    let def = w.compile(SAMPLE).unwrap();
    let ambient = w.spawn(def, -20., 0., 0., None).unwrap();
    let enemy = w.spawn(def, 20., 0., 0., None).unwrap();
    w.priority(enemy, 2).unwrap();
    w.policy(3, 10, 2).unwrap();
    w.update(0., true).unwrap();
    let particles: Vec<_> = w
        .buffer
        .as_chunks::<10>()
        .0
        .iter()
        .filter(|v| v[8] == 0.)
        .collect();
    assert_eq!(particles.len(), 10);
    assert!(particles.iter().all(|v| v[0] > 0.));
    w.policy(0, 0, 1).unwrap();
    assert!(w.priority(ambient, 3).is_err());
    w.update(0., true).unwrap();
    assert_eq!((w.active(), w.particles(), w.skipped()), (1, 0, 1));
    assert!(!w.buffer.is_empty());
    assert!(
        w.buffer
            .as_chunks::<10>()
            .0
            .iter()
            .all(|v| v[0] > 0. && v[8] != 0.)
    );
    w.policy(3, 0, 2).unwrap();
    w.priority(ambient, 3).unwrap();
    assert!(w.policy(3, 10, 1).is_err());
}

#[test]
fn frustum_excludes_only_disjoint_bounds_and_preserves_time() {
    let mut w = World::new();
    let def = w.compile(SAMPLE).unwrap();
    let id = w.spawn(def, 9., 0., 0., None).unwrap();
    w.view(&ID, 0., 0., 0., 480.).unwrap();
    w.update(0.5, false).unwrap();
    assert_eq!((w.length(), w.culled()), (0, 1));
    assert_eq!(w.instance(id).unwrap().time, 0.5);
    let mut shifted = ID;
    shifted[12] = -2.;
    w.view(&shifted, 2., 0., 0., 480.).unwrap();
    w.update(0., false).unwrap();
    assert_eq!((w.active(), w.culled()), (1, 0));
}

#[test]
fn screen_and_distance_independently_reduce_geometry_and_emission() {
    let mut w = World::new();
    let def = w.compile(SAMPLE).unwrap();
    let id = w.spawn(def, 0., 0., 0., None).unwrap();
    w.update(0., true).unwrap();
    let full = w.length() - 10 * w.particles();
    for (distance, height, count) in [
        (90., 480., 120),
        (0., 10., 120),
        (50., 480., 270),
        (30., 480., 450),
    ] {
        w.view(&ID, 0., 0., distance, height).unwrap();
        w.update(0., true).unwrap();
        assert_eq!((w.particles(), w.reduced()), (count, 1));
        assert_eq!(w.length() - 10 * w.particles() < full, count < 450);
    }
    w.priority(id, 2).unwrap();
    w.update(0., true).unwrap();
    assert_eq!(w.particles(), 600);
    w.policy(1, 600, 1).unwrap();
    w.update(0., true).unwrap();
    assert_eq!(w.particles(), 270);
}
