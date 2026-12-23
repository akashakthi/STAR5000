> **Current workflow** — See [the feature audit](UX_AUDIT.md) for the revised scope. References below to the SNI design step and DCR reports describe the earlier design. The active desktop workflow now ends at Show Forces/Stresses and supports editable linear combinations.

# STAR5000 — Product Requirements Document (PRD)

**Product:** STAR5000 — *3D Steel Frame Analysis & SNI 1729:2020 Design Studio*  
**Version:** 1.0 (Pre-Implementation Master Concept)  
**Target Platform:** Windows 10/11 Desktop (64-bit, standalone offline `.exe` / `.msi`)  
**Project File Format:** `.star5` (JSON schema) | **Interchange:** `.s2k` (SAP2000 Text File)  
**UI Language:** 100% Full English  
**Visual Theme:** Light Clean Technical Studio (single light mode for v1.0)  
**Academic Context:** Final Replacement Assignment (UAS) — Steel Structure (*Struktur Baja*), Faculty of Engineering, UNISSULA  
**Lecturer:** Muhamad Rusli Ahyar, ST., M.Eng.  
**Submission Deadline:** January 22, 2027  

---

## 1. Executive Summary & Goals

**STAR5000** is a lightweight, offline desktop structural engineering application inspired by SAP2000's mechanics-first workflow and modern CAD workspace clarity. It enables civil engineering students and instructors to model 1-story to N-story 3D steel moment frames, perform exact Direct Stiffness Method (DSM) 6-DOF/node structural analysis using a native Rust engine, evaluate every beam and column against **SNI 1729:2020 (DFBK / LRFD)** provisions, inspect interactive 3D deformed shapes, internal force diagrams, and DCR heatmaps, and export `.s2k` text files directly into **SAP2000** for independent cross-validation.

### Primary Users
1. **Civil Engineering Students (Primary):** Need a guided, zero-confusion workflow to model steel frames, run SNI 1729:2020 checks, verify hand calculations, and prepare lab/UAS reports.
2. **Course Lecturers / Evaluators (Secondary):** Need transparent step-by-step formulas, clear assumptions, equilibrium verification, clean source code appendix, and fast side-by-side comparison against SAP2000.

---

## 2. UNISSULA UAS Rubric Alignment

STAR5000's architecture directly prioritizes the highest-weighted grading criteria:

| Rubric Criterion | Weight | How STAR5000 Addresses It |
| --- | ---: | --- |
| **Testing & Validation Methodology** | **40%** | Global equilibrium check ($\sum F = \sum R$, $\Delta = 0.00\%$), automated Rust `cargo test` benchmark suite, step-by-step SNI formula audit panel, and **Export `.s2k` to SAP2000** for `< 1%–5%` cross-check |
| **Case Study Scope** | **20%** | Scales beyond the minimum 1-story portal (2 columns + 1 beam) to **arbitrary multi-bay, multi-story 3D steel frames** (reference model: 2×2 bays, 4 stories = 45 joints, 84+ members) |
| **Minimum Output Completeness** | **20%** | Full axial ($N$), shear ($V_2, V_3$), torsion ($T$), bending ($M_2, M_3$) internal forces, beam flexure & shear checks, column compression & $P+M_x+M_y$ interaction, DCR & SAFE/FAIL status |
| **Report Completeness (Ch. I–VI)** | **10%** | Structured calculation report export (PDF/Excel), clear flowchart & algorithm docs, embedded screenshot/demo readiness (3–5 min demo flow) |
| **Source Code Completeness** | **10%** | Clean modular Rust solver (`src-tauri/src/engine/`) + TypeScript UI (`src/`) suitable for complete appendix archival |

---

## 3. Architecture & Locked Tech Stack

**100% local, offline-capable Windows build — end users double-click `STAR5000.exe` without installing Node.js, Rust, or Python.**

