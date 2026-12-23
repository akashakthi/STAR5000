import { create } from "zustand";
import { tauriClient } from "../api/tauriClient";
import type {
  AnalysisResults,
  AppError,
  DiagnosticReport,
  SniDesignReport,
} from "../types/structural";
import { useModelStore } from "./useModelStore";
import { useUiStore } from "./useUiStore";
import { useViewportStore } from "./useViewportStore";

interface ResultsState {
  preflight: DiagnosticReport | null;
  analysis: AnalysisResults | null;
  sniReport: SniDesignReport | null;
  analyzedRevision: number | null;
  isSolving: boolean;
  error: AppError | null;

  clearResults: () => void;
  dismissError: () => void;
  runFullAnalysis: () => Promise<boolean>;
}

export const useResultsStore = create<ResultsState>((set) => ({
  preflight: null,
  analysis: null,
  sniReport: null,
  analyzedRevision: null,
  isSolving: false,
  error: null,

  clearResults: () =>
    set({
      preflight: null,
      analysis: null,
      sniReport: null,
      analyzedRevision: null,
      error: null,
    }),

  dismissError: () => set({ error: null }),

  runFullAnalysis: async () => {
    const { model, modelRevision } = useModelStore.getState();
    if (!model) return false;

    set({ isSolving: true, error: null });
    try {
      const preflight = await tauriClient.runPreflight(model);
      set({ preflight });

      if (!preflight.is_valid) {
        const first = preflight.issues.find((i) => i.severity === "ERROR") ?? preflight.issues[0];
        set({
          isSolving: false,
          error: {
            code: first?.code ?? "PREFLIGHT_FAILED",
            message: first?.message ?? "Model validation failed.",
            recovery_hint: first?.recovery_hint ?? null,
            affected_ids: first?.affected_ids ?? [],
          },
        });
        return false;
      }

      const analysis = await tauriClient.runAnalysis(model);
      const sniReport = await tauriClient.runSniDesign(model, analysis);

      const safeComboIdx = Math.min(
        useViewportStore.getState().activeComboIndex,
        Math.max(0, analysis.combos.length - 1),
      );
      useViewportStore.getState().setActiveComboIndex(safeComboIdx);

      set({
        analysis,
        sniReport,
        analyzedRevision: modelRevision,
        isSolving: false,
        error: null,
      });

      useUiStore
        .getState()
        .showToast(
          `Solved in ${analysis.solve_time_ms.toFixed(2)} ms · Max DCR ${sniReport.max_dcr.toFixed(2)}`,
          "success",
        );
      return true;
    } catch (err) {
      const parsed =
        typeof err === "object" && err !== null && "message" in err
          ? (err as AppError)
          : {
              code: "SOLVER_ERROR",
              message: String(err),
              recovery_hint: null,
              affected_ids: [],
            };
      set({ isSolving: false, error: parsed });
      return false;
    }
  },
}));
