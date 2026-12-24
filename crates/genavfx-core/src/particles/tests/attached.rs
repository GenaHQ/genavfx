//! Effects that follow moving parts: given velocities, live strength, pausing, jumps and bounds.
use super::*;

/// Position of the newest particle.
fn newest(stage: &Stage) -> Vec3 {
    let packets = stage.packets();
    packets[packets.len() - STRIDE..][..3].try_into().unwrap()
}
/// Distance a particle covers per second, measured over ten frames.
fn speed_of(stage: &mut Stage, particle: fn(&Stage) -> Vec3) -> Vec3 {
    let before = particle(stage);
    frames(stage, 10);
    scale(sub(particle(stage), before), 6.0)
}

#[test]
fn a_given_velocity_is_used_as_it_is_until_it_is_derived_again() {
    let extra = r#","rate":60,"loop":true,"inheritVelocity":1"#;
    let (mut stage, id) = started(extra, AT);
    // The emitter travels along X at 6 m/s while the host reports 3 m/s along Y.
    assert!(stage.set_velocity(id, Some([0.0, 3.0, 0.0])).unwrap());
    for i in 1..=30 {
        stage.place(id, [i as f32 * 0.1, 0.0, 0.0], LEVEL).unwrap();
        stage.update(STEP).unwrap();
    }
    stage.pause(id);
    near(speed_of(&mut stage, newest), [0.0, 3.0, 0.0], 1e-3);
    assert!(stage.set_velocity(id, None).unwrap());
    stage.resume(id);
    for i in 31..=40 {
        stage.place(id, [i as f32 * 0.1, 0.0, 0.0], LEVEL).unwrap();
        stage.update(STEP).unwrap();
    }
    stage.pause(id);
    near(speed_of(&mut stage, newest), [6.0, 0.0, 0.0], 1e-2);
    assert!(stage.set_velocity(id, Some([f32::NAN, 0.0, 0.0])).is_err());
    stage.kill(id);
    assert!(!stage.set_velocity(id, None).unwrap());
}

#[test]
fn a_given_velocity_does_not_change_where_particles_are_born() {
    // Half a meter per frame leaves particles all along the way, whatever velocity is given.
    let spread = |given: Option<Vec3>| {
        let extra = r#","perMeter":100,"loop":true"#;
        let (mut stage, id) = started(extra, AT);
        stage.set_velocity(id, given).unwrap();
        stage.place(id, [0.5, 0.0, 0.0], LEVEL).unwrap();
        stage.update(STEP).unwrap();
        let xs = stage.packets().chunks(STRIDE).map(|p| p[0]);
        let (low, high) = xs.fold((f32::MAX, f32::MIN), |(l, h), x| (l.min(x), h.max(x)));
        assert_eq!(stage.statistics()[1], 50);
        (low, high)
    };
    for given in [None, Some([0.0; 3]), Some([0.0, 90.0, 0.0])] {
        let (low, high) = spread(given);
        assert!(low < 0.05 && high > 0.45, "{given:?}: {low} {high}");
        assert!((0.0..=0.5).contains(&low) && high <= 0.5, "{given:?}");
    }
}

#[test]
fn the_turning_of_a_mount_is_counted_once() {
    // A nozzle 2 m from an axle along +Y. Its speed is the angular speed times 2 m.
    let run = |turns_per_second: f32, given: bool| {
        let extra = r#","rate":60,"loop":true,"inheritVelocity":1"#;
        let (mut stage, id) = started(extra, AT);
        let rate = turns_per_second * std::f32::consts::TAU;
        for i in 1..=30 {
            let (s, c) = (rate * i as f32 * STEP).sin_cos();
            stage.place(id, [2.0 * c, 0.0, -2.0 * s], LEVEL).unwrap();
            if given {
                // Angular velocity × arm.
                let point = [-2.0 * rate * s, 0.0, -2.0 * rate * c];
                stage.set_velocity(id, Some(point)).unwrap();
            }
            stage.update(STEP).unwrap();
        }
        stage.pause(id);
        length(speed_of(&mut stage, newest))
    };
    let slow = 3.0 / std::f32::consts::TAU;
    assert!((run(slow, true) - 6.0).abs() < 0.01);
    // Derived from the chord between two updates, it is the same speed and not twice as much.
    assert!((run(slow, false) - 6.0).abs() < 0.05);
    // One full turn per update: the nozzle is seen at the same place every time.
    assert!(run(60.0, false) < 0.5);
    assert!((run(60.0, true) - 240.0 * std::f32::consts::PI).abs() < 1.0);
}

