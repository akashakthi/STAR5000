use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

/// Nominal steel cross-section geometry stored strictly in SI meters (`m`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SectionShape {
    /// Rolled or built-up doubly symmetric I / Wide Flange (`WF`) or H-Beam section.
    WideFlange {
        /// Overall depth `d` (m).
        d: f64,
        /// Flange width `bf` (m).
        bf: f64,
        /// Web thickness `tw` (m).
        tw: f64,
        /// Flange thickness `tf` (m).
        tf: f64,
        /// Root fillet radius `r` (m), used for clear web height `h = d - 2*tf - 2*r`.
        r: f64,
    },
    /// Rectangular or square hollow structural section (`RHS` / `SHS`).
    HollowRect {
        /// Outside depth `d` (m).
        d: f64,
        /// Outside width `b` (m).
        b: f64,
        /// Uniform wall thickness `t` (m).
        t: f64,
    },
    /// Circular hollow structural pipe (`CHS`).
    Pipe {
        /// Outside diameter `d` (m).
        d: f64,
        /// Wall thickness `t` (m).
        t: f64,
    },
    /// Singly symmetric channel (`C`) section (bent about strong axis X-X / local 3-3).
    Channel {
        /// Overall depth `d` (m).
        d: f64,
        /// Flange width `bf` (m).
        bf: f64,
        /// Web thickness `tw` (m).
        tw: f64,
        /// Flange thickness `tf` (m).
        tf: f64,
    },
    /// Equal or unequal leg angle (`L`) section (referenced to principal centroidal X/Y axes).
    Angle {
        /// Vertical leg length `d` (m).
        d: f64,
        /// Horizontal leg length `b` (m).
        b: f64,
        /// Uniform leg thickness `t` (m).
        t: f64,
    },
}

/// Derived geometric section properties in SI units (`m^2`, `m^3`, `m^4`, `m^6`, `m`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SectionProperties {
    pub area: f64,
    pub ix: f64,
    pub iy: f64,
    pub sx: f64,
    pub sy: f64,
    pub zx: f64,
    pub zy: f64,
    pub rx: f64,
    pub ry: f64,
    pub j: f64,
    pub cw: f64,
    pub ho: f64,
    pub h_web: f64,
}

