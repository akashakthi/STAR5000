import { create } from "zustand";
import type { CameraPreset, ProjectionMode } from "../types/structural";

export type DiagramType = "none" | "m3" | "m2" | "v2" | "v3" | "n" | "t" | "axial_mpa" | "s11_min_mpa" | "s11_max_mpa" | "ratio" | "dcr";

interface ViewportState {
  cameraPreset: CameraPreset;
  cameraPresetSeq: number;
  projection: ProjectionMode;
  splitView: boolean;
  showExtruded: boolean;
  showSupports: boolean;
  showLoads: boolean;
  showLabels: boolean;
  showPeaks: boolean;
  fillDiagram: boolean;
  showDeformed: boolean;
  activeDiagram: DiagramType;
  diagramScale: number;
  deformScale: number;
  animateDeform: boolean;
  activeComboIndex: number;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;

  setCameraPreset: (preset: CameraPreset) => void;
  setSplitView: (v: boolean) => void;
  toggleProjection: () => void;
  setProjection: (mode: ProjectionMode) => void;
  setActiveDiagram: (d: DiagramType) => void;
  setDiagramScale: (v: number) => void;
  toggleFlag: (
    key:
      | "showExtruded"
      | "showSupports"
      | "showLoads"
      | "showLabels"
      | "showPeaks"
      | "fillDiagram"
      | "showDeformed"
      | "animateDeform"
      | "leftPanelOpen"
      | "rightPanelOpen",
  ) => void;
  setDeformScale: (v: number) => void;
  setActiveComboIndex: (idx: number) => void;
  setShowDeformed: (v: boolean) => void;
}

export const useViewportStore = create<ViewportState>((set) => ({
  cameraPreset: "iso",
  cameraPresetSeq: 0,
  projection: "perspective",
  splitView: false,
  showExtruded: true,
  showSupports: true,
  showLoads: false,
  showLabels: false,
  showPeaks: true,
  fillDiagram: true,
  showDeformed: false,
  activeDiagram: "none",
  diagramScale: 1.0,
  deformScale: 24,
  animateDeform: false,
  activeComboIndex: 1, // Default: 1.2D + 1.6L
  leftPanelOpen: true,
  rightPanelOpen: true,

  setCameraPreset: (preset) =>
    set((s) => ({
      cameraPreset: preset,
      cameraPresetSeq: s.cameraPresetSeq + 1,
      splitView: false,
      projection: preset === "iso" ? "perspective" : "orthographic",
    })),

  setSplitView: (splitView) => set({ splitView }),
  setActiveDiagram: (activeDiagram) => set({ activeDiagram }),
  setDiagramScale: (diagramScale) => set({ diagramScale }),

  toggleProjection: () =>
    set((s) => ({
      projection: s.projection === "perspective" ? "orthographic" : "perspective",
    })),

  setProjection: (mode) => set({ projection: mode }),

  toggleFlag: (key) => set((s) => ({ [key]: !s[key] } as Partial<ViewportState>)),
  setDeformScale: (v) => set({ deformScale: v }),
  setActiveComboIndex: (idx) => set({ activeComboIndex: idx }),
  setShowDeformed: (v) => set({ showDeformed: v }),
}));
