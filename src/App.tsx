import { ProjectHub } from "./features/hub/ProjectHub";
import { StudioWorkspace } from "./features/workspace/StudioWorkspace";
import { useUiStore } from "./stores/useUiStore";

export function App() {
  const screen = useUiStore((s) => s.screen);
  const toast = useUiStore((s) => s.toast);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {screen === "hub" ? <ProjectHub /> : <StudioWorkspace />}

      {toast && (
        <div
          className={`pointer-events-none fixed bottom-10 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-3.5 py-2 text-[12px] font-medium shadow-xl backdrop-blur-md ${
            toast.tone === "success"
              ? "border-emerald-300 bg-emerald-950/90 text-emerald-100"
              : toast.tone === "error"
                ? "border-red-300 bg-red-950/90 text-red-100"
                : "border-slate-600 bg-slate-900/92 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