```text
┌────────────────────────────────────────────────────────────────┐
│  FRONTEND — React 18/19 + TypeScript + Tailwind CSS v4         │
│  • Atomic L1–L5 Light Clean Technical UI (Archy/Revallo feel)  │
│  • 5-Step Guided Workflow Stepper + Floating Model Explorer    │
│  • Three.js (@react-three/fiber) WebGL2 3D/2D Viewport         │
│    (Extruded WF/H profiles, ViewCube, Ortho Split, Hermite     │
│     animated deformed shape, filled M/V/N ribbons, DCR map)    │
└──────────────────────────┬─────────────────────────────────────┘
                           │ Tauri v2 IPC (< 1 ms in-memory JSON)
┌──────────────────────────▼─────────────────────────────────────┐
│  NATIVE BACKEND & CORE ENGINE — Rust (Tauri v2 + nalgebra)     │
│  • engine/dsm.rs        6-DOF/node 3D DSM, LU partial pivoting │
│  • engine/sni1729.rs    Ch. E3, F2/F3, G2, H1-1, B1/B2, Drift  │
│  • engine/sections.rs   WF, H-Beam, RHS/SHS, CHS, C, L catalog │
│  • engine/preflight.rs  Stability, support & input diagnostics │
│  • io/project.rs        Save/Load .star5 JSON project files    │
│  • io/s2k_export.rs     SAP2000 .s2k table interchange export  │
│  • io/report.rs         PDF & Excel calculation report export  │
└────────────────────────────────────────────────────────────────┘
```

### Packaging Targets
- **Portable Binary:** `STAR5000.exe` (~10–18 MB, WebView2 system runtime)
- **Windows Installer:** `STAR5000_Setup.exe` / `.msi` (bundles offline WebView2 bootstrapper check)
- **Zero External CDN Dependencies:** All fonts (`Inter`, `JetBrains Mono`), icons, and Three.js assets bundled locally.

---

## 4. Reference Model (Baseline Verification Case)

Used consistently across all UI mockups, automated tests, and documentation:
- **X Grid System (2 bays):** Grid `1` = `0.0 m`, Grid `2` = `7.0 m`, Grid `3` = `14.0 m`
- **Y Grid System (2 bays):** Grid `A` = `0.0 m`, Grid `B` = `5.0 m`, Grid `C` = `10.0 m`
- **Z Grid System (4 stories):** `Z1` = `0.0 m`, `Z2` = `4.2 m`, `Z3` = `8.4 m`, `Z4` = `12.6 m`, `Z5` = `16.8 m`
- **Supports:** Fixed restraints (`Ux, Uy, Uz, Rx, Ry, Rz = Fixed`) at all 9 base joints (`Z = 0.0 m`); configurable per joint (Fixed / Pinned / Roller / Custom).
- **Material (`BJ 41`):** $F_y = 250\text{ MPa}$, $F_u = 410\text{ MPa}$, $E = 200{,}000\text{ MPa}$, $\nu = 0.30$, $G = 76{,}923\text{ MPa}$, $\gamma = 78.5\text{ kN/m}^3$.
- **Sections:**
  - Columns: `H 250×250×9×14`
  - Primary Beams (Girders): `WF 300×150×6.5×9`
  - Secondary Beams: `WF 200×100×5.5×8`
- **Load Patterns:** `DEAD` (self-weight multiplier = `1.0`), `LIVE`, `SDL`, `WIND X`, `WIND Y`.
- **Load Combinations (SNI 1727:2020 / DFBK):**
  - `1.4D`
  - `1.2D + 1.6L`
  - `1.2D + 1.0L + 1.0Wx`
  - `1.2D + 1.0L + 1.0Wy`
  - `ENVELOPE` (max/min governing across all active combos)

---

## 5. UX Anti-Confusion Architecture

To eliminate SAP2000's steep learning curve while preserving full power:
1. **5-Step Guided Workflow Stepper (Top Bar):** `1 Grid` → `2 Sections` → `3 Loads` → `4 Analyze` → `5 SNI Check`. Displays live completion status (`✓`, active highlight, warning dot). Users can still jump freely via the left **Model Explorer**.
2. **Project Hub & Quick Start Templates:** First launch offers instant 1-click starters: *1-Story Portal (UAS Minimum)*, *4-Story 3D Steel Building (Reference)*, *2D Portal Frame*, *Blank Grid*, or *Import `.s2k`*.
3. **Inline Property Inspector (No Nested Popups):** Clicking any beam/column/joint reveals geometry, section diagram, material, bracing ($L_b$), assigned loads, and governing DCR in the right floating panel without blocking the 3D viewport. Full modals are reserved for tabular editors (*Define Grid*, *Material Data*, *Add Steel Section*, *Distributed/Trapezoidal Loads*).
4. **Pre-Flight Diagnostics (Plain English):** Before solving, Rust verifies base restraints, section/material assignments, positive lengths, and non-singular connectivity — offering 1-click recovery CTAs (e.g., *Auto-Assign Fixed Supports*).
5. **Global Unit Switcher:** Instant toggle in status bar (`kN, m, C` ↔ `N, mm, C`) with tabular monospace numerals (`JetBrains Mono`).

