use super::{DT, Run};

fn place_enemy(run: &mut Run, distance: f32) {
    run.spawn();
    run.enemies[0].x = distance;
    run.enemies[0].z = 0.;
}

#[test]
fn all_attacks_damage_the_target_on_contact() {
    for id in 0..26 {
        let ultimate = id >= 12;
        let mut run = Run::new(0, id, if ultimate { id - 12 } else { 0 });
        place_enemy(&mut run, 2.);
        run.enemies[0].hp = 150;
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
    for _ in 0..12 {
        run.advance(DT, 0., 0., false, false);
    }
    run.enemies[0].x = run.x + 0.6;
    run.advance(DT, 1., 0., true, false);
    assert_eq!(run.dash, 0.);
    assert_eq!(run.hp, run.max_hp - 9);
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
