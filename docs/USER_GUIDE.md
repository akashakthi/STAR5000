# STAR5000 — User Guide

**Product:** STAR5000 — *3D Steel Frame Analysis | Forces & Stresses*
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
- Inspect available load patterns (`DEAD` with automatic beam + column self-weight multiplier `1.0`, `LIVE`, `WIND X`, `WIND Y`).
- Assign **uniform distributed loads**, **4-station trapezoidal loads**, or **nodal/joint forces**.
- Choose **Edit Combinations** to add, copy, rename or delete a row. Set one numeric factor per pattern. Zero excludes a pattern. Negative factors reverse it. Select a row and click **Apply Combinations**. Use distinct names and at least one nonzero factor per row.
- Grid regeneration resets member assignments and loads. Review the confirmation before replacing a frame.

### Step 4 — Run Analysis (F5)
Review pre-flight diagnostics, then inspect deformation and equilibrium for the active combination. Any model edit invalidates results. Solve again before exporting.

### Step 5 — Show Forces/Stresses
Choose a combination and one of six force components or three normal stress views. **Axial N/A** divides force by section area. **S11 min** and **S11 max** include biaxial bending at each sampled station on supported profiles. Positive values indicate tension. Negative values indicate compression. Channels and angles show axial stress only.

Use **Scale**, **Fill diagram** and **Show peak values** to change the presentation. Select a member for stress ranges or open **Tables** for a comparison. Equilibrium status only compares forces and reactions. A separate engineering review is needed for strength and stability.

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
- **`F5`** — Run Analysis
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
3. **Export Excel `.xlsx`:** Creates a formatted 5-sheet workbook (`Executive Summary`, `Forces and Stresses`, `Force Envelope`, `Displacements`, `Reactions`) — available after running analysis.
4. **Export PDF `.pdf`:** Generates a multi-page A4 calculation report with load factors, equilibrium, member forces and normal stress ranges — available after running analysis.
