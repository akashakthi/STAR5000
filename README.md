# STAR5000 — 3D Steel Frame Analysis & SNI 1729:2020 Design Studio

<p align="center">
  <img src="https://img.shields.io/badge/Rust-1.80%2B-orange?style=flat-square&logo=rust&logoColor=white" alt="Rust 1.80+" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-19%20%2B%20TypeScript-3178C6?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-WebGL2-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js WebGL2" />
  <img src="https://img.shields.io/badge/Standard-SNI%201729%3A2020%20DFBK-1D4ED8?style=flat-square" alt="SNI 1729:2020 DFBK" />
  <img src="https://img.shields.io/badge/Tests-14%2F14%20passing-15803D?style=flat-square" alt="14/14 tests passing" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
</p>

**STAR5000** is an offline-first Windows desktop structural engineering application built with a pure Rust **6-DOF 3D Direct Stiffness Method (DSM)** and **SNI 1729:2020 (DFBK / LRFD)** design engine paired with an interactive **Three.js** 3D CAD workspace. Inspired by SAP2000's mechanics-first workflow and modern light technical studio ergonomics, STAR5000 enables civil engineering students and instructors to model 1-story to N-story steel moment frames, inspect live deformed shapes and internal force diagrams, cross-validate models via lossless `.s2k` interchange, and generate audit-ready `.xlsx` and `.pdf` calculation reports — all from a single standalone Windows executable with zero external runtime dependencies.

---

## Visual Showcase

| 4-Story 2×2 Bay Reference Frame | 1-Story UAS Steel Portal | 2-Bay Industrial Warehouse Frame |
| :---: | :---: | :---: |
| <img src="assets/renders/star5000_4story_steel.jpg" alt="4-Story 2x2 Bay Reference Steel Frame" width="280" /> | <img src="assets/renders/star5000_1story_portal.jpg" alt="1-Story UAS Steel Portal Frame" width="280" /> | <img src="assets/renders/star5000_warehouse_frame.jpg" alt="2-Bay Industrial Warehouse Steel Frame" width="280" /> |
| 45 joints · 84 members · 270 DOF · `1.644 ms` solve | 8 joints · 8 members · 4 combos · `0.219 ms` solve | 8 m × 6 m multi-bay steel frame starter template |

---

## Key Capabilities

### 6-DOF 3D Direct Stiffness Solver (`crates/star5000-core`)
- Exact 12×12 local stiffness formulation transformed with SAP2000 `+Z`-up local axes (`stiffness.rs`, `fem.rs`).
- 4-point Gauss-Legendre fixed-end force (FEQ) integration for uniform and arbitrary trapezoidal member loads, plus automatic beam **and** column self-weight.
- Single `nalgebra` LU decomposition with partial pivoting factorized once and reused across all load combinations.
- Automatic global equilibrium verification (`ΣF = ΣR`, tolerance `< 0.01%`) reported on every combination, plus Hermite cubic internal station evaluation (`forces.rs`, `equilibrium.rs`).
- Strictly SI-canonical (`N`, `m`, `Pa`, `rad`) inside `domain/` to eliminate mixed-unit calculation errors.

### SNI 1729:2020 (DFBK / LRFD) Design Engine
- **Flexure (`flexure.rs`):** Chapters F2, F3, F6, F7, F8, and F10 including all three lateral-torsional buckling (LTB) zones (`Lp`, `Lr`, yielding, inelastic LTB, elastic LTB).
- **Shear (`shear.rs`):** Chapter G2 for compact and slender webs with automatic `φv` and `Cv1` evaluation.
- **Compression (`compression.rs`):** Chapter E3 flexural buckling (`Fe`, `Fcr`, `φPn`) with governing slenderness ratio `KL/r`.
- **Interaction (`interaction.rs`):** Chapters H1-1a / H1-1b combined axial + biaxial bending with Appendix 8 second-order `B1` / `B2` amplification factors.
- **Serviceability (`serviceability.rs`):** Beam deflection check (`L/240`) and inter-story drift check (`H/400`).
- **Transparent Audit Trail:** Every member design result emits structured `CalculationStep` records displaying exact clauses, formulas, substitutions, and SAFE / NEAR LIMIT / FAIL status.