impl SectionShape {
    /// Computes nominal analytical section properties in SI units (`m`).
    pub fn compute_properties(&self) -> SectionProperties {
        match *self {
            SectionShape::WideFlange { d, bf, tw, tf, r } => {
                let hw = (d - 2.0 * tf).max(0.0);
                let area = 2.0 * bf * tf + hw * tw;
                let ix = (bf * d.powi(3) - (bf - tw) * hw.powi(3)) / 12.0;
                let iy = (2.0 * tf * bf.powi(3) + hw * tw.powi(3)) / 12.0;
                let ho = (d - tf).max(0.0);
                let h_web = (hw - 2.0 * r).max(0.0);
                let sx = if d > 0.0 { 2.0 * ix / d } else { 0.0 };
                let sy = if bf > 0.0 { 2.0 * iy / bf } else { 0.0 };
                let zx = bf * tf * ho + tw * hw * hw / 4.0;
                let zy = tf * bf * bf / 2.0 + hw * tw * tw / 4.0;
                let j = (2.0 * bf * tf.powi(3) + (d - tf) * tw.powi(3)) / 3.0;
                let cw = iy * ho * ho / 4.0;
                let rx = if area > 0.0 { (ix / area).sqrt() } else { 0.0 };
                let ry = if area > 0.0 { (iy / area).sqrt() } else { 0.0 };
                SectionProperties {
                    area,
                    ix,
                    iy,
                    sx,
                    sy,
                    zx,
                    zy,
                    rx,
                    ry,
                    j,
                    cw,
                    ho,
                    h_web,
                }
            }
            SectionShape::HollowRect { d, b, t } => {
                let di = (d - 2.0 * t).max(0.0);
                let bi = (b - 2.0 * t).max(0.0);
                let area = b * d - bi * di;
                let ix = (b * d.powi(3) - bi * di.powi(3)) / 12.0;
                let iy = (d * b.powi(3) - di * bi.powi(3)) / 12.0;
                let sx = if d > 0.0 { 2.0 * ix / d } else { 0.0 };
                let sy = if b > 0.0 { 2.0 * iy / b } else { 0.0 };
                let zx = (b * d * d - bi * di * di) / 4.0;
                let zy = (d * b * b - di * bi * bi) / 4.0;
                let am = (b - t).max(0.0) * (d - t).max(0.0);
                let perim = 2.0 * ((b - t).max(0.0) + (d - t).max(0.0));
                // Bredt's formula for thin-walled closed rectangular torsion.
                let j = if perim > 0.0 {
                    4.0 * am * am * t / perim
                } else {
                    0.0
                };
                let rx = if area > 0.0 { (ix / area).sqrt() } else { 0.0 };
                let ry = if area > 0.0 { (iy / area).sqrt() } else { 0.0 };
                SectionProperties {
                    area,
                    ix,
                    iy,
                    sx,
                    sy,
                    zx,
                    zy,
                    rx,
                    ry,
                    j,
                    cw: 0.0,
                    ho: (d - t).max(0.0),
                    h_web: di,
                }
            }
            SectionShape::Pipe { d, t } => {
                let di = (d - 2.0 * t).max(0.0);
                let area = PI * (d * d - di * di) / 4.0;
                let ix = PI * (d.powi(4) - di.powi(4)) / 64.0;
                let iy = ix;
                let sx = if d > 0.0 { 2.0 * ix / d } else { 0.0 };
                let sy = sx;
                let zx = (d.powi(3) - di.powi(3)) / 6.0;
                let zy = zx;
                let j = 2.0 * ix;
                let rx = if area > 0.0 { (ix / area).sqrt() } else { 0.0 };
                let ry = rx;
                SectionProperties {
                    area,
                    ix,
                    iy,
                    sx,
                    sy,
                    zx,
                    zy,
                    rx,
                    ry,
                    j,
                    cw: 0.0,
                    ho: (d - t).max(0.0),
                    h_web: di,
                }
            }
            SectionShape::Channel { d, bf, tw, tf } => {
                let hw = (d - 2.0 * tf).max(0.0);
                let area = 2.0 * bf * tf + hw * tw;
                let ix = (bf * d.powi(3) - (bf - tw) * hw.powi(3)) / 12.0;
                let x_bar = if area > 0.0 {
                    (2.0 * bf * tf * (bf / 2.0) + hw * tw * (tw / 2.0)) / area
                } else {
                    0.0
                };
                let iy = 2.0 * (tf * bf.powi(3) / 12.0 + bf * tf * (bf / 2.0 - x_bar).powi(2))
                    + (hw * tw.powi(3) / 12.0 + hw * tw * (x_bar - tw / 2.0).powi(2));
                let ho = (d - tf).max(0.0);
                let sx = if d > 0.0 { 2.0 * ix / d } else { 0.0 };
                let c_max_y = x_bar.max((bf - x_bar).max(0.0));
                let sy = if c_max_y > 0.0 { iy / c_max_y } else { 0.0 };
                let zx = bf * tf * ho + tw * hw * hw / 4.0;
                // Equal-area axis for Zy (falls inside web or flange depending on area split).
                let zy = {
                    let half = area / 2.0;
                    let web_area = d * tw;
                    if half <= web_area {
                        let x_p = half / d.max(1e-12);
                        d * tw * ((tw / 2.0 - x_p).abs() + x_p * x_p / tw.max(1e-12))
                            + 2.0 * tf * (bf - tw).max(0.0) * ((bf + tw) / 2.0 - x_p).abs()
                    } else {
                        let rem = half - web_area;
                        let x_p = tw + rem / (2.0 * tf).max(1e-12);
                        web_area * (x_p - tw / 2.0)
                            + 2.0 * tf * (x_p - tw).max(0.0) * (x_p - tw) / 2.0
                            + 2.0 * tf * (bf - x_p).max(0.0) * (bf - x_p) / 2.0
                    }
                };
                let j = (2.0 * bf * tf.powi(3) + (d - tf) * tw.powi(3)) / 3.0;
                let b_m = (bf - tw / 2.0).max(0.0);
                let cw = if ho > 0.0 {
                    tf * ho * ho * b_m.powi(3) * (3.0 * b_m * tf + 2.0 * ho * tw)
                        / (12.0 * (6.0 * b_m * tf + ho * tw).max(1e-12))
                } else {
                    0.0
                };
                let rx = if area > 0.0 { (ix / area).sqrt() } else { 0.0 };
                let ry = if area > 0.0 { (iy / area).sqrt() } else { 0.0 };
                SectionProperties {
                    area,
                    ix,
                    iy,
                    sx,
                    sy,
                    zx,
                    zy,
                    rx,
                    ry,
                    j,
                    cw,
                    ho,
                    h_web: hw,
                }
            }
            SectionShape::Angle { d, b, t } => {
                // Decompose into vertical leg (t x d) and remaining horizontal leg ((b - t) x t).
                let b_rem = (b - t).max(0.0);
                let a1 = d * t;
                let a2 = b_rem * t;
                let area = a1 + a2;
                let x_bar = if area > 0.0 {
                    (a1 * (t / 2.0) + a2 * (t + b_rem / 2.0)) / area
                } else {
                    0.0
                };
                let y_bar = if area > 0.0 {
                    (a1 * (d / 2.0) + a2 * (t / 2.0)) / area
                } else {
                    0.0
                };
                let ix = (t * d.powi(3) / 12.0 + a1 * (d / 2.0 - y_bar).powi(2))
                    + (b_rem * t.powi(3) / 12.0 + a2 * (y_bar - t / 2.0).powi(2));
                let iy = (d * t.powi(3) / 12.0 + a1 * (x_bar - t / 2.0).powi(2))
                    + (t * b_rem.powi(3) / 12.0 + a2 * (t + b_rem / 2.0 - x_bar).powi(2));
                let c_x = y_bar.max((d - y_bar).max(0.0));
                let c_y = x_bar.max((b - x_bar).max(0.0));
                let sx = if c_x > 0.0 { ix / c_x } else { 0.0 };
                let sy = if c_y > 0.0 { iy / c_y } else { 0.0 };
                // Plastic modulus via equal-area horizontal/vertical axes.
                let half = area / 2.0;
                let zx = if half <= b * t {
                    let y_p = half / b.max(1e-12);
                    b * y_p * y_p / 2.0
                        + b * (t - y_p).max(0.0) * (t - y_p) / 2.0
                        + (d - t).max(0.0) * t * ((d + t) / 2.0 - y_p)
                } else {
                    let y_p = t + (half - b * t) / t.max(1e-12);
                    b * t * (y_p - t / 2.0)
                        + t * (y_p - t).max(0.0).powi(2) / 2.0
                        + t * (d - y_p).max(0.0).powi(2) / 2.0
                };
                let zy = if half <= d * t {
                    let x_p = half / d.max(1e-12);
                    d * x_p * x_p / 2.0
                        + d * (t - x_p).max(0.0) * (t - x_p) / 2.0
                        + (b - t).max(0.0) * t * ((b + t) / 2.0 - x_p)
                } else {
                    let x_p = t + (half - d * t) / t.max(1e-12);
                    d * t * (x_p - t / 2.0)
                        + t * (x_p - t).max(0.0).powi(2) / 2.0
                        + t * (b - x_p).max(0.0).powi(2) / 2.0
                };
                let j = ((d + b - t).max(0.0)) * t.powi(3) / 3.0;
                let rx = if area > 0.0 { (ix / area).sqrt() } else { 0.0 };
                let ry = if area > 0.0 { (iy / area).sqrt() } else { 0.0 };
                SectionProperties {
                    area,
                    ix,
                    iy,
                    sx,
                    sy,
                    zx,
                    zy,
                    rx,
                    ry,
                    j,
                    cw: 0.0,
                    ho: (d - t).max(0.0),
                    h_web: (d - t).max(0.0),
                }
            }
        }
    }
}

