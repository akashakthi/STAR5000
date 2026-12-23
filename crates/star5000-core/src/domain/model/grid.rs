use serde::{Deserialize, Serialize};

/// Single labeled coordinate plane along an axis (`m`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GridLine {
    pub label: String,
    pub ordinate_m: f64,
}

/// Orthogonal 3D building grid system (`+Z` upward).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GridSystem {
    pub x: Vec<GridLine>,
    pub y: Vec<GridLine>,
    pub z: Vec<GridLine>,
}

impl GridSystem {
    /// Builds a grid system from bay spacings in X/Y and story heights in Z (`m`).
    pub fn from_spacings(x_spacings: &[f64], y_spacings: &[f64], z_heights: &[f64]) -> Self {
        let mut x = vec![GridLine {
            label: "1".to_string(),
            ordinate_m: 0.0,
        }];
        let mut acc = 0.0;
        for (i, s) in x_spacings.iter().enumerate() {
            acc += *s;
            x.push(GridLine {
                label: (i + 2).to_string(),
                ordinate_m: acc,
            });
        }

        let mut y = vec![GridLine {
            label: "A".to_string(),
            ordinate_m: 0.0,
        }];
        let mut acc_y = 0.0;
        for (i, s) in y_spacings.iter().enumerate() {
            acc_y += *s;
            let ch = (b'B' + (i as u8 % 25)) as char;
            let label = if i < 25 {
                ch.to_string()
            } else {
                format!("Y{}", i + 2)
            };
            y.push(GridLine {
                label,
                ordinate_m: acc_y,
            });
        }

        let mut z = vec![GridLine {
            label: "Z1".to_string(),
            ordinate_m: 0.0,
        }];
        let mut acc_z = 0.0;
        for (i, h) in z_heights.iter().enumerate() {
            acc_z += *h;
            z.push(GridLine {
                label: format!("Z{}", i + 2),
                ordinate_m: acc_z,
            });
        }

        Self { x, y, z }
    }
}
