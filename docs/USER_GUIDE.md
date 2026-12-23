# STAR5000 — User Guide

**Product:** STAR5000 — *3D Steel Frame Analysis & SNI 1729:2020 Design Studio*  
**Platform:** Windows 10 / 11 (64-bit, offline desktop)  
**UI Language:** English  

---

## 1. Installation & Launching

STAR5000 ships as a standalone offline desktop application. End users do **not** need Node.js, Rust, Python, or an internet connection — it uses the WebView2 runtime built into Windows 10/11.

Choose one of the three Windows release artifacts:
- **`STAR5000.exe`** (Portable): Double-click anywhere to launch immediately without installation.
- **`STAR5000_0.1.0_x64-setup.exe`** (NSIS Installer): Standard installer creating Start Menu and desktop shortcuts.
- **`STAR5000_0.1.0_x64_en-US.msi`** (MSI Installer): Suitable for managed university lab computers.

---

## 2. Project Hub & Starter Templates

On launch, the **Project Hub** lets you start in one click:

| Starter | Description |
| :--- | :--- |
| **4-Story Reference** | 2×2 bays (`7 m × 5 m`), 4 stories (`4.2 m` each), 45 joints, 84 members, `BJ 41`, wind & gravity loads ready to analyze |
| **1-Story UAS Portal** | 1-bay 3D steel moment frame (`6 m × 5 m × 4 m`), ideal for verifying hand calculations and minimum UAS scope |
| **2-Bay Warehouse** | Wide-span steel industrial frame (`8 m` bays, `5.5 m` eave height) with `WF 350×175` girders |
| **2D Moment Portal** | Single-bay planar steel portal (`8 m × 4.5 m`) |
| **Blank Grid** | Clean 1×1 bay single-story starter for custom modeling |
| **Open `.star5`** | Resume a previously saved native STAR5000 project |
| **Import `.s2k`** | Import a compatible SAP2000 v25 text model directly into the 3D studio |

---

## 3. Five-Step Guided Studio Workflow

The top workflow bar guides you through the structural modeling and design sequence from left to right. You can still jump freely to any panel via the left **Model Explorer**.

### Step 1 — Grid & Stories (`1 Grid`)
- Define **X bay spacings**, **Y bay spacings**, and **Z story heights** (supports arbitrary multi-bay, multi-story frames).
- Choose base restraint condition (**Fixed** or **Pinned**).
- Rebuild updates joints, columns, beams, and default gravity loads in one step.

### Step 2 — Materials & Steel Sections (`2 Sections`)
- **Material Manager:** Choose from SNI steel presets (`BJ 34`, `BJ 37`, `BJ 41`, `BJ 50`, `BJ 55`) or `ASTM A992`, or customize `Fy`, `Fu`, `E`, `ν`, `γ`, and display color.
- **Section Picker:** Choose from 6 supported profile families — **I / Wide Flange (`WF`)**, **H-Beam**, **Hollow `RHS/SHS`**, **Pipe `CHS`**, **Channel (`C`)**, and **Angle (`L`)** — with catalog presets and custom dimensions. Section properties (`A`, `Ix`, `Iy`, `Sx`, `Zx`, `rx`, `ry`, `J`, `Cw`) are computed automatically by Rust.
- **Inline Editing:** Click any member in the 3D viewport to reassign its section, adjust unbraced length `Lb`, or inspect geometry in the right Property Inspector. Click any joint to toggle support restraints.

### Step 3 — Loads & Combinations (`3 Loads`)
- Inspect and edit load patterns (`DEAD` with automatic beam + column self-weight multiplier `1.0`, `LIVE`, `SDL`, `WIND X`, `WIND Y`).
- Assign **uniform distributed loads**, **4-station trapezoidal loads**, or **nodal/joint forces**.
- Review DFBK / LRFD load combinations (`1.4D`, `1.2D + 1.6L`, `1.2D + 1.0L + 1.0Wx`, `1.2D + 1.0L + 1.0Wy`, and automatic `ENVELOPE`).

### Step 4 — Run Analysis (`4 Analyze` / `F5`)
- Before solving, STAR5000 automatically runs **Pre-Flight Diagnostics**. If base supports are missing, a plain-English alert offers a **1-click Auto-Fix Fixed Supports** button.
- Once solved (typically `< 2 ms` for a 4-story 270-DOF frame), toggle:
  - **Deformed Shape** (animated Hermite curve with adjustable scale factor)
  - **Internal Force Ribbons** (`M3-3`, `M2-2`, `V2-2`, `V3-3`, `N`, `T`) with adjustable scale
  - **Active Load Combination** dropdown
- Any edit to geometry, sections, supports, or loads flags existing results with an **`OUTDATED`** badge so stale numbers are never mistaken for current results.

### Step 5 — SNI 1729:2020 Check (`5 SNI Check`)
- Enables the **DCR Heatmap** directly on the 3D extruded members (`SAFE` green, `LOW UTIL` blue, `NEAR LIMIT` amber, `FAIL` red).
- Click any member to open its transparent **SNI 1729:2020 Equation Audit** in the right inspector showing governing clause (`F2`, `G2`, `E3`, `H1-1a`/`H1-1b`), `B1`/`B2` amplification, capacity, demand, and DCR.
- Open the collapsible **Results Table Drawer** at the bottom of the workspace to browse and review complete tabular displacements, reactions, force envelopes, and member design checks.

---

## 4. 3D Viewport Navigation & Shortcuts

### Corner 3D Axis Gizmo
Located in the top-right corner of the 3D viewport (inspired by Unity / Roblox Studio / Unreal Engine):
- Click **`+X` (Red)** to snap to **Side X (`Y-Z`)** elevation.
- Click **`+Y` (Green)** to snap to **Side Y (`X-Z`)** elevation.
- Click **`+Z` (Blue)** to snap to **Top (`X-Y`)** plan view.
- Hold and drag on the viewport or gizmo to **manually orbit** freely in 3D space.
- Toggle **Perspective ⇄ Orthographic** projection or switch on **Split Ortho View** for simultaneous 2-pane inspection.

### Keyboard Shortcuts & Unit Switching
- **`F5`** — Run Analysis & SNI 1729:2020 Check
- **`Ctrl + S`** — Save `.star5` project
- **`Ctrl + Z` / `Ctrl + Y`** — Undo / Redo (50-step snapshot history)
- **`1` – `5`** — Switch camera presets (`3D Iso`, `Top XY`, `Side X YZ`, `Side Y XZ`, `Front`)
- **`Esc`** — Clear selection
- **Status Bar Unit Toggle:** Switch live display units between **`kN, m, C`** and **`N, mm, C`** at any time without re-running analysis.

---

## 5. Exporting Deliverables

Use the **Save** button or **Export** dropdown in the top bar:
1. **Save `.star5`:** Stores the complete structural model safely using atomic file writes (`.tmp` → rename) to prevent corruption.
2. **Export SAP2000 `.s2k`:** Generates a standard SAP2000 v25 text file ready for `File → Import → SAP2000 .s2k Text File...` for independent cross-validation.
3. **Export Excel `.xlsx`:** Creates a formatted 5-sheet workbook (`Executive Summary`, `SNI 1729:2020`, `Force Envelope`, `Displacements`, `Reactions`) — available after running analysis.
4. **Export PDF `.pdf`:** Generates a multi-page A4 calculation report ready to attach to engineering or academic submissions — available after running analysis.