/// Named steel frame section pairing its geometry with precomputed SI properties.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SteelSection {
    pub id: String,
    pub name: String,
    pub shape: SectionShape,
    pub props: SectionProperties,
}

impl SteelSection {
    pub fn new(id: impl Into<String>, name: impl Into<String>, shape: SectionShape) -> Self {
        let props = shape.compute_properties();
        Self {
            id: id.into(),
            name: name.into(),
            shape,
            props,
        }
    }

    /// Convenience constructor for nominal WF / H-Beam dimensions in millimeters (`mm`).
    pub fn wide_flange_mm(
        id: impl Into<String>,
        name: impl Into<String>,
        d_mm: f64,
        bf_mm: f64,
        tw_mm: f64,
        tf_mm: f64,
        r_mm: f64,
    ) -> Self {
        Self::new(
            id,
            name,
            SectionShape::WideFlange {
                d: d_mm * 1.0e-3,
                bf: bf_mm * 1.0e-3,
                tw: tw_mm * 1.0e-3,
                tf: tf_mm * 1.0e-3,
                r: r_mm * 1.0e-3,
            },
        )
    }

    pub fn wf_150x75() -> Self {
        Self::wide_flange_mm("SEC-WF150", "WF 150x75x5x7", 150.0, 75.0, 5.0, 7.0, 8.0)
    }

