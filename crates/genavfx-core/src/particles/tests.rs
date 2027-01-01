use super::*;

mod attached;
mod budgets;

fn emitter(extra: &str) -> String {
    format!(
        r##"{{"sprite":"puff","facing":"camera","space":"world","volume":{{"kind":"point"}},
        "lifetime":[5,5],"size":[1,1],"colors":["#ffffff"]{extra}}}"##
    )
}
fn document(emitters: &[String]) -> String {
    format!(
        r#"{{"schemaVersion":"1.0","id":"test","name":"Test","category":"test","emitters":[{}]}}"#,
        emitters.join(",")
    )
}
const LEVEL: Quat = [0.0, 0.0, 0.0, 1.0];
/// A quarter turn about Z: the surface normal +Y becomes −X.
const QUARTER: Quat = [
    0.0,
    0.0,
    std::f32::consts::FRAC_1_SQRT_2,
    std::f32::consts::FRAC_1_SQRT_2,
];
const AT: Placement = Placement {
    position: [0.0; 3],
    rotation: LEVEL,
    scale: 1.0,
    strength: 1.0,
    seed: 7,
};
fn playing(json: &str, at: Placement) -> (Stage, u32) {
    let mut stage = Stage::default();
    let definition = stage.define(Document::parse(json).unwrap()).unwrap();
    let id = stage.play(definition, at).unwrap();
    (stage, id)
}
fn started(extra: &str, at: Placement) -> (Stage, u32) {
    playing(&document(&[emitter(extra)]), at)
}
fn frames(stage: &mut Stage, count: u32) {
    for _ in 0..count {
        stage.update(STEP).unwrap();
    }
}
fn position(stage: &Stage) -> Vec3 {
    stage.packets()[..3].try_into().unwrap()
}
fn near(a: Vec3, b: Vec3, tolerance: f32) {
    assert!(length(sub(a, b)) < tolerance, "{a:?} is not near {b:?}");
}

#[test]
fn bundled_documents_round_trip_then_finish_or_loop() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../presets");
    let mut ids = Vec::new();
    for folder in std::fs::read_dir(root).unwrap() {
        let folder = folder.unwrap().path();
        if !folder.is_dir() {
            continue;
        }
        for entry in std::fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if !path.to_string_lossy().ends_with(".particles.json") {
                continue;
            }
            let doc = Document::parse(&std::fs::read_to_string(&path).unwrap()).unwrap();
            assert_eq!(Document::parse(&doc.json().unwrap()).unwrap(), doc);
            assert!(path.ends_with(format!("{}.particles.json", doc.id)));
            assert!(!ids.contains(&doc.id));
            ids.push(doc.id.clone());
            let looping = doc.emitters.iter().any(|e| e.looping);
            let (mut stage, id) = playing(&doc.json().unwrap(), AT);
            let mut seen = 0;
            for i in 0..600 {
                // Some emitters only leave particles while they move.
                stage.place(id, [i as f32 * 0.1, 0.0, 0.0], LEVEL).unwrap();
                stage.update(STEP).unwrap();
                assert!(finite(stage.packets()));
                seen = seen.max(stage.statistics()[1]);
            }
            assert!(seen > 0, "{}", ids.last().unwrap());
            assert_eq!(stage.playing(id), looping, "{}", ids.last().unwrap());
            stage.stop(id);
            frames(&mut stage, 1200);
            assert_eq!(stage.statistics()[..2], [0, 0]);
            assert_eq!(stage.take_finished(), [id]);
        }
    }
    assert!(ids.len() >= 10);
}

