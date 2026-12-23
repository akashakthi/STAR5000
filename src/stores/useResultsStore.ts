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
  design: SniDesignReport | null;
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
  design: null,
  analyzedRevision: null,
  isSolving: false,
  error: null,

  clearResults: () =>
    set({
      preflight: null,
      analysis: null,
      design: null,
      analyzedRevision: null,
      error: null,
    }),

  dismissError: () => set({ error: null }),

  runFullAnalysis: async () => {
    const { model, modelRevision } = useModelStore.getState();
    if (!model || useResultsStore.getState().isSolving) return false;
    const outdated = () => useModelStore.getState().modelRevision !== modelRevision;

    set({ isSolving: true, error: null });
    try {
      const preflight = await tauriClient.runPreflight(model);
      if (outdated()) return false;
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
      if (outdated()) return false;
      const design = await tauriClient.runSniDesign(model, analysis);

      if (outdated()) return false;
      const safeComboIdx = Math.min(
        useViewportStore.getState().activeComboIndex,
        Math.max(0, analysis.combos.length - 1),
      );
      useViewportStore.getState().setActiveComboIndex(safeComboIdx);

      set({
        analysis,
        design,
        analyzedRevision: modelRevision,
        isSolving: false,
        error: null,
      });

      useUiStore
        .getState()
        .showToast(
          `Solved ${analysis.combos.length} combos (${analysis.solve_time_ms.toFixed(2)} ms) · Max DCR ${design.max_dcr.toFixed(3)}`,
          "success",
        );
      return true;
    } catch (err) {
      if (outdated()) return false;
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
    } finally {
      set({ isSolving: false });
    }
  },
}));

// Never display or export results for a previous model revision.
useModelStore.subscribe((state, previous) => {
  if (state.modelRevision === previous.modelRevision) return;
  const results = useResultsStore.getState();
  const viewport = useViewportStore.getState();
  const ui = useUiStore.getState();
  if (results.analysis || results.isSolving) {
    ui.showToast("Model changed · Run Analysis to refresh results");
  }
  results.clearResults();
  ui.setNavMode("model");
  ui.setTableDrawerOpen(false);
  const combos = state.model?.combinations ?? [];
  const active = previous.model?.combinations[viewport.activeComboIndex]?.id;
  const index = combos.findIndex((c) => c.id === active);
  useViewportStore.setState({
    activeDiagram: "none", animateDeform: false, showDeformed: false,
    activeComboIndex: index < 0 ? Math.min(1, Math.max(0, combos.length - 1)) : index,
  });
});
