use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LoadPatternType {
    Dead,
    Live,
    SuperDead,
    WindX,
    WindY,
    Seismic,
    Other,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LoadPattern {
    pub id: String,
    pub name: String,
    pub kind: LoadPatternType,
    /// Factor applied to member self-weight (`0, 0, -gamma * A`) in this pattern.
    pub self_weight_multiplier: f64,
}

/// Concentrated nodal load in global coordinates (`N`, `N*m`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct JointLoad {
    pub joint_id: String,
    pub pattern_id: String,
    pub fx: f64,
    pub fy: f64,
    pub fz: f64,
    pub mx: f64,
    pub my: f64,
    pub mz: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LoadDirection {
    GlobalX,
    GlobalY,
    GlobalZ,
    Local1,
    Local2,
    Local3,
}

/// Linear station along a member (`0.0 <= rel_dist <= 1.0`) with intensity in `N/m`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TrapezoidalStation {
    pub rel_dist: f64,
    pub load_n_m: f64,
}

/// Uniform or piecewise-linear trapezoidal distributed load applied to a frame member (`N/m`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberDistributedLoad {
    pub member_id: String,
    pub pattern_id: String,
    pub direction: LoadDirection,
    pub stations: Vec<TrapezoidalStation>,
}

impl MemberDistributedLoad {
    /// Creates a full-span uniform distributed load (`N/m`).
    pub fn uniform(
        member_id: impl Into<String>,
        pattern_id: impl Into<String>,
        direction: LoadDirection,
        intensity_n_m: f64,
    ) -> Self {
        Self {
            member_id: member_id.into(),
            pattern_id: pattern_id.into(),
            direction,
            stations: vec![
                TrapezoidalStation {
                    rel_dist: 0.0,
                    load_n_m: intensity_n_m,
                },
                TrapezoidalStation {
                    rel_dist: 1.0,
                    load_n_m: intensity_n_m,
                },
            ],
        }
    }
}

/// Factored linear load combination (`pattern_id -> factor`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LoadCombination {
    pub id: String,
    pub name: String,
    pub factors: Vec<(String, f64)>,
}
