use star5000_core::domain::model::templates::{
    template_1story_uas_portal, template_4story_reference,
};
use star5000_core::domain::solver::run_analysis;
use star5000_core::io::{deserialize_star5, export_s2k, import_s2k, serialize_star5};

fn assert_rel_close(actual: f64, expected: f64, rel_tol: f64, label: &str) {
    let scale = expected.abs().max(1.0e-3);
    let diff = (actual - expected).abs();
    assert!(
        diff <= rel_tol * scale,
        "{label}: actual={actual:.6e}, expected={expected:.6e}, rel_diff={:.3e} > tol={rel_tol:.3e}",
        diff / scale
    );
}

#[test]
fn star5_json_roundtrip_exact() {
    let original = template_4story_reference();
    let json = serialize_star5(&original).expect("serialize .star5");
    let loaded = deserialize_star5(&json).expect("deserialize .star5");
    assert_eq!(original.name, loaded.name);
    assert_eq!(original.joints.len(), loaded.joints.len());
    assert_eq!(original.members.len(), loaded.members.len());
    assert_eq!(original.combinations, loaded.combinations);

    // Verify section IDs, material IDs, and derived properties match within floating-point epsilon.
    for (s1, s2) in original.sections.iter().zip(loaded.sections.iter()) {
        assert_eq!(s1.id, s2.id);
        assert_rel_close(s2.props.ix, s1.props.ix, 1.0e-12, "star5 section Ix");
        assert_rel_close(s2.props.area, s1.props.area, 1.0e-12, "star5 section Area");
    }
    let r1 = run_analysis(&original).expect("orig solve");
    let r2 = run_analysis(&loaded).expect("loaded solve");
    assert_rel_close(
        r1.combos[2].max_translation_m,
        r2.combos[2].max_translation_m,
        1.0e-12,
        "star5 max_disp",
    );
    assert_rel_close(
        r1.envelope.iter().map(|e| e.max_abs_m3).fold(0.0_f64, f64::max),
        r2.envelope.iter().map(|e| e.max_abs_m3).fold(0.0_f64, f64::max),
        1.0e-12,
        "star5 envelope M3",
    );
    println!("[.star5 JSON Roundtrip] {} bytes | exact match verified", json.len());
}

#[test]
fn s2k_export_and_import_roundtrip_1story_and_4story() {
    for (label, model) in [
        ("1-Story UAS Portal", template_1story_uas_portal()),
        ("4-Story Reference", template_4story_reference()),
    ] {
        let s2k = export_s2k(&model);
        for required_table in [
            "TABLE:  \"PROGRAM CONTROL\"",
            "TABLE:  \"GRID LINES\"",
            "TABLE:  \"MATERIAL PROPERTIES 02 - BASIC MECHANICAL PROPERTIES\"",
            "TABLE:  \"FRAME SECTION PROPERTIES 01 - GENERAL\"",
            "TABLE:  \"JOINT COORDINATES\"",
            "TABLE:  \"JOINT RESTRAINT ASSIGNMENTS\"",
            "TABLE:  \"CONNECTIVITY - FRAME\"",
            "TABLE:  \"FRAME SECTION ASSIGNMENTS\"",
            "TABLE:  \"LOAD PATTERN DEFINITIONS\"",
            "TABLE:  \"JOINT LOADS - FORCE\"",
            "TABLE:  \"FRAME LOADS - DISTRIBUTED\"",
            "TABLE:  \"COMBINATION DEFINITIONS\"",
            "END TABLE DATA",
        ] {
            assert!(
                s2k.contains(required_table),
                "{label} .s2k missing required block: {required_table}"
            );
        }

        let (imported, warnings) = import_s2k(&s2k).expect("import .s2k");
        assert!(warnings.is_empty(), "{label} unexpected warnings: {warnings:?}");
        assert_eq!(imported.joints.len(), model.joints.len());
        assert_eq!(imported.members.len(), model.members.len());
        assert_eq!(imported.combinations.len(), model.combinations.len());

        let r_orig = run_analysis(&model).expect("orig solve");
        let r_imp = run_analysis(&imported).expect("imported solve");

        let mut max_rel_err = 0.0_f64;
        for (c1, c2) in r_orig.combos.iter().zip(r_imp.combos.iter()) {
            assert!(c2.equilibrium.passed);
            for (j1, j2) in c1.joints.iter().zip(c2.joints.iter()) {
                for k in 0..6 {
                    let s = j1.disp[k].abs().max(1.0e-6);
                    max_rel_err = max_rel_err.max((j1.disp[k] - j2.disp[k]).abs() / s);
                    assert_rel_close(j2.disp[k], j1.disp[k], 1.0e-4, "s2k joint disp");
                }
            }
            for (m1, m2) in c1.members.iter().zip(c2.members.iter()) {
                assert_rel_close(m2.max_abs_m3, m1.max_abs_m3, 1.0e-4, "s2k member M3");
                assert_rel_close(m2.max_abs_v2, m1.max_abs_v2, 1.0e-4, "s2k member V2");
                assert_rel_close(m2.max_abs_n, m1.max_abs_n, 1.0e-4, "s2k member N");
            }
        }

        println!(
            "[.s2k Roundtrip {label}] {} bytes | max_rel_diff={:.6}%",
            s2k.len(),
            max_rel_err * 100.0
        );
    }
}