### Interactive 3D CAD Studio (`src/engine3d/`)
- Real-time extruded 3D steel cross-sections (`WF/I`, `H-Beam`, `RHS/SHS`, `CHS`, `C`, `L`) color-coded by structural role.
- **Corner 3D Axis Gizmo** (Unity/Roblox-style): clickable `+X` (Side X / Y-Z), `+Y` (Side Y / X-Z), and `+Z` (Top / X-Y) handles, `Persp ⇄ Ortho` toggle, and hold-and-drag free manual orbit.
- **Split Orthographic 2-Pane View** for simultaneous 3D and orthographic inspection.
- Animated Hermite deformed shape, filled 3D internal force ribbons (`M3-3`, `M2-2`, `V2-2`, `V3-3`, `N`, `T`), DCR heatmap overlay, and collapsible tabular results drawer.

### Guided Anti-Confusion UX
- **Project Hub** with 5 instant starter templates (`4-Story Reference`, `1-Story UAS Portal`, `2-Bay Warehouse`, `2D Moment Portal`, `Blank Grid`).
- **5-Step Guided Workflow Stepper** (`1 Grid` → `2 Sections` → `3 Loads` → `4 Analyze` → `5 SNI Check`) paired with an inline Property Inspector.
- **Pre-Flight Diagnostics** (`preflight.rs`) detecting missing restraints, zero-length members, disconnected subframes, duplicate IDs, and invalid references — with 1-click auto-fix for missing base supports.
- **50-Step Immutable Undo/Redo** (`Ctrl+Z` / `Ctrl+Y`) with automatic `OUTDATED` stale-result badges on edits, plus instant unit switching (`kN, m, C` ↔ `N, mm, C`).

### Interchange & Native Reporting
- **`.star5` Project Format:** Portable self-contained JSON with atomic `.tmp` → `rename` writes (`star5_repo.rs`).
- **SAP2000 v25 `.s2k` Interchange:** Lossless bidirectional text export/import across 13 core SAP2000 tables (`s2k.rs`).
- **Excel `.xlsx` Workbook:** Styled 5-sheet OOXML report via `rust_xlsxwriter` (`Executive Summary`, `SNI 1729:2020 Design`, `Force Envelope`, `Joint Displacements`, `Support Reactions`).
- **PDF `.pdf` Report:** Zero-dependency multi-page A4 `%PDF-1.4` calculation report generated directly in Rust (`report_exporter.rs`).

---

## System Architecture

```mermaid
flowchart TB
    subgraph FE["Frontend — React 19 + TypeScript + Tailwind v4 (Reactive MVVM)"]
        direction LR
        UI["Views ('src/features/') — Hub, Studio, Modals, Tables"]
        VM["ViewModels ('src/stores/') — Zustand + 50-Step Undo/Redo"]
        ENG["3D Engine ('src/engine3d/') — Three.js Extrusions, Gizmo, Ribbons"]
        API["IPC Client ('src/api/tauriClient.ts')"]
        UI <--> VM
        VM --> ENG
        VM --> API
    end

    subgraph IPC["Desktop Bridge"]
        BRIDGE["Tauri v2 Typed Commands (JSON DTOs, < 1 ms in-memory)"]
    end

    subgraph BE["Backend — Rust Workspace (Pragmatic Hexagonal Architecture)"]
        CMD["Inbound Commands ('src-tauri/src/commands.rs')"]
        ADP["Outbound Adapters ('src-tauri/src/adapters/') — .star5, .xlsx, .pdf"]
        subgraph CORE["Pure Domain Core ('crates/star5000-core') — SI Units Only"]
            MODEL["Domain Model ('grid, material, section, load, templates')"]
            PRE["Pre-Flight ('preflight.rs')"]
            SOLV["6-DOF DSM Solver ('nalgebra LU, FEQ, equilibrium')"]
            SNI["SNI 1729:2020 ('Ch. E3, F2–F10, G2, H1-1, B1/B2, drift')"]
            S2K["Pure String IO ('.star5 JSON & SAP2000 .s2k')"]
        end
        CMD --> ADP
        CMD --> CORE
        ADP --> CORE
    end

    API <--> BRIDGE
    BRIDGE <--> CMD
```

---

## Verified Accuracy & Performance Benchmarks

All numbers below are measured directly from `cargo test --workspace --release -- --nocapture` (**14 / 14 passing**, 0 compiler warnings):

