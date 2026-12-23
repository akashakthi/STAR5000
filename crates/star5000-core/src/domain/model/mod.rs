pub mod grid;
pub mod load;
pub mod material;
pub mod section;
pub mod templates;

pub use grid::{GridLine, GridSystem};
pub use load::{
    JointLoad, LoadCombination, LoadDirection, LoadPattern, LoadPatternType,
    MemberDistributedLoad, TrapezoidalStation,
};
pub use material::SteelMaterial;
pub use section::{SectionProperties, SectionShape, SteelSection};

use serde::{Deserialize, Serialize};

/// Translational and rotational boundary restraints at a joint (`true` = restrained).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct Restraint {
    pub ux: bool,
    pub uy: bool,
    pub uz: bool,
    pub rx: bool,
    pub ry: bool,
    pub rz: bool,
}

impl Restraint {
    pub fn fixed() -> Self {
        Self {
            ux: true,
            uy: true,
            uz: true,
            rx: true,
            ry: true,
            rz: true,
        }
    }

    pub fn pinned() -> Self {
        Self {
            ux: true,
            uy: true,
            uz: true,
            rx: false,
            ry: false,
            rz: false,
        }
    }

    pub fn roller_z() -> Self {
        Self {
            ux: false,
            uy: false,
            uz: true,
            rx: false,
            ry: false,
            rz: false,
        }
    }

    pub fn free() -> Self {
        Self::default()
    }

    pub fn as_array(&self) -> [bool; 6] {
        [self.ux, self.uy, self.uz, self.rx, self.ry, self.rz]
    }

    pub fn restrained_count(&self) -> usize {
        self.as_array().into_iter().filter(|r| *r).count()
    }
}

/// 3D structural node defined in global coordinates (`m`, `+Z` upward).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Joint {
    pub id: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub restraint: Restraint,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MemberRole {
    Column,
    PrimaryBeam,
    SecondaryBeam,
    Brace,
}

/// 2-node 3D Euler-Bernoulli frame element with rigid end connections.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Member {
    pub id: String,
    pub start_joint_id: String,
    pub end_joint_id: String,
    pub material_id: String,
    pub section_id: String,
    pub role: MemberRole,
    /// Cross-section roll angle about local axis 1 (radians).
    pub beta_rad: f64,
    /// Optional unbraced length `Lb` (m) for SNI 1729:2020 LTB checks.
    pub lb_m: Option<f64>,
}

/// Root aggregate for a STAR5000 structural model. Strictly SI units internally.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StructuralModel {
    pub schema_version: String,
    pub name: String,
    pub grid: GridSystem,
    pub materials: Vec<SteelMaterial>,
    pub sections: Vec<SteelSection>,
    pub joints: Vec<Joint>,
    pub members: Vec<Member>,
    pub load_patterns: Vec<LoadPattern>,
    pub joint_loads: Vec<JointLoad>,
    pub member_loads: Vec<MemberDistributedLoad>,
    pub combinations: Vec<LoadCombination>,
}

impl StructuralModel {
    pub fn find_joint(&self, id: &str) -> Option<&Joint> {
        self.joints.iter().find(|j| j.id == id)
    }

    pub fn find_material(&self, id: &str) -> Option<&SteelMaterial> {
        self.materials.iter().find(|m| m.id == id)
    }

    pub fn find_section(&self, id: &str) -> Option<&SteelSection> {
        self.sections.iter().find(|s| s.id == id)
    }

    pub fn find_member(&self, id: &str) -> Option<&Member> {
        self.members.iter().find(|m| m.id == id)
    }

    pub fn find_pattern(&self, id: &str) -> Option<&LoadPattern> {
        self.load_patterns.iter().find(|p| p.id == id)
    }
}
