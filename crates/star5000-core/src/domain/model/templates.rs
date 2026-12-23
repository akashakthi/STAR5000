use super::{
    GridSystem, Joint, JointLoad, LoadCombination, LoadDirection, LoadPattern, LoadPatternType,
    Member, MemberDistributedLoad, MemberRole, Restraint, SteelMaterial, SteelSection,
    StructuralModel,
};

/// Generates a regular orthogonal multi-bay, multi-story 3D steel moment frame.
///
/// Base joints at `z[0]` receive `base_restraint`; all elevated joints are free.
pub fn generate_frame_from_grid(
    name: impl Into<String>,
    grid: GridSystem,
    material: SteelMaterial,
    column_section: SteelSection,
    beam_section: SteelSection,
    base_restraint: Restraint,
) -> StructuralModel {
    let nx = grid.x.len();
    let ny = grid.y.len();
    let nz = grid.z.len();

    let mut joints = Vec::with_capacity(nx * ny * nz);
    let joint_id = |ix: usize, iy: usize, iz: usize| format!("J-{}-{}-{}", ix + 1, iy + 1, iz + 1);

    for iz in 0..nz {
        for iy in 0..ny {
            for ix in 0..nx {
                joints.push(Joint {
                    id: joint_id(ix, iy, iz),
                    x: grid.x[ix].ordinate_m,
                    y: grid.y[iy].ordinate_m,
                    z: grid.z[iz].ordinate_m,
                    restraint: if iz == 0 {
                        base_restraint
                    } else {
                        Restraint::free()
                    },
                });
            }
        }
    }

    let mut members = Vec::new();
    let mut col_idx = 1usize;
    let mut beam_idx = 1usize;

    // Columns (vertical along +Z)
    for iz in 0..nz.saturating_sub(1) {
        for iy in 0..ny {
            for ix in 0..nx {
                members.push(Member {
                    id: format!("C{col_idx}"),
                    start_joint_id: joint_id(ix, iy, iz),
                    end_joint_id: joint_id(ix, iy, iz + 1),
                    material_id: material.id.clone(),
                    section_id: column_section.id.clone(),
                    role: MemberRole::Column,
                    beta_rad: 0.0,
                    lb_m: None,
                });
                col_idx += 1;
            }
        }
    }

    // Primary beams along X at elevated stories
    for iz in 1..nz {
        for iy in 0..ny {
            for ix in 0..nx.saturating_sub(1) {
                members.push(Member {
                    id: format!("BX{beam_idx}"),
                    start_joint_id: joint_id(ix, iy, iz),
                    end_joint_id: joint_id(ix + 1, iy, iz),
                    material_id: material.id.clone(),
                    section_id: beam_section.id.clone(),
                    role: MemberRole::PrimaryBeam,
                    beta_rad: 0.0,
                    lb_m: Some(2.0),
                });
                beam_idx += 1;
            }
        }
    }

    // Primary beams along Y at elevated stories
    for iz in 1..nz {
        for ix in 0..nx {
            for iy in 0..ny.saturating_sub(1) {
                members.push(Member {
                    id: format!("BY{beam_idx}"),
                    start_joint_id: joint_id(ix, iy, iz),
                    end_joint_id: joint_id(ix, iy + 1, iz),
                    material_id: material.id.clone(),
                    section_id: beam_section.id.clone(),
                    role: MemberRole::PrimaryBeam,
                    beta_rad: 0.0,
                    lb_m: Some(2.0),
                });
                beam_idx += 1;
            }
        }
    }

    let load_patterns = vec![
        LoadPattern {
            id: "DEAD".to_string(),
            name: "DEAD".to_string(),
            kind: LoadPatternType::Dead,
            self_weight_multiplier: 1.0,
        },
        LoadPattern {
            id: "LIVE".to_string(),
            name: "LIVE".to_string(),
            kind: LoadPatternType::Live,
            self_weight_multiplier: 0.0,
        },
        LoadPattern {
            id: "WX".to_string(),
            name: "WIND X".to_string(),
            kind: LoadPatternType::WindX,
            self_weight_multiplier: 0.0,
        },
        LoadPattern {
            id: "WY".to_string(),
            name: "WIND Y".to_string(),
            kind: LoadPatternType::WindY,
            self_weight_multiplier: 0.0,
        },
    ];

    let combinations = vec![
        LoadCombination {
            id: "C1".to_string(),
            name: "1.4D".to_string(),
            factors: vec![("DEAD".to_string(), 1.4)],
        },
        LoadCombination {
            id: "C2".to_string(),
            name: "1.2D + 1.6L".to_string(),
            factors: vec![("DEAD".to_string(), 1.2), ("LIVE".to_string(), 1.6)],
        },
        LoadCombination {
            id: "C3".to_string(),
            name: "1.2D + 1.0L + 1.0Wx".to_string(),
            factors: vec![
                ("DEAD".to_string(), 1.2),
                ("LIVE".to_string(), 1.0),
                ("WX".to_string(), 1.0),
            ],
        },
        LoadCombination {
            id: "C4".to_string(),
            name: "1.2D + 1.0L + 1.0Wy".to_string(),
            factors: vec![
                ("DEAD".to_string(), 1.2),
                ("LIVE".to_string(), 1.0),
                ("WY".to_string(), 1.0),
            ],
        },
    ];

    StructuralModel {
        schema_version: "1.0".to_string(),
        name: name.into(),
        grid,
        materials: vec![material],
        // Both assignments can legitimately reference the same profile.
        sections: if column_section == beam_section {
            vec![column_section]
        } else {
            vec![column_section, beam_section]
        },
        joints,
        members,
        load_patterns,
        joint_loads: Vec::new(),
        member_loads: Vec::new(),
        combinations,
    }
}

