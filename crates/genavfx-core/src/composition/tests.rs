//! Tests for composition parsing, limits and sampling.

use super::*;
use serde_json::json;

fn fixture(kind: &str) -> serde_json::Value {
    json!({"version":1,"name":"test","layers":[{
    "kind":kind,"position":[1,2,3],"scale":[1,2,1],"rotation":[1,0,1],"seed":4294967295u32,
    "color":"#ff0000","endColor":"#0000ff","opacity":0.8,"delay":1,"duration":2,
    "quality":"ultra","curve":"linear","motion":"out","count":32
    }]})
}

#[test]
fn replay_all_schema_kinds() {
    let schema: serde_json::Value = serde_json::from_str(include_str!(
        "../../../../packages/schema/composition.schema.json"
    ))
    .unwrap();
    let kinds = schema["properties"]["layers"]["items"]["properties"]["kind"]["enum"]
        .as_array()
        .unwrap();
    assert_eq!(kinds.len(), 20);
    for (i, kind) in kinds.iter().enumerate() {
        let json = fixture(kind.as_str().unwrap()).to_string();
        let d = Document::parse(&json).unwrap();
        let replay = Document::parse(&d.json().unwrap()).unwrap();
        let frame = d.seek(2.).unwrap();
        assert!(!frame.is_empty());
        assert_eq!(frame.len() % 17, 0);
        assert_eq!(frame, replay.seek(2.).unwrap());
        let mut changed = fixture(kind.as_str().unwrap());
        changed["layers"][0]["seed"] = json!(0);
        let other = Document::parse(&changed.to_string()).unwrap();
        assert_ne!(frame, other.seek(2.).unwrap(), "{kind}");
        assert_ne!(frame, d.seek(1.2).unwrap());
        assert!(d.seek(0.99).unwrap().is_empty());
        assert!(d.seek(3.).unwrap().is_empty());
        for p in frame.as_chunks::<17>().0 {
            assert!(p.iter().all(|v| v.is_finite()));
            assert_eq!(p[1], i as f32);
            assert_eq!(&p[12..15], &[0.5, 0., 0.5]);
            assert!((p[5..9].iter().map(|x| x * x).sum::<f32>() - 1.).abs() < 1e-5);
        }
    }
}

#[test]
fn limits_and_quality() {
    let mut doc = fixture("ParticleEmitter");
    let parse = |v: &serde_json::Value| Document::parse(&v.to_string());
    let ultra = parse(&doc).unwrap();
    assert!(ultra.seek(f64::NAN).is_err());
    doc["layers"][0]["quality"] = json!("low");
    let low = parse(&doc).unwrap().seek(2.).unwrap();
    assert_eq!(low.len(), 6 * 17);
    let high = ultra.seek(2.).unwrap();
    for (a, b) in high.as_chunks::<17>().0.iter().zip(low.as_chunks::<17>().0) {
        assert_eq!(&a[..16], &b[..16]);
        assert_eq!((a[16], b[16]), (3., 0.));
    }
    for (field, value) in [
        ("seed", json!(-1)),
        ("count", json!(513)),
        ("color", json!("#zzzzzz")),
        ("duration", json!(0)),
        ("scale", json!([1, 0, 1])),
        ("extra", json!(true)),
        ("kind", json!({"ParticleEmitter":null})),
        ("opacity", json!(1.00000001)),
        ("position", json!([1000.000001, 0, 0])),
        ("rotation", json!([0, -1000.000001, 0])),
        ("scale", json!([1, 1, 0.000999999999])),
    ] {
        let mut bad = doc.clone();
        bad["layers"][0][field] = value;
        assert!(parse(&bad).is_err());
    }
}

#[test]
fn positional_documents_and_layers_are_invalid() {
    let mut doc = fixture("EnergySphere");
    let array = json!([1, "test", doc["layers"]]);
    assert!(Document::parse(&array.to_string()).is_err());
    doc["layers"][0] = json!([
        "EnergySphere",
        [1, 2, 3],
        [1, 0, 1],
        [1, 2, 1],
        1,
        "#ff0000",
        "#0000ff",
        0.8,
        1,
        2,
        "ultra",
        "linear",
        "out",
        32
    ]);
    assert!(Document::parse(&doc.to_string()).is_err());
}

#[test]
fn fade_respects_delay_and_flash() {
    let alpha = |kind, time| {
        Document::parse(&fixture(kind).to_string())
            .unwrap()
            .seek(time)
            .unwrap()[15]
    };
    assert_eq!(alpha("ImpactFlash", 1.), 0.8);
    assert_eq!(alpha("EnergySphere", 1.), 0.);
    assert_eq!(alpha("EnergySphere", 1.04), 0.4);
    assert_eq!(alpha("EnergySphere", 1.08), 0.8);
}

#[test]
fn inward_motion_retraces_geometry_without_reversing_color() {
    for kind in [
        "ParticleEmitter",
        "SparkEmitter",
        "MeshEmitter",
        "CrystalShard",
        "FlameVolume",
        "LightningBolt",
    ] {
        let mut data = fixture(kind);
        let sample = |data: &serde_json::Value, time| {
            Document::parse(&data.to_string())
                .unwrap()
                .seek(time)
                .unwrap()
        };
        let outward = sample(&data, 1.5);
        data["layers"][0]["motion"] = json!("in");
        let inward = sample(&data, 2.5);
        assert_eq!(outward.len(), inward.len());
        for (a, b) in outward
            .as_chunks::<17>()
            .0
            .iter()
            .zip(inward.as_chunks::<17>().0.iter())
        {
            assert_eq!(a[..12], b[..12], "{kind}");
            assert!(a[12] > b[12] && a[14] < b[14]);
        }
    }
}

#[test]
fn sparks_arc_back_along_the_launch_axis() {
    let mut data = fixture("SparkEmitter");
    data["layers"][0]["rotation"] = json!([0, 0, 0]);
    let doc = Document::parse(&data.to_string()).unwrap();
    let positions = |time| {
        doc.seek(time)
            .unwrap()
            .as_chunks::<17>()
            .0
            .iter()
            .map(|p| p[2])
            .collect::<Vec<_>>()
    };
    let start = positions(1.25);
    let mid = positions(2.);
    let end = positions(2.75);
    assert_eq!(mid.len(), 32);
    for i in 0..mid.len() {
        assert!(mid[i] - start[i] > end[i] - mid[i]);
    }
}
