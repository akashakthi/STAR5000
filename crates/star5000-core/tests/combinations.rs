use star5000_core::domain::{model::templates::template_4story_reference, preflight::run_preflight, solver::run_analysis};

#[test]
fn signed_combination_uses_concurrent_station_forces() {
    let mut m = template_4story_reference();
    m.combinations.truncate(3);
    m.combinations[0].factors = vec![("DEAD".into(), 1.0)];
    m.combinations[1].factors = vec![("WX".into(), 1.0)];
    m.combinations[2].name = "Service wind".into();
    m.combinations[2].factors = vec![("DEAD".into(), 1.0), ("WX".into(), -0.6)];
    let saved = serde_json::to_string(&m).unwrap();
    let r = run_analysis(&serde_json::from_str(&saved).unwrap()).unwrap();
    let c = &r.combos[2];
    assert_eq!(c.combo_name, "Service wind");
    assert!(c.equilibrium.passed);
    for (i, member) in c.members.iter().enumerate() {
        for (j, s) in member.stations.iter().enumerate() {
            let d = &r.combos[0].members[i].stations[j];
            let w = &r.combos[1].members[i].stations[j];
            assert!((s.axial_mpa - (d.axial_mpa - 0.6 * w.axial_mpa)).abs() < 1e-6);
            assert!((s.s11_min_mpa.unwrap() + s.s11_max_mpa.unwrap() - 2.0 * s.axial_mpa).abs() < 1e-6);
        }
    }
}

#[test]
fn invalid_linear_factors_are_rejected() {
    let mut m = template_4story_reference();
    for factors in [vec![], vec![("WX".into(), 0.0)], vec![("WX".into(), 1.0), ("WX".into(), 0.5)], vec![("MISSING".into(), -1.0)]] {
        m.combinations[0].factors = factors;
        assert!(!run_preflight(&m).is_valid);
    }
}