/// Minimum UAS 1-story 1x1 bay 3D steel portal (`L=6m, B=5m, h=4m`, `BJ 41`).
pub fn template_1story_uas_portal() -> StructuralModel {
    let grid = GridSystem::from_spacings(&[6.0], &[5.0], &[4.0]);
    let mut model = generate_frame_from_grid(
        "Portal_1Story_UAS",
        grid,
        SteelMaterial::bj41(),
        SteelSection::h_200x200(),
        SteelSection::wf_300x150(),
        Restraint::fixed(),
    );

    // Apply superimposed DEAD (10 kN/m) and LIVE (8 kN/m) downward (-Z) on X-direction beams.
    let x_beam_ids: Vec<String> = model
        .members
        .iter()
        .filter(|m| m.id.starts_with("BX"))
        .map(|m| m.id.clone())
        .collect();

    for id in x_beam_ids {
        model.member_loads.push(MemberDistributedLoad::uniform(
            id.clone(),
            "DEAD",
            LoadDirection::GlobalZ,
            -10_000.0,
        ));
        model.member_loads.push(MemberDistributedLoad::uniform(
            id,
            "LIVE",
            LoadDirection::GlobalZ,
            -8_000.0,
        ));
    }

    // Wind X = 30 kN split across windward roof joints (J-1-1-2, J-1-2-2).
    for jid in ["J-1-1-2", "J-1-2-2"] {
        model.joint_loads.push(JointLoad {
            joint_id: jid.to_string(),
            pattern_id: "WX".to_string(),
            fx: 15_000.0,
            fy: 0.0,
            fz: 0.0,
            mx: 0.0,
            my: 0.0,
            mz: 0.0,
        });
    }

    // Wind Y = 30 kN split across windward roof joints (J-1-1-2, J-2-1-2).
    for jid in ["J-1-1-2", "J-2-1-2"] {
        model.joint_loads.push(JointLoad {
            joint_id: jid.to_string(),
            pattern_id: "WY".to_string(),
            fx: 0.0,
            fy: 15_000.0,
            fz: 0.0,
            mx: 0.0,
            my: 0.0,
            mz: 0.0,
        });
    }

    model
}

/// Reference 4-story 2x2 bay 3D steel frame (`X=[0,7,14]`, `Y=[0,5,10]`, `Z=[0..16.8]`, `BJ 41`).
pub fn template_4story_reference() -> StructuralModel {
    let grid = GridSystem::from_spacings(&[7.0, 7.0], &[5.0, 5.0], &[4.2, 4.2, 4.2, 4.2]);
    let mut model = generate_frame_from_grid(
        "SteelFrame_4Story",
        grid,
        SteelMaterial::bj41(),
        SteelSection::h_250x250(),
        SteelSection::wf_300x150(),
        Restraint::fixed(),
    );

    // Apply realistic floor gravity loads along all elevated beams (12 kN/m DEAD, 9 kN/m LIVE on girders;
    // half that on Y-side tie beams to reflect tributary loading).
    let beam_loads: Vec<(String, f64, f64)> = model
        .members
        .iter()
        .filter(|m| matches!(m.role, MemberRole::PrimaryBeam))
        .map(|m| {
            let is_x = m.id.starts_with("BX");
            let dead = if is_x { -12_000.0 } else { -6_000.0 };
            let live = if is_x { -9_000.0 } else { -4_500.0 };
            (m.id.clone(), dead, live)
        })
        .collect();

    for (id, dead, live) in beam_loads {
        model.member_loads.push(MemberDistributedLoad::uniform(
            id.clone(),
            "DEAD",
            LoadDirection::GlobalZ,
            dead,
        ));
        model.member_loads.push(MemberDistributedLoad::uniform(
            id,
            "LIVE",
            LoadDirection::GlobalZ,
            live,
        ));
    }

    // Apply increasing lateral wind forces at each elevated story on windward face (X=0 for WX, Y=0 for WY).
    for iz in 1..5 {
        let story_factor = iz as f64;
        for iy in 0..3 {
            model.joint_loads.push(JointLoad {
                joint_id: format!("J-1-{}-{}", iy + 1, iz + 1),
                pattern_id: "WX".to_string(),
                fx: 10_000.0 * story_factor,
                fy: 0.0,
                fz: 0.0,
                mx: 0.0,
                my: 0.0,
                mz: 0.0,
            });
        }
        for ix in 0..3 {
            model.joint_loads.push(JointLoad {
                joint_id: format!("J-{}-1-{}", ix + 1, iz + 1),
                pattern_id: "WY".to_string(),
                fx: 0.0,
                fy: 10_000.0 * story_factor,
                fz: 0.0,
                mx: 0.0,
                my: 0.0,
                mz: 0.0,
            });
        }
    }

    model
}