| Test Suite / Benchmark | Scope | Measured Result | Status |
| :--- | :--- | :--- | :---: |
| **Analytical Cantilever & Fixed-Fixed** (`phase1_solver_tests.rs`) | Axial, major/minor bending, torsion, uniform & triangular loads | Relative error `< 1e-9` · Equilibrium diff `< 1e-8%` | PASS |
| **1-Story UAS Portal** (`phase1_solver_tests.rs`) | 8 joints · 8 members · 4 DFBK combos + self-weight | `0.219 ms` solve · `0.000000%` eq diff · `max disp = 0.259 mm` | PASS |
| **4-Story 2×2 Bay Reference** (`phase1_solver_tests.rs`) | 45 joints · 84 members · 270 DOF · 4 combos + Envelope | `1.644 ms` solve · `0.000000%` eq diff · `max M3 = 175.38 kNm` | PASS |
| **SNI 1729:2020 Hand Calcs** (`sni1729_hand_calcs.rs`) | Ch. F2 LTB zones, Ch. G2 compact/slender shear, Ch. E3 + H1-1 | `WF300 φMn(1m) = 117.47 kNm` · `H200 φPn = 733.06 kN` · `1-Story max DCR = 0.701` (`8/8 SAFE`) | PASS |
| **`.star5` & SAP2000 `.s2k` Roundtrip** (`sap2000_interchange_tests.rs`) | Export → Import → Re-solve on 1-Story & 4-Story frames | `.star5` exact (`65,774 bytes`) · `.s2k max_rel_diff = 0.000000%` | PASS |
| **Native Report Exporters** (`report_exporter.rs`) | 4-Story styled Excel `.xlsx` & multi-page A4 `.pdf` | `.xlsx` `43,072 bytes` (5 sheets, valid `PK` ZIP) · `.pdf` `22,684 bytes` (`%PDF-1.4`) | PASS |
| **Total Automated Suite** | `star5000-core` (12) + `src-tauri` (2) | **14 / 14 passed** (0 failed, 0 warnings) | PASS |

See [docs/VALIDATION.md](./docs/VALIDATION.md) for the complete verification breakdown and the SAP2000 v25 manual cross-check protocol.

---

## Quick Start

### For End Users (Windows 10 / 11 — Offline, Zero Dependencies)

Download the pre-built binaries from the repository's **GitHub Releases** page (when published) and launch directly — no Node.js, Rust, or Python installation required (uses the built-in Windows WebView2 runtime):

| Deliverable | Format | Size | Best For |
| :--- | :--- | ---: | :--- |
| `STAR5000.exe` | Portable executable | ~12.7 MB | Double-click and run immediately from any folder or USB |
| `STAR5000_0.1.0_x64-setup.exe` | NSIS installer | ~3.9 MB | Standard Windows install with Start Menu & desktop shortcuts |
| `STAR5000_0.1.0_x64_en-US.msi` | WiX MSI installer | ~5.1 MB | Enterprise / lab classroom deployment |

### For Developers (Build from Source)

