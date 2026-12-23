import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useUiStore } from "../stores/useUiStore";
import { UNIT_SYSTEMS, unitLabel } from "../utils/units";

export function UnitSystemDropdown() {
  const unitSystem = useUiStore((s) => s.unitSystem);
  const setUnitSystem = useUiStore((s) => s.setUnitSystem);

  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(() =>
    Math.max(0, UNIT_SYSTEMS.findIndex((u) => u.id === unitSystem)),
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const highlightRef = useRef(highlightIndex);
  highlightRef.current = highlightIndex;

  useEffect(() => {
    if (!open) return;
    const activeIdx = Math.max(0, UNIT_SYSTEMS.findIndex((u) => u.id === unitSystem));
    setHighlightIndex(activeIdx);
    highlightRef.current = activeIdx;
    requestAnimationFrame(() => {
      optionRefs.current[activeIdx]?.scrollIntoView({ block: "nearest" });
    });
  }, [open, unitSystem]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIndex((i) => {
          const next = (i + 1) % UNIT_SYSTEMS.length;
          optionRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIndex((i) => {
          const next = (i - 1 + UNIT_SYSTEMS.length) % UNIT_SYSTEMS.length;
          optionRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "Home") {
        e.preventDefault();
        setHighlightIndex(0);
        optionRefs.current[0]?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "End") {
        e.preventDefault();
        const last = UNIT_SYSTEMS.length - 1;
        setHighlightIndex(last);
        optionRefs.current[last]?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const chosen = UNIT_SYSTEMS[highlightRef.current];
        if (chosen) {
          setUnitSystem(chosen.id);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, setUnitSystem]);

  return (
    <div ref={rootRef} className="relative">
      {open && (
        <div
          role="listbox"
          aria-label="Display unit systems"
          className="glass-panel absolute bottom-[calc(100%+6px)] right-0 z-50 w-[212px] overflow-hidden rounded-xl border border-slate-300/90 p-1 shadow-[0_-12px_32px_rgba(15,23,42,0.18),0_4px_12px_rgba(15,23,42,0.08)]"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 px-2.5 py-1 text-[9.5px] font-sans font-semibold uppercase tracking-[0.08em] text-slate-400">
            <span>Display Units</span>
            <span>F · L · T</span>
          </div>
          <div className="max-h-[min(460px,calc(100vh-76px))] overflow-y-auto panel-scroll py-0.5">
            {UNIT_SYSTEMS.map((item, idx) => {
              const prev = idx > 0 ? UNIT_SYSTEMS[idx - 1] : null;
              const showDivider = prev !== null && prev.group !== item.group;
              const active = item.id === unitSystem;
              const highlighted = idx === highlightIndex;

              return (
                <div key={item.id}>
                  {showDivider && <div className="my-1 h-px bg-slate-200/80 mx-1.5" />}
                  <button
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => {
                      setUnitSystem(item.id);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left font-mono text-[11.5px] transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white font-semibold"
                        : highlighted
                          ? "bg-blue-50 text-blue-900"
                          : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="ml-2 flex items-center gap-1.5 shrink-0">
                      {item.hint && (
                        <span
                          className={`rounded px-1 py-[1px] text-[9px] font-sans font-semibold tracking-wide ${
                            active
                              ? "bg-white/15 text-blue-200"
                              : "bg-slate-200/80 text-slate-500"
                          }`}
                        >
                          {item.hint}
                        </span>
                      )}
                      {active && <Check className="h-3.5 w-3.5 text-blue-400" />}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Display unit system: ${unitLabel(unitSystem)}`}
        title="Select display unit system"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex h-[21px] min-w-[132px] items-center justify-between gap-2 rounded-md border px-2 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
          open
            ? "border-blue-500 bg-blue-50/90 text-blue-900 shadow-[0_0_0_2px_rgba(37,99,235,0.16)]"
            : "border-slate-300/90 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-white shadow-[inset_0_1px_0_#fff]"
        }`}
      >
        <span className="truncate">{unitLabel(unitSystem)}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-slate-500 transition-transform duration-150 ${
            open ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>
    </div>
  );
}
