use star5000_core::domain::{model::{templates::generate_frame_from_grid, GridSystem, Restraint, SteelMaterial, SteelSection}, preflight::run_preflight};
use star5000_core::io::{serialize_star5, deserialize_star5};

#[test]
fn shared_h250_is_one_definition_and_legacy_files_recover() {
    let profile = SteelSection::h_250x250();
    let mut m = generate_frame_from_grid("shared", GridSystem::from_spacings(&[6.0], &[5.0], &[4.0]),
        SteelMaterial::bj41(), profile.clone(), profile.clone(), Restraint::fixed());
    assert_eq!(m.sections.len(), 1);
    assert!(m.members.iter().all(|member| member.section_id == profile.id));
    assert!(run_preflight(&m).is_valid);
    m.sections.push(profile);
    let reopened = deserialize_star5(&serialize_star5(&m).unwrap()).unwrap();
    assert_eq!(reopened.sections.len(), 1);
    assert!(run_preflight(&reopened).is_valid);
    m.sections[1].shape = SteelSection::wf_300x150().shape;
    let conflicting = deserialize_star5(&serialize_star5(&m).unwrap()).unwrap();
    assert!(!run_preflight(&conflicting).is_valid);
}