**Prerequisites:**
- [Rust](https://rustup.rs/) `1.80+` (`cargo`) with MSVC build tools on Windows
- [Node.js](https://nodejs.org/) `20+`
- Microsoft Edge WebView2 Runtime (pre-installed on Windows 10/11)

**Commands (Windows PowerShell — use `npm.cmd` if ExecutionPolicy blocks `npm.ps1`):**

```powershell
# 1. Install frontend dependencies
npm.cmd install

# 2. Launch the desktop app in live development mode
npm.cmd run tauri -- dev

# 3. Run the full Rust solver, SNI 1729:2020, .s2k & report test suite
cargo test --workspace --release -- --nocapture

# 4. Type-check and build the Vite frontend bundle
npm.cmd run build

# 5. Build standalone offline Windows executables (.exe / -setup.exe / .msi)
npm.cmd run tauri -- build
```

*(On Command Prompt, macOS, or Linux shells, replace `npm.cmd` with `npm`.)*

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `F5` | Run 6-DOF Analysis & SNI 1729:2020 Check |
| `Ctrl + S` | Save active project (`.star5`) |
| `Ctrl + Z` | Undo last structural edit (50-step snapshot buffer) |
| `Ctrl + Y` / `Ctrl + Shift + Z` | Redo |
| `1` | Camera: **3D Isometric** |
| `2` | Camera: **Top (X-Y Plan)** |
| `3` | Camera: **Side X (Y-Z Elevation)** |
| `4` | Camera: **Side Y (X-Z Elevation)** |
| `5` | Camera: **Front View** |
| `Esc` | Clear active member / joint selection |

---

## Repository Structure

```text
.
├── Cargo.toml                         # Rust workspace root (star5000-core + src-tauri)
├── package.json                       # Frontend dependencies & Tauri CLI scripts
├── vite.config.ts                     # Vite 6 bundler configuration
├── tsconfig.json                      # TypeScript strict configuration
├── LICENSE                            # MIT License
├── README.md                          # Project overview & quick start
├── assets/
│   └── renders/                       # High-res 3D steel frame showcase renders
├── public/
│   └── renders/                       # Bundled Project Hub card thumbnails
├── docs/
│   ├── PRD.md                         # Product Requirements Document (FR-01–FR-20)
│   ├── ARCHITECTURE.md                # Pragmatic Hexagonal + MVVM blueprint & IPC contract
│   ├── DESIGN_SPEC.md                 # Design tokens, shadows, glass & Corner Gizmo spec
│   ├── VALIDATION.md                  # 4-tier verification metrics & SAP2000 cross-check guide
│   ├── USER_GUIDE.md                  # End-user studio walkthrough & export guide
│   └── FIGMA_HANDOFF_LEDGER.json      # Reference Figma node ledger
├── crates/
│   └── star5000-core/                 # Pure Rust hexagonal domain core (zero Tauri/UI)
│       ├── src/
│       │   ├── domain/
│       │   │   ├── model/             # grid, material, section, load, templates
│       │   │   ├── preflight.rs       # Restraint, connectivity & geometry diagnostics
│       │   │   ├── solver/            # stiffness, fem (nalgebra LU), forces, equilibrium
│       │   │   └── sni1729/           # flexure, shear, compression, interaction, serviceability
│       │   └── io/                    # star5.rs (.star5 JSON) & s2k.rs (SAP2000 v25)
│       └── tests/
│           ├── phase1_solver_tests.rs # Tier 1: analytical mechanics & equilibrium (6 tests)
│           ├── sni1729_hand_calcs.rs  # Tier 2: SNI 1729:2020 hand calcs (4 tests)
│           └── sap2000_interchange_tests.rs # Tier 3: .star5 & .s2k roundtrip (2 tests)
├── src-tauri/                         # Tauri v2 desktop adapter shell
│   ├── tauri.conf.json                # Window, bundling (nsis/msi) & app metadata
│   ├── capabilities/default.json      # Tauri v2 permission manifest
│   ├── icons/                         # Multi-resolution Windows app icons
│   └── src/
│       ├── main.rs / lib.rs           # Application entrypoint & command registration
│       ├── commands.rs                # Typed #[tauri::command] handlers (14 commands)
│       ├── error.rs                   # Structured AppError contract
│       └── adapters/
│           ├── star5_repo.rs          # Atomic .star5 & .s2k filesystem I/O
│           └── report_exporter.rs     # Styled 5-sheet .xlsx & A4 .pdf exporters (2 tests)
└── src/                               # React 19 + TypeScript + Tailwind v4 frontend
    ├── api/tauriClient.ts             # Single typed invoke() bridge
    ├── stores/                        # Zustand ViewModels (Model, Viewport, Results, UI)
    ├── components/                    # BrandEmblem, SteelSectionIcon, UiPrimitives
    ├── engine3d/                      # Viewport3D, AxisGizmo, extrudeSection
    ├── features/
    │   ├── hub/ProjectHub.tsx         # Project Hub & 5 starter templates
    │   ├── workspace/                 # StudioWorkspace & SplitOrthoView
    │   ├── modals/                    # Grid, Material, Section & Loads modals
    │   └── results/                   # Collapsible ResultsTableDrawer
    ├── types/structural.ts            # Shared TypeScript DTO definitions
    └── utils/units.ts                 # Display/input conversion (kN·m ↔ N·mm)
```

---

## Documentation Index

| Document | Description |
| :--- | :--- |
| [docs/PRD.md](./docs/PRD.md) | Product goals, UNISSULA UAS rubric mapping, reference model, and functional requirements (`FR-01`–`FR-20`). |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Hexagonal + MVVM design rationale, SI unit policy, IPC command contracts, and build phases. |
| [docs/DESIGN_SPEC.md](./docs/DESIGN_SPEC.md) | Light Clean Technical Studio token architecture, elevation/glass rules, typography, and motion spec. |
| [docs/VALIDATION.md](./docs/VALIDATION.md) | Detailed 4-tier automated test evidence and step-by-step SAP2000 v25 cross-validation guide. |
| [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) | Day-to-day operational walkthrough from launching `STAR5000.exe` to exporting reports. |

---

## Academic Attribution

Developed as the Final Replacement Assignment (*Tugas Pengganti UAS*) for **Steel Structure (*Struktur Baja*)**, Faculty of Engineering, **Universitas Islam Sultan Agung (UNISSULA)**.

- **Lecturer:** Muhamad Rusli Ahyar, ST., M.Eng.
- **Submission Target:** January 22, 2027
- **Primary Design Code:** SNI 1729:2020 (*Spesifikasi untuk Bangunan Gedung Baja Struktural*)

---

## License

Licensed under the [MIT License](./LICENSE).