---

## 6. Functional Requirements (`FR-01` – `FR-20`)

| ID | Category | Requirement | Priority |
| --- | --- | --- | :---: |
| `FR-01` | Project | Create, open, save, save-as `.star5` project files with recent projects grid & thumbnail cache | P0 |
| `FR-02` | Templates | 1-click templates: 1-Story UAS Portal, 4-Story 3D Frame, 2D Portal, Blank Grid | P0 |
| `FR-03` | Geometry | Define X/Y/Z Grid System (`Ordinates` or `Spacing` mode), arbitrary bay & story counts/heights, Quick Story Generator, live 2D mini-preview & grid bubbles | P0 |
| `FR-04` | Modeling | Interactive draw/edit/delete of joints, columns, primary/secondary beams, and optional slab/area load indicators; assign Fixed/Pinned/Roller supports | P0 |
| `FR-05` | Material | Material manager with SNI steel presets (`BJ 34, BJ 37, BJ 41, BJ 50, BJ 55`) + ASTM `A992`, editable $F_y, F_u, F_{ye}, F_{ue}, E, \nu, \gamma$, display color | P0 |
| `FR-06` | Sections | Visual steel profile picker supporting **I / Wide Flange (WF)**, **H-Beam**, **Hollow RHS/SHS**, **Pipe CHS**, **Channel (C)**, **Angle (L)** with catalog + custom dimensions & automatic section property calculation ($A, I_x, I_y, S_x, Z_x, r_x, r_y, J, C_w$) | P0 |
| `FR-07` | Loads | Load patterns (`DEAD, LIVE, SDL, WIND X, WIND Y`), automatic self-weight for beams **and** columns, uniform distributed loads (`kN/m`), 4-station **trapezoidal loads** (relative or absolute), point/joint loads, Add/Replace/Delete modes | P0 |
| `FR-08` | Combos | Editable DFBK load combinations + automatic `ENVELOPE` evaluation | P0 |
| `FR-09` | Views | Instant camera switcher + **Unity/Roblox/Unreal-style Corner 3D Axis Gizmo** (`+X` Red → `Side X (Y-Z)`, `+Y` Green → `Side Y (X-Z)`, `+Z` Blue → `Top (X-Y)` + opposite handles, `Persp ⇄ Ortho` toggle, **Hold & Drag free manual orbit**), **Story Elevation Stepper (`▲▼`)**, **Mini Plan Inset**, and **Split View (2D + 3D)** | P0 |
| `FR-10` | Rendering | Toggle between Line/Wireframe and **Extruded 3D Steel Profiles** color-coded by role (Column Green, Primary Beam Blue, Secondary Beam Amber, Optional Slab Red translucent) + grid bubbles + member labels | P0 |
| `FR-11` | Solver | 3D Direct Stiffness Method (6 DOF/node, $12\times12$ local stiffness → global assembly) using Rust `nalgebra` **LU decomposition with partial pivoting**, producing exact displacements & member end forces ($N, V_2, V_3, T, M_2, M_3$) | P0 |
| `FR-12` | Pre-Flight | Pre-analysis stability & input validation checking missing restraints, zero lengths, disconnected sub-frames, and negative dimensions with one-click auto-fix | P0 |
| `FR-13` | Deform | 3D curved Hermite cubic deformed shape + dashed undeformed ghost wireframe, Play/Pause animation toggle, Scale Factor slider, and max displacement ($\delta_{\max}$, drift ratio) readout | P0 |
| `FR-14` | Diagrams | 3D filled & unfilled internal force diagrams (`M3-3`, `M2-2`, `V2-2`, `V3-3`, `Axial N`, `Torsion T`) with distinct positive/negative tint, `Show Values` toggle, billboard peak callouts, and interactive tabular summary | P0 |
| `FR-15` | SNI Design | **SNI 1729:2020 DFBK** checks: Beam Flexure (Ch. F2/F3 — yielding, LTB, FLB with configurable $C_b$ & $L_b$), Beam Shear (Ch. G2), Column Compression (Ch. E3 — flexural buckling with auto $K_x, K_y$), Column Biaxial Interaction $P+M_x+M_y$ (Ch. H1-1 with proper $B_1$ and $B_2$ amplification separating $M_{nt}$/$M_{lt}$), and Serviceability Deflection/Drift | P0 |
| `FR-16` | DCR Map | 3D color-coded DCR heatmap (`< 0.50` Blue, `0.50–0.85` Green SAFE, `0.85–1.00` Amber NEAR LIMIT, `> 1.00` Red FAIL) with legend & critical member auto-highlight | P0 |
| `FR-17` | Step Calc | Clicking any member opens step-by-step SNI 1729:2020 equations showing intermediate parameters ($L_p, L_r, r_{ts}, F_e, \lambda, \phi M_n, \phi V_n, \phi P_n$, governing equation & clause ref) | P0 |
| `FR-18` | Validation | Global equilibrium check comparing applied total loads ($\sum F_X, \sum F_Y, \sum F_Z$) against support reactions ($\sum R_X, \sum R_Y, \sum R_Z$) with `% difference` PASS/FAIL badge per combo | P0 |
| `FR-19` | SAP2000 | **Export `.s2k` (SAP2000 Text File)** generating valid coordinate, material, frame section, connectivity, restraint, load pattern, assignment, and combo tables; basic **Import `.s2k`** for roundtrip testing | P1 |
| `FR-20` | Reports | Export structured calculation report to **PDF** (summary + diagrams + step-by-step governing checks) and **Excel (`.xlsx`)** (joint displacements, frame forces, DCR tables, equilibrium sheet) | P1 |