#[test]
fn strength_changes_while_an_effect_plays_and_zero_emits_nothing() {
    let extra = r#","rate":60,"loop":true,"lift":[2,2]"#;
    let (mut stage, id) = started(extra, AT);
    frames(&mut stage, 60);
    assert_eq!(stage.statistics()[1], 60);
    assert!(stage.set_strength(id, 0.0).unwrap());
    frames(&mut stage, 60);
    assert_eq!(stage.statistics()[1], 60);
    assert!(stage.playing(id));
    assert!(stage.set_strength(id, 4.0).unwrap());
    stage.update(STEP).unwrap();
    assert_eq!(stage.statistics()[1], 64);
    // Speeds follow the square root: 2 m/s becomes 4 m/s.
    stage.pause(id);
    near(speed_of(&mut stage, newest), [0.0, 4.0, 0.0], 1e-2);
    near(speed_of(&mut stage, position), [0.0, 2.0, 0.0], 1e-2);
    for wrong in [-0.1, 8.1, f32::NAN] {
        assert!(stage.set_strength(id, wrong).is_err());
    }
    // A burst waits at strength 0 and does not come later.
    let (mut stage, id) = started(
        r#","burst":10"#,
        Placement {
            strength: 0.0,
            ..AT
        },
    );
    stage.update(STEP).unwrap();
    assert!(!stage.playing(id));
    assert_eq!(stage.statistics()[1], 0);
}