    pub fn wf_200x100() -> Self {
        Self::wide_flange_mm("SEC-WF200", "WF 200x100x5.5x8", 200.0, 100.0, 5.5, 8.0, 11.0)
    }

    pub fn wf_250x125() -> Self {
        Self::wide_flange_mm("SEC-WF250", "WF 250x125x6x9", 250.0, 125.0, 6.0, 9.0, 12.0)
    }

    pub fn wf_300x150() -> Self {
        Self::wide_flange_mm("SEC-WF300", "WF 300x150x6.5x9", 300.0, 150.0, 6.5, 9.0, 13.0)
    }

    pub fn wf_350x175() -> Self {
        Self::wide_flange_mm("SEC-WF350", "WF 350x175x7x11", 350.0, 175.0, 7.0, 11.0, 14.0)
    }

    pub fn wf_400x200() -> Self {
        Self::wide_flange_mm("SEC-WF400", "WF 400x200x8x13", 400.0, 200.0, 8.0, 13.0, 16.0)
    }

    pub fn h_200x200() -> Self {
        Self::wide_flange_mm("SEC-H200", "H 200x200x8x12", 200.0, 200.0, 8.0, 12.0, 13.0)
    }

    pub fn h_250x250() -> Self {
        Self::wide_flange_mm("SEC-H250", "H 250x250x9x14", 250.0, 250.0, 9.0, 14.0, 16.0)
    }

    pub fn h_300x300() -> Self {
        Self::wide_flange_mm("SEC-H300", "H 300x300x10x15", 300.0, 300.0, 10.0, 15.0, 18.0)
    }

    /// Standard SNI/JIS steel profile catalog presets matching the STAR5000 baseline.
    pub fn catalog_presets() -> Vec<Self> {
        vec![
            Self::wf_150x75(),
            Self::wf_200x100(),
            Self::wf_250x125(),
            Self::wf_300x150(),
            Self::wf_350x175(),
            Self::wf_400x200(),
            Self::h_200x200(),
            Self::h_250x250(),
            Self::h_300x300(),
        ]
    }
}
