//! Color over life, and what a budget may take from an effect.
use super::*;

/// Linear color of the first particle.
fn color(stage: &Stage) -> Vec3 {
    stage.packets()[8..11].try_into().unwrap()
}

#[test]
fn a_color_curve_tints_a_particle_over_its_life() {
    let extra =
        r##","burst":1,"colorCurve":[[0,"#ffffff"],[0.5,"#ff0000"],[1,"#0000ff"]],"intensity":2"##;
    let (mut stage, _) = started(extra, AT);
    stage.update(0.0).unwrap();
    near(color(&stage), [2.0; 3], 1e-4);
    frames(&mut stage, 75);
    near(color(&stage), [2.0, 1.0, 1.0], 2e-2);
    frames(&mut stage, 75);
    near(color(&stage), [2.0, 0.0, 0.0], 2e-2);
    frames(&mut stage, 75);
    near(color(&stage), [1.0, 0.0, 1.0], 2e-2);
}

#[test]
fn a_color_curve_keeps_a_palette_that_the_host_gives() {
    let (mut stage, id) = started(
        r##","burst":1,"colorCurve":[[0.2,"#ffff00"]],"endColor":"#ffffff""##,
        AT,
    );
    stage.tint(id, &[0x00_ffff]);
    stage.update(0.0).unwrap();
    near(color(&stage), [0.0, 1.0, 0.0], 1e-4);
}

#[test]
fn documents_without_a_color_curve_are_written_as_before() {
    let json = Document::parse(&document(&[emitter(r#","burst":1"#)])).unwrap();
    assert!(!json.json().unwrap().contains("colorCurve"));
}

#[test]
fn density_thins_an_effect_and_leaves_its_speed() {
    let run = |density: f32| {
        let (mut stage, id) = started(r#","burst":100,"speed":[3,3]"#, AT);
        assert!(stage.set_density(id, density).unwrap());
        frames(&mut stage, 1);
        let from = position(&stage);
        frames(&mut stage, 60);
        (stage.statistics()[1], length(sub(position(&stage), from)))
    };
    let (all, far) = run(1.0);
    let (few, same) = run(0.25);
    assert_eq!((all, few), (100, 25));
    assert!((far - same).abs() < 1e-3 && (far - 3.0).abs() < 1e-2);
    let (mut stage, id) = started(r#","burst":1"#, AT);
    assert!(stage.set_density(id, 1.1).is_err());
    stage.kill(id);
    assert!(!stage.set_density(id, 0.5).unwrap());
}

#[test]
fn an_essential_effect_ignores_the_budget_of_the_stage() {
    let json = document(&[emitter(r#","burst":40"#)]);
    let mut stage = Stage::default();
    let definition = stage.define(Document::parse(&json).unwrap()).unwrap();
    stage.budget(0.5, 30).unwrap();
    stage.play(definition, AT).unwrap();
    stage.play(definition, AT).unwrap();
    frames(&mut stage, 1);
    // Half of 40, then ten more until the limit.
    assert_eq!(stage.statistics()[1], 30);
    assert_eq!(stage.statistics()[3], 10);
    let id = stage.play(definition, AT).unwrap();
    assert!(stage.set_essential(id, true));
    frames(&mut stage, 1);
    assert_eq!(stage.statistics()[1], 70);
    assert_eq!(stage.statistics()[3], 10);
    stage.kill(id);
    assert!(!stage.set_essential(id, true));
}
