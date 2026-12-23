import { create } from "zustand";
import type { UnitSystem } from "../types/structural";

export type ScreenRoute = "hub" | "studio";
export type NavMode = "model" | "analysis" | "results";
export type ActiveModal = "none" | "grid" | "material" | "section" | "loads" | "combinations";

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
  toggleUnitSystem: () => void;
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
  unitSystem: "kn_m",
  toast: null,

  setScreen: (screen) => set({ screen }),
  setNavMode: (navMode) => set({ navMode }),
  setExplorerTab: (explorerTab) => set({ explorerTab }),
  openModal: (activeModal) => set({ activeModal }),
  closeModal: () => set({ activeModal: "none" }),
  toggleTableDrawer: () => set((s) => ({ tableDrawerOpen: !s.tableDrawerOpen })),
  setTableDrawerOpen: (tableDrawerOpen) => set({ tableDrawerOpen }),
  toggleUnitSystem: () =>
    set((s) => ({ unitSystem: s.unitSystem === "kn_m" ? "n_mm" : "kn_m" })),
  showToast: (text, tone = "info") => {
    const id = toastSeq++;
    set({ toast: { id, text, tone } });
    setTimeout(() => {
      set((s) => (s.toast?.id === id ? { toast: null } : s));
    }, 3200);
  },
  clearToast: () => set({ toast: null }),
}));