#[test]
fn out_of_range_documents_are_rejected() {
    for (extra, key) in [
        ("", "burst"),
        (r#","burst":2001"#, "burst"),
        (r#","burst":1,"lifetimes":[1,1]"#, "unknown field"),
        (r#","burst":1,"speed":[2,1]"#, "speed"),
        (r#","burst":1,"additive":1.5"#, "additive"),
        (r#","burst":1,"offset":[0,101,0]"#, "offset"),
        (r#","burst":1,"sizeCurve":[]"#, "sizeCurve"),
        (r#","burst":1,"sizeCurve":[[0.5,1],[0.5,0]]"#, "sizeCurve"),
        (r#","burst":1,"endColor":"red""#, "colors"),
        (r#","burst":1,"colorCurve":[[0,"red"]]"#, "colorCurve"),
        (
            r##","burst":1,"colorCurve":[[1,"#ffffff"],[0,"#000000"]]"##,
            "colorCurve",
        ),
    ] {
        let error = Document::parse(&document(&[emitter(extra)])).unwrap_err();
        assert!(error.contains(key), "{error}");
    }
    assert!(Document::parse(&document(&[])).is_err());
}

#[test]
fn an_offset_turns_with_the_emitter_and_grows_like_a_distance() {
    for space in ["world", "local"] {
        let json = document(&[emitter(r#","burst":1,"offset":[1,2,3]"#)]).replace("world", space);
        let at = Placement {
            position: [10.0, 0.0, 0.0],
            rotation: QUARTER,
            scale: 2.0,
            strength: 4.0,
            ..AT
        };
        let (mut stage, _) = playing(&json, at);
        stage.update(0.0).unwrap();
        // Twice as large, and twice as far from the square root of the strength.
        near(position(&stage), [10.0 - 8.0, 4.0, 12.0], 1e-3);
    }
}

#[test]
fn the_same_seed_replays_and_another_differs() {
    let run = |seed| {
        let extra = r#","burst":20,"speed":[1,4],"turbulence":{"strength":3,"frequency":1}"#;
        let (mut stage, _) = started(extra, Placement { seed, ..AT });
        frames(&mut stage, 20);
        stage.packets().to_vec()
    };
    assert_eq!(run(1), run(1));
    assert_ne!(run(1), run(2));
}

#[test]
fn gravity_can_turn_while_particles_fall() {
    let (mut stage, _) = started(r#","burst":1,"gravity":1"#, AT);
    stage.update(0.0).unwrap();
    frames(&mut stage, 30);
    near(position(&stage), [0.0, -9.81 * 0.125, 0.0], 0.06);
    stage.set_gravity([9.81, 0.0, 0.0]).unwrap();
    frames(&mut stage, 25);
    assert!(position(&stage)[0] > 0.7);
}

#[test]
fn a_gravity_center_pulls_every_side_inward() {
    for space in ["world", "local"] {
        for side in [[0.0, 5.0, 0.0], [0.0, -5.0, 0.0], [5.0, 0.0, 0.0]] {
            let json = document(&[emitter(r#","burst":1,"gravity":1"#)]).replace("world", space);
            let at = Placement {
                position: side,
                rotation: QUARTER,
                ..AT
            };
            let (mut stage, _) = playing(&json, at);
            stage.set_gravity_center([0.0; 3], 4.0).unwrap();
            stage.update(0.0).unwrap();
            frames(&mut stage, 60);
            // Half of 4 m/s² for one second.
            near(position(&stage), scale(side, 3.0 / 5.0), 0.1);
        }
    }
    let mut stage = Stage::default();
    assert!(stage.set_gravity_center([f32::NAN, 0.0, 0.0], 1.0).is_err());
    assert!(stage.set_gravity_center([0.0; 3], f32::INFINITY).is_err());
}

#[test]
fn volume_alignment_turns_every_particle_outward() {
    let json = document(&[emitter(r#","burst":40,"lift":[1,1],"align":"volume""#)])
        .replace(
            r#""kind":"point""#,
            r#""kind":"sphere","radius":2,"inner":1"#,
        )
        .replace(r#""facing":"camera""#, r#""facing":"surface""#);
    let (mut stage, _) = playing(&json, AT);
    stage.update(0.0).unwrap();
    frames(&mut stage, 60);
    for packet in stage.packets().chunks(STRIDE) {
        let at: Vec3 = packet[..3].try_into().unwrap();
        assert!((length(at) - 3.0).abs() < 0.05);
        let normal = rotate(packet[4..8].try_into().unwrap(), [0.0, 1.0, 0.0]);
        near(normal, normalize(at), 1e-3);
    }
}

#[test]
fn clinging_particles_glide_around_the_gravity_center() {
    for space in ["world", "local"] {
        let extra = r#","burst":12,"speed":[2,2],"gravity":1,"cling":true"#;
        let json = document(&[emitter(extra)])
            .replace("world", space)
            .replace(
                r#""kind":"point""#,
                r#""kind":"disc","radius":0.1,"inner":1"#,
            )
            .replace(r#""facing":"camera""#, r#""facing":"surface""#);
        let at = Placement {
            position: [0.0, 5.0, 0.0],
            ..AT
        };
        let (mut stage, _) = playing(&json, at);
        stage.set_gravity_center([0.0; 3], 9.81).unwrap();
        stage.update(0.0).unwrap();
        frames(&mut stage, 180);
        for packet in stage.packets().chunks(STRIDE) {
            let at: Vec3 = packet[..3].try_into().unwrap();
            assert!((length(at) - 5.0).abs() < 0.01, "{space} {at:?}");
            // Three seconds at 2 m/s on a radius of 5 m is 1.2 rad.
            assert!(
                (at[1] / 5.0 - 1.22_f32.cos()).abs() < 0.06,
                "{space} {at:?}"
            );
            let normal = rotate(packet[4..8].try_into().unwrap(), [0.0, 1.0, 0.0]);
            near(normal, normalize(at), 0.03);
        }
    }
}

#[test]
fn falling_particles_rest_on_the_ground_or_end_there() {
    for (contact, left) in [("rest", 6), ("end", 0), ("none", 6)] {
        let extra = format!(r#","burst":6,"gravity":1,"contact":"{contact}""#);
        let at = Placement {
            position: [-4.0, 0.0, 0.0],
            ..AT
        };
        let (mut stage, _) = started(&extra, at);
        stage.set_gravity_center([0.0; 3], 4.0).unwrap();
        stage.set_ground([0.0; 3], 3.0).unwrap();
        stage.update(0.0).unwrap();
        frames(&mut stage, 60);
        assert_eq!(stage.packets().len() / STRIDE, left, "{contact}");
        if contact == "rest" {
            near(position(&stage), [-3.0, 0.0, 0.0], 1e-3);
        }
        if contact == "none" {
            assert!(length(position(&stage)) < 2.6);
        }
    }
    assert!(Stage::default().set_ground([0.0; 3], -1.0).is_err());
}

#[test]
fn local_particles_turn_with_the_emitter_and_world_particles_do_not() {
    for (space, expected) in [("local", [-2.0, 0.0, 0.0]), ("world", [0.0, 2.0, 0.0])] {
        let json = document(&[emitter(r#","burst":1,"lift":[2,2]"#)]).replace("world", space);
        let (mut stage, id) = playing(&json, AT);
        stage.update(0.0).unwrap();
        frames(&mut stage, 60);
        stage.place(id, [0.0; 3], QUARTER).unwrap();
        stage.update(0.0).unwrap();
        near(position(&stage), expected, 0.01);
    }
}

#[test]
fn emission_follows_the_surface_normal() {
    let at = Placement {
        rotation: QUARTER,
        ..AT
    };
    let (mut stage, _) = started(r#","burst":1,"lift":[6,6]"#, at);
    stage.update(0.0).unwrap();
    stage.update(0.25).unwrap();
    near(position(&stage), [-1.5, 0.0, 0.0], 0.01);
}

#[test]
fn a_moving_emitter_leaves_particles_per_meter_and_shares_its_velocity() {
    let extra = r#","perMeter":4,"loop":true,"inheritVelocity":1"#;
    let (mut stage, id) = started(extra, AT);
    for i in 1..=30 {
        stage.place(id, [i as f32 * 0.1, 0.0, 0.0], LEVEL).unwrap();
        stage.update(STEP).unwrap();
    }
    let alive = stage.statistics()[1];
    assert!((11..=12).contains(&alive), "{alive}");
    // At rest nothing is emitted, while the first particle keeps the 6 m/s of the emitter.
    let before = position(&stage);
    frames(&mut stage, 10);
    assert_eq!(stage.statistics()[1], alive);
    near(sub(position(&stage), before), [1.0, 0.0, 0.0], 0.01);
}

#[test]
fn strength_density_and_limit_control_the_count() {
    let count = |strength, density, limit| {
        let (mut stage, _) = started(r#","burst":40"#, Placement { strength, ..AT });
        stage.budget(density, limit).unwrap();
        stage.update(STEP).unwrap();
        (stage.statistics()[1], stage.statistics()[3])
    };
    assert_eq!(count(1.0, 1.0, 1000), (40, 0));
    assert_eq!(count(2.0, 0.5, 1000), (40, 0));
    assert_eq!(count(1.0, 0.01, 1000), (1, 0));
    assert_eq!(count(1.0, 0.0, 1000), (0, 0));
    assert_eq!(count(1.0, 1.0, 25), (25, 15));
}

#[test]
fn delayed_emitters_wait_for_their_turn() {
    let early = emitter(r#","burst":1"#).replace("[5,5]", "[0.1,0.1]");
    let late = emitter(r#","burst":3,"delay":0.5"#);
    let (mut stage, id) = playing(&document(&[early, late]), AT);
    frames(&mut stage, 20);
    assert_eq!(stage.statistics()[1], 0);
    assert!(stage.playing(id));
    frames(&mut stage, 15);
    assert_eq!(stage.statistics()[1], 3);
}

#[test]
fn slots_are_reused_without_growing() {
    let mut stage = Stage::default();
    let doc = Document::parse(&document(&[emitter(r#","burst":8"#)])).unwrap();
    let definition = stage.define(doc).unwrap();
    for _ in 0..5000 {
        let id = stage.play(definition, AT).unwrap();
        stage.update(STEP).unwrap();
        stage.kill(id);
    }
    assert_eq!(stage.effects.len(), 1);
    assert!(stage.particles.capacity() < 64);
    assert_eq!(stage.take_finished().len(), 5000);
}

#[test]
fn trails_keep_strips_apart_after_a_cut_and_free_themselves() {
    let mut stage = Stage::default();
    let id = stage
        .trail(TrailStyle {
            width: 0.5,
            lifetime: 0.5,
            spacing: 0.1,
            points: 16,
            head: [1.0; 3],
            tail: [0.0; 3],
            opacity: 1.0,
            additive: 0.0,
        })
        .unwrap();
    for i in 0..8 {
        stage.extend_trail(id, [i as f32 * 0.2, 0.0, 0.0]).unwrap();
        stage.update(STEP).unwrap();
    }
    stage.cut_trail(id);
    for i in 0..4 {
        stage.extend_trail(id, [9.0, i as f32 * 0.2, 0.0]).unwrap();
        stage.update(STEP).unwrap();
    }
    assert_eq!(stage.strips(), [16, 8]);
    assert_eq!(stage.ribbon().len(), 24 * TRAIL_STRIDE);
    assert!(finite(stage.ribbon()));
    stage.release_trail(id);
    assert!(!stage.extend_trail(id, [0.0; 3]).unwrap());
    stage.update(1.0).unwrap();
    assert_eq!(stage.statistics()[2], 0);
}
