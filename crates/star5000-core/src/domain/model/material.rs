use serde::{Deserialize, Serialize};

/// Structural steel material defined strictly in SI base units (`Pa`, `N/m^3`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SteelMaterial {
    pub id: String,
    pub name: String,
    /// Minimum yield stress `Fy` (Pa).
    pub fy_pa: f64,
    /// Minimum tensile strength `Fu` (Pa).
    pub fu_pa: f64,
    /// Young's modulus `E` (Pa).
    pub e_pa: f64,
    /// Poisson's ratio `nu` (dimensionless).
    pub nu: f64,
    /// Unit weight `gamma` (N/m^3).
    pub gamma_n_m3: f64,
    /// Display color used by the 3D viewport and UI badges.
    pub color_hex: String,
}

impl SteelMaterial {
    pub fn new(
        id: impl Into<String>,
        name: impl Into<String>,
        fy_mpa: f64,
        fu_mpa: f64,
        e_mpa: f64,
        nu: f64,
        gamma_kn_m3: f64,
        color_hex: impl Into<String>,
    ) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            fy_pa: fy_mpa * 1.0e6,
            fu_pa: fu_mpa * 1.0e6,
            e_pa: e_mpa * 1.0e6,
            nu,
            gamma_n_m3: gamma_kn_m3 * 1.0e3,
            color_hex: color_hex.into(),
        }
    }

    /// Isotropic shear modulus `G = E / (2 * (1 + nu))` (Pa).
    pub fn shear_modulus_pa(&self) -> f64 {
        self.e_pa / (2.0 * (1.0 + self.nu))
    }

    pub fn bj34() -> Self {
        Self::new("MAT-BJ34", "BJ 34", 210.0, 340.0, 200_000.0, 0.30, 78.5, "#64748B")
    }

    pub fn bj37() -> Self {
        Self::new("MAT-BJ37", "BJ 37", 240.0, 370.0, 200_000.0, 0.30, 78.5, "#3B82F6")
    }

    pub fn bj41() -> Self {
        Self::new("MAT-BJ41", "BJ 41", 250.0, 410.0, 200_000.0, 0.30, 78.5, "#2563EB")
    }

    pub fn bj50() -> Self {
        Self::new("MAT-BJ50", "BJ 50", 290.0, 500.0, 200_000.0, 0.30, 78.5, "#059669")
    }

    pub fn bj55() -> Self {
        Self::new("MAT-BJ55", "BJ 55", 410.0, 550.0, 200_000.0, 0.30, 78.5, "#7C3AED")
    }

    pub fn astm_a992() -> Self {
        Self::new("MAT-A992", "ASTM A992", 345.0, 450.0, 200_000.0, 0.30, 78.5, "#0EA5E9")
    }

    /// Standard SNI 1729:2020 and ASTM steel grade presets.
    pub fn presets() -> Vec<Self> {
        vec![
            Self::bj34(),
            Self::bj37(),
            Self::bj41(),
            Self::bj50(),
            Self::bj55(),
            Self::astm_a992(),
        ]
    }
}
