use super::{DT, Run};

fn place_enemy(run: &mut Run, distance: f32) {
    run.spawn();
    run.enemies[0].x = distance;
    run.enemies[0].z = 0.;
}

#[test]
fn all_attacks_damage_the_target_on_contact() {
    for id in 0..59 {
        let ultimate = id >= 12;
        let mut run = Run::new(0, id, if ultimate { id - 12 } else { 0 });
        place_enemy(&mut run, 2.);
        run.enemies[0].hp = 150;
        run.timer = 5.;
        run.advance(DT, 0., 0., false, ultimate);
        assert_eq!(run.attack, id as i32);
        for _ in 0..100 {
            if run.phase >= 0.68 {
                break;
            }
            assert_eq!(run.enemies[0].hp, 150, "early damage from attack {id}");
            run.advance(DT, 0., 0., false, false);
        }
        let damage = if ultimate { 64 } else { 14 };
        assert_eq!(run.enemies[0].hp, 150 - damage, "attack {id}");
        assert!(run.enemies[0].hurt > 0.);
        let outgoing: Vec<_> = run.hits.iter().filter(|h| h.kind != "received").collect();
        assert_eq!(outgoing.len(), 1, "attack {id}");
        assert_eq!(outgoing[0].amount, damage);
        assert_eq!(
            outgoing[0].kind,
            if ultimate { "ultimate" } else { "normal" }
        );
        assert_eq!(run.total_damage, damage as u32);
    }
}

#[test]
fn an_ultimate_strikes_along_a_line_or_around_its_target() {
    // The nearest enemy draws the aim, and a second one stands far behind it.
    let far_is_hit = |ultimate: usize| {
        let mut run = Run::new(0, 0, ultimate);
        place_enemy(&mut run, 3.);
        run.spawn();
        run.enemies[1].x = 12.;
        run.enemies[1].z = 0.;
        run.enemies[0].hp = 150;
        run.enemies[1].hp = 150;
        run.timer = 5.;
        run.attack = 12 + ultimate as i32;
        run.dx = 1.;
        run.dz = 0.;
        run.target = [3., 0.];
        run.phase = 0.679;
        run.advance(DT, 0., 0., false, false);
        assert!(run.enemies[0].hp < 150, "ultimate {ultimate}");
        run.enemies[1].hp < 150
    };
    let lines = [
        2, 6, 7, 9, 10, 13, 14, 18, 19, 21, 25, 29, 31, 32, 34, 35, 42, 43, 44, 45,
    ];
    for ultimate in 0..47 {
        assert_eq!(
            far_is_hit(ultimate),
            lines.contains(&ultimate),
            "{ultimate}"
        );
    }
}

#[test]
fn some_ultimates_hold_or_draw_in_the_enemy() {
    let after = |ultimate: usize| {
        let mut run = Run::new(0, 0, ultimate);
        place_enemy(&mut run, 3.);
        run.enemies[0].hp = 150;
        run.timer = 5.;
        run.attack = 12 + ultimate as i32;
        run.dx = 1.;
        run.dz = 0.;
        run.target = [3., 0.];
        run.phase = 0.679;
        run.advance(DT, 0., 0., false, false);
        (run.enemies[0].slow > 0., run.enemies[0].x < 3.)
    };
    assert_eq!(after(23), (true, true), "the wheel holds and draws in");
    for ultimate in [24, 27, 41, 44] {
        assert_eq!(after(ultimate), (true, false), "ultimate {ultimate}");
    }
    for ultimate in [21, 29, 46] {
        assert_eq!(after(ultimate), (false, false), "ultimate {ultimate}");
    }
}

#[test]
fn pending_levels_pause_combat_and_evolve_both_skills() {
    let mut run = Run::new(0, 0, 0);
    run.xp = 4 + 6 + 8 + 10 + 12;
    run.advance(DT, 0., 0., false, false);
    for slot in [0, 0, 1, 1] {
        assert_eq!(run.state, "upgrade");
        let paused = run.frame();
        run.advance(0.25, 1., 0., true, true);
        run.choose(3);
        assert_eq!(run.frame(), paused);
        run.choose(slot);
    }
    assert_eq!((run.rank, run.power), (3, 3));
    assert_eq!(&run.choices[..2], &[5, 4]);
    run.choose(1);
    assert_eq!(run.state, "playing");
    assert_eq!(run.xp, 0);
    assert!(run.interval < 0.79);
}

#[test]
fn dash_blocks_contact_only_during_the_dodge() {
    let mut run = Run::new(0, 0, 0);
    place_enemy(&mut run, 0.6);
    run.advance(DT, 1., 0., true, false);
    assert!(run.dash > 0.);
    assert_eq!(run.hp, run.max_hp);
    assert!(run.hits.is_empty());
    for _ in 0..12 {
        run.advance(DT, 0., 0., false, false);
    }
    run.enemies[0].x = run.x + 0.6;
    run.advance(DT, 1., 0., true, false);
    assert_eq!(run.dash, 0.);
    assert_eq!(run.hp, run.max_hp - 9);
    assert_eq!(run.hits[0].kind, "received");
    assert_eq!(run.hits[0].amount, 9);
    assert_eq!(run.total_damage, 0);
}

#[test]
fn radial_attacks_can_clear_all_six_waves() {
    let mut run = Run::new(2, 7, 1);
    for _ in 0..(180 * 60) {
        match run.state {
            "upgrade" => {
                let heal = run.hp + 40 < run.max_hp && run.choices[2] == 2;
                run.choose(if heal { 2 } else { 0 });
            }
            "playing" => {
                let cast = run.enemies.iter().any(|e| e.x.hypot(e.z) < 4.);
                run.advance(DT, 0., 0., false, cast);
            }
            _ => break,
        }
    }
    assert_eq!(run.state, "victory");
    assert_eq!(run.wave, 6);
    // Combined starting HP of the 87 enemies across the six waves.
    assert_eq!(run.total_damage, 2962);
    assert_eq!(run.kills, 7 + 10 + 13 + 16 + 19 + 22);
    assert!(run.enemies.is_empty());
    assert_eq!(run.remaining, 0);
}

#[test]
fn lethal_contact_ends_the_run() {
    let mut run = Run::new(0, 0, 0);
    place_enemy(&mut run, 0.5);
    run.hp = 1;
    run.advance(DT, 0., 0., false, false);
    assert_eq!(run.hp, 0);
    assert_eq!(run.state, "defeat");
    let final_frame = run.frame();
    run.advance(0.25, 1., 0., true, true);
    assert_eq!(run.frame(), final_frame);
}

#[test]
fn lethal_area_hits_survive_removal_and_ignore_overkill() {
    let mut run = Run::new(0, 7, 0);
    place_enemy(&mut run, 2.);
    run.spawn();
    run.enemies[1].x = -2.;
    run.enemies[1].z = 0.;
    run.enemies[0].hp = 3;
    run.enemies[1].hp = 6;
    run.timer = 5.;
    for _ in 0..3 {
        run.advance(0.2, 0., 0., false, false);
    }
    assert_eq!(run.kills, 2);
    assert!(run.enemies.is_empty());
    assert_eq!(run.total_damage, 9);
    assert_eq!(run.hits.len(), 2);
    assert!(run.hits.iter().all(|hit| hit.amount == 14));
    for _ in 0..5 {
        run.advance(0.2, 0., 0., false, false);
    }
    assert!(run.hits.is_empty());
    assert_eq!(run.total_damage, 9);
    assert_eq!(Run::new(0, 7, 0).total_damage, 0);
}