#[test]
fn a_paused_effect_keeps_its_slot_and_owes_nothing() {
    let extra = r#","rate":60,"perMeter":10,"loop":true"#;
    let json = document(&[emitter(extra).replace("[5,5]", "[0.5,0.5]")]);
    let (mut stage, id) = playing(&json, AT);
    frames(&mut stage, 30);
    assert_eq!(stage.statistics()[1], 30);
    assert!(stage.pause(id));
    // Two seconds and twenty meters pass. Living particles finish and nothing is born.
    for i in 1..=120 {
        stage.place(id, [i as f32 / 6.0, 0.0, 0.0], LEVEL).unwrap();
        stage.update(STEP).unwrap();
    }
    assert_eq!(stage.statistics()[..2], [1, 0]);
    assert!(stage.playing(id));
    assert!(stage.take_finished().is_empty());
    assert!(stage.resume(id));
    stage.update(STEP).unwrap();
    assert_eq!(stage.statistics()[1], 1);
    frames(&mut stage, 29);
    assert_eq!(stage.statistics()[1], 30);
    // Stopping a paused effect frees it as usual.
    stage.pause(id);
    stage.stop(id);
    frames(&mut stage, 40);
    assert_eq!(stage.statistics()[..2], [0, 0]);
    assert_eq!(stage.take_finished(), [id]);
    assert!(!stage.pause(id) && !stage.resume(id));

    // A one-shot that is paused before its first update waits with its burst.
    let (mut stage, id) = started(r#","burst":3"#, AT);
    stage.pause(id);
    frames(&mut stage, 10);
    assert_eq!(stage.statistics()[..2], [1, 0]);
    stage.resume(id);
    stage.update(STEP).unwrap();
    assert_eq!(stage.statistics()[..2], [1, 3]);
}

#[test]
fn a_warp_moves_an_effect_without_travel() {
    for space in ["world", "local"] {
        let extra = r#","rate":60,"perMeter":50,"loop":true,"inheritVelocity":1"#;
        let json = document(&[emitter(extra)]).replace("world", space);
        let (mut stage, id) = playing(&json, AT);
        frames(&mut stage, 10);
        assert_eq!(stage.statistics()[1], 10);
        assert!(stage.warp(id, [100.0, 0.0, 0.0], QUARTER).unwrap());
        stage.update(STEP).unwrap();
        // One particle of the rate, none for 100 m, and it is born at rest at the new place.
        assert_eq!(stage.statistics()[1], 11);
        near(newest(&stage), [100.0, 0.0, 0.0], 1e-4);
        stage.pause(id);
        near(speed_of(&mut stage, newest), [0.0; 3], 1e-4);
        // Local particles moved with the effect, world particles kept their place.
        let old = if space == "local" { 100.0 } else { 0.0 };
        near(position(&stage), [old, 0.0, 0.0], 1e-4);
        // Placing does count: the same jump back leaves particles on the way and a velocity.
        stage.resume(id);
        stage.place(id, [0.0; 3], LEVEL).unwrap();
        stage.update(STEP).unwrap();
        assert!(stage.statistics()[1] > 1000);
    }
    let (mut stage, id) = started(r#","burst":1"#, AT);
    assert!(stage.warp(id, [f32::INFINITY, 0.0, 0.0], LEVEL).is_err());
    assert!(stage.warp(id, [0.0; 3], [0.0; 4]).is_err());
    stage.kill(id);
    assert!(!stage.warp(id, [0.0; 3], LEVEL).unwrap());
}

#[test]
fn a_long_frame_or_a_far_jump_gives_a_bounded_number_of_particles() {
    // The densest emitter at full strength.
    let extra = r#","rate":2000,"perMeter":200,"loop":true,"inheritVelocity":1"#;
    for (jump, seconds) in [(1.0e30, STEP), (1.0e6, STEP), (0.0, 10.0), (50.0, 10.0)] {
        let at = Placement {
            strength: 8.0,
            ..AT
        };
        let (mut stage, id) = started(extra, at);
        stage.budget(1.0, 100_000).unwrap();
        stage.place(id, [jump, 0.0, 0.0], LEVEL).unwrap();
        stage.update(seconds).unwrap();
        let born = stage.statistics()[1];
        assert!(born > 0 && born <= MAX_FLOW, "{jump} {seconds}: {born}");
        assert!(finite(stage.packets()), "{jump} {seconds}");
        // Nothing is owed: the next frame at rest gives its own share only.
        stage.update(STEP).unwrap();
        let next = stage.statistics()[1] - born;
        assert!((266..=268).contains(&next), "{jump} {seconds}: {next}");
    }
}

#[test]
fn particles_per_meter_do_not_depend_on_the_frame_rate() {
    let count = |frames_per_second: u32| {
        let extra = r#","perMeter":4,"loop":true"#;
        let (mut stage, id) = started(extra, AT);
        let seconds = 1.0 / frames_per_second as f32;
        // Twelve meters at 20 m/s.
        let total = frames_per_second * 3 / 5;
        for i in 1..=total {
            let x = 12.0 * i as f32 / total as f32;
            stage.place(id, [x, 0.0, 0.0], LEVEL).unwrap();
            stage.update(seconds).unwrap();
        }
        stage.statistics()[1]
    };
    for frames_per_second in [5, 10, 30, 60, 120] {
        let seen = count(frames_per_second);
        assert!((47..=48).contains(&seen), "{frames_per_second}: {seen}");
    }
}

#[test]
fn time_that_stands_still_emits_nothing_and_owes_nothing() {
    let extra = r#","rate":60,"perMeter":10,"loop":true,"inheritVelocity":1"#;
    let (mut stage, id) = started(extra, AT);
    frames(&mut stage, 10);
    assert_eq!(stage.statistics()[1], 10);
    let before = stage.packets().to_vec();
    // The host is paused, yet an editor drags the part ten meters.
    for i in 1..=20 {
        stage.place(id, [i as f32 * 0.5, 0.0, 0.0], LEVEL).unwrap();
        stage.update(0.0).unwrap();
    }
    assert_eq!(stage.packets(), before);
    // Afterwards one frame at rest gives one particle of the rate, born at rest.
    stage.update(STEP).unwrap();
    assert_eq!(stage.statistics()[1], 11);
    stage.pause(id);
    near(speed_of(&mut stage, newest), [0.0; 3], 1e-4);
}

#[test]
fn controls_that_change_nothing_leave_the_output_alone() {
    let run = |touch: bool| {
        let extra = r#","burst":5,"rate":40,"perMeter":3,"loop":true,"duration":0.5,
            "inheritVelocity":0.5,"speed":[1,3],"gravity":1"#;
        let (mut stage, id) = started(extra, AT);
        let mut seen = Vec::new();
        for i in 1..=90 {
            let (s, c) = (i as f32 * 0.05).sin_cos();
            stage.place(id, [2.0 * s, c, 0.0], QUARTER).unwrap();
            if touch {
                stage.resume(id);
                stage.set_velocity(id, None).unwrap();
                stage.set_strength(id, AT.strength).unwrap();
            }
            stage
                .update(if i % 3 == 0 { 2.5 * STEP } else { STEP })
                .unwrap();
            seen.extend_from_slice(stage.packets());
        }
        seen
    };
    assert_eq!(run(false), run(true));
}

#[test]
fn the_same_controls_and_seeds_replay() {
    let run = |seed| {
        let extra = r#","rate":50,"perMeter":5,"loop":true,"inheritVelocity":1,"speed":[1,3]"#;
        let (mut stage, id) = started(extra, Placement { seed, ..AT });
        let mut seen = Vec::new();
        for i in 1..=120 {
            let (s, c) = (i as f32 * 0.05).sin_cos();
            match i {
                30 => drop(stage.pause(id)),
                50 => drop(stage.resume(id)),
                70 => drop(stage.warp(id, [9.0, 0.0, 0.0], QUARTER)),
                _ => drop(stage.place(id, [2.0 * s, c, 0.0], LEVEL)),
            }
            stage.set_velocity(id, Some([c, -s, 0.5])).unwrap();
            stage.set_strength(id, 1.0 + s.abs()).unwrap();
            stage.update(STEP).unwrap();
            seen.extend_from_slice(stage.packets());
        }
        seen
    };
    assert_eq!(run(3), run(3));
    assert_ne!(run(3), run(4));
}