---

## 7. Non-Functional Requirements

- **Performance:** Solve 4-story 2×2 bay (270 DOF) in `< 15 ms` (Rust release build); 60 FPS WebGL2 viewport orbit/pan up to 1,000 frame members on integrated GPUs.
- **Portability & Offline:** Zero network calls required; single `.exe` / `.msi` installer `< 20 MB`.
- **Precision:** `f64` double-precision solver internally; formatted display with configurable unit conversion (`kN, m, C` ↔ `N, mm, C`).
- **Accessibility:** WCAG AA contrast (`≥ 4.5:1` body text, `≥ 3:1` large text/UI strokes), full keyboard shortcuts (`Ctrl+S`, `Ctrl+O`, `F5` Run Analysis, `1/2/3/4` view presets, `Esc` cancel), `prefers-reduced-motion` support for 3D animations.
- **Reliability:** Zero silent failures; structured error banners with actionable recovery.

---

## 8. Engineering Assumptions & V1.0 Limitations

- Frame connections are rigid moment connections (configurable moment release pin ends marked P1/post-MVP).
- Steel sections computed using exact nominal plate dimensions (fillet root area optional toggle; default nominal straight-web formula documented clearly to align with SAP2000 comparisons).
- Elastic first-order DSM analysis with SNI 1729:2020 Appendix 8 approximate second-order amplification ($B_1, B_2$); **Direct Analysis Method (Ch. C)** and seismic response spectrum / nonlinear P-Delta marked as v2.0 roadmap.
- Slab/area elements act as load-distribution overlays (one-way / two-way tributary transfer to beams) rather than full finite-element shell meshing in v1.0.
- Base plate, anchor bolt, and bolted/welded connection design are out of scope for v1.0.

---

## 9. Validation & Acceptance Criteria

1. **Equilibrium Accuracy:** Global reaction sum matches total factored applied loads within `< 0.01%` on every load combination.
2. **SAP2000 Cross-Validation:** Identical `.s2k`-exported 1-story and 4-story models produce joint displacements and peak $N, V, M$ forces within **`< 5%` (target `< 1%`)** of SAP2000 v25 under identical assumptions (same $E, G, \nu$, self-weight, rigid joints, no diaphragm).
3. **Manual Verification:** Beam flexure ($\phi M_n$), shear ($\phi V_n$), column compression ($\phi P_n$), and H1-1 interaction ratios match hand-calculated SNI 1729:2020 examples within `< 0.5%`.
4. **DCR Rule:** `DCR ≤ 1.000` labeled `SAFE` (`< 0.85` emerald, `0.85–1.00` amber `NEAR LIMIT`); `DCR > 1.000` labeled `FAIL`.
5. **Offline Standalone Build:** Built `STAR5000.exe` launches cleanly on a fresh Windows 10/11 PC with no developer toolchains installed.
