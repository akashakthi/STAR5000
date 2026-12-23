import { create } from "zustand";
import type { UnitSystem } from "../types/structural";
import { isUnitSystem } from "../utils/units";

export type ScreenRoute = "hub" | "studio";
export type NavMode = "model" | "analysis" | "results" | "design";
export type ActiveModal = "none" | "grid" | "material" | "section" | "loads" | "combinations";

const UNIT_STORAGE_KEY = "star5000.unitSystem";

function loadInitialUnitSystem(): UnitSystem {
  try {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(UNIT_STORAGE_KEY) : null;
    if (isUnitSystem(saved)) return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return "kn_m";
}

function saveUnitSystem(unit: UnitSystem): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(UNIT_STORAGE_KEY, unit);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "success" | "error";
}

interface UiState {
  screen: ScreenRoute;
  navMode: NavMode;
  explorerTab: "model" | "loads";
  activeModal: ActiveModal;
  tableDrawerOpen: boolean;
  unitSystem: UnitSystem;
  toast: ToastMessage | null;

  setScreen: (screen: ScreenRoute) => void;
  setNavMode: (mode: NavMode) => void;
  setExplorerTab: (tab: "model" | "loads") => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  toggleTableDrawer: () => void;
  setTableDrawerOpen: (v: boolean) => void;
  setUnitSystem: (unit: UnitSystem) => void;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;
  clearToast: () => void;
}

let toastSeq = 1;

export const useUiStore = create<UiState>((set) => ({
  screen: "hub",
  navMode: "model",
  explorerTab: "model",
  activeModal: "none",
  tableDrawerOpen: false,
  unitSystem: loadInitialUnitSystem(),
  toast: null,

  setScreen: (screen) => set({ screen }),
  setNavMode: (navMode) => set({ navMode }),
  setExplorerTab: (explorerTab) => set({ explorerTab }),
  openModal: (activeModal) => set({ activeModal }),
  closeModal: () => set({ activeModal: "none" }),
  toggleTableDrawer: () => set((s) => ({ tableDrawerOpen: !s.tableDrawerOpen })),
  setTableDrawerOpen: (tableDrawerOpen) => set({ tableDrawerOpen }),
  setUnitSystem: (unitSystem) => {
    saveUnitSystem(unitSystem);
    set({ unitSystem });
  },
  showToast: (text, tone = "info") => {
    const id = toastSeq++;
    set({ toast: { id, text, tone } });
    setTimeout(() => {
      set((s) => (s.toast?.id === id ? { toast: null } : s));
    }, 3200);
  },
  clearToast: () => set({ toast: null }),
}));
