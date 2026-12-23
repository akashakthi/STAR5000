import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, ShieldCheck, Table2 } from "lucide-react";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useUiStore } from "../../stores/useUiStore";
import { useViewportStore } from "../../stores/useViewportStore";
import type { DcrStatus, MemberDesignCheck } from "../../types/structural";
import { formatDisp, formatForce, formatMoment } from "../../utils/units";

export const DCR_BANDS = [
  { color: "#0284c7", label: "< 0.50 Low" },
  { color: "#16a34a", label: "0.50–0.85 Safe" },
  { color: "#f59e0b", label: "0.85–1.00 Near" },
  { color: "#dc2626", label: "> 1.00 Fail" },
];

export function dcrColor(dcr: number): string {
  if (dcr > 1.0) return "#dc2626";
  if (dcr >= 0.85) return "#f59e0b";
  if (dcr >= 0.5) return "#16a34a";
  return "#0284c7";
}

export function dcrBadgeClass(status: DcrStatus): string {
  switch (status) {
    case "FAIL":
      return "bg-red-100 text-red-800 border-red-200";
    case "NEAR_LIMIT":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "SAFE":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "LOW_UTIL":
    default:
      return "bg-sky-100 text-sky-800 border-sky-200";
  }
}

export function dcrStatusLabel(status: DcrStatus): string {
  switch (status) {
    case "FAIL":
      return "FAIL";
    case "NEAR_LIMIT":
      return "NEAR LIMIT";
    case "SAFE":
      return "SAFE";
    case "LOW_UTIL":
    default:
      return "LOW UTIL";
  }
}

export function DesignSummaryPanel() {
  const design = useResultsStore((s) => s.design);
  const selectMember = useModelStore((s) => s.selectMember);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const setTableDrawerOpen = useUiStore((s) => s.setTableDrawerOpen);
  const activeDiagram = useViewportStore((s) => s.activeDiagram);

  if (!design) return null;

  const isDcrActive = activeDiagram === "dcr";
  const toggleDcr3d = () => {
    useViewportStore.setState({
      activeDiagram: isDcrActive ? "none" : "dcr",
      showDeformed: false,
      animateDeform: false,
    });
  };

  return (
    <div className="space-y-2.5">
      {/* 3D DCR Color Heatmap Toggle */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            SNI 1729:2020 (DFBK)
          </span>
          <span
            className={`rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
              design.fail_count === 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {design.safe_count}/{design.members.length} SAFE
          </span>
        </div>

        <button
          type="button"
          aria-pressed={isDcrActive}
          onClick={toggleDcr3d}
          className={`w-full rounded-lg py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
            isDcrActive
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
          }`}
        >
          <span
            className="mr-1.5 inline-block h-2 w-9 rounded"
            style={{ background: "linear-gradient(90deg,#0284c7,#16a34a,#f59e0b,#dc2626)" }}
          />
          3D Frame Colors · SNI DCR
        </button>

        <div className="grid grid-cols-2 gap-1 text-[10.5px] text-slate-600">
          {DCR_BANDS.map((b) => (
            <span key={b.label} className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-sm" style={{ background: b.color }} />
              {b.label}
            </span>
          ))}
        </div>

        {/* Critical Member Shortcut */}
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] border border-slate-200/70">
          <div>
            <div className="text-[9.5px] uppercase tracking-wider text-slate-400 font-semibold">
              Governing Member
            </div>
            <button
              type="button"
              onClick={() => selectMember(design.critical_member_id)}
              className="font-mono font-bold text-blue-700 hover:underline cursor-pointer"
            >
              {design.critical_member_id}
            </button>
          </div>
          <div className="text-right">
            <div className="text-[9.5px] uppercase tracking-wider text-slate-400 font-semibold">
              Max DCR
            </div>
            <div
              className="font-mono text-[13px] font-bold"
              style={{ color: dcrColor(design.max_dcr) }}
            >
              {design.max_dcr.toFixed(3)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTableDrawerOpen(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Table2 className="h-3.5 w-3.5 text-blue-600" />
          Open Steel Design (DCR) Table
        </button>
      </div>

      {/* Serviceability Check Card */}
      <div
        className={`rounded-xl border p-2.5 space-y-1 text-[10.5px] ${
          design.serviceability.passed
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
            : "border-amber-200 bg-amber-50/80 text-amber-900"
        }`}
      >
        <div className="flex items-center justify-between font-semibold">
          <span className="flex items-center gap-1">
            {design.serviceability.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            Serviceability (L/360 &amp; H/400)
          </span>
          <span className="font-mono text-[10px]">
            {design.serviceability.passed ? "PASS" : "CHECK"}
          </span>
        </div>
        <div className="font-mono text-[10px] space-y-0.5 tabular-nums">
          <div className="flex justify-between">
            <span>Beam δ ({design.serviceability.governing_beam_id || "—"})</span>
            <span>
              {formatDisp(design.serviceability.max_beam_deflection_m, unitSystem)} /{" "}
              {formatDisp(design.serviceability.beam_limit_m, unitSystem)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Story Drift ({design.serviceability.governing_story || "—"})</span>
            <span>
              {(design.serviceability.max_story_drift_ratio * 1000).toFixed(2)}‰ /{" "}
              {(design.serviceability.drift_limit_ratio * 1000).toFixed(2)}‰
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MemberDcrCard({ check }: { check: MemberDesignCheck }) {
  const unitSystem = useUiStore((s) => s.unitSystem);
  const [stepsOpen, setStepsOpen] = useState(false);

  const rows = [
    {
      label: "Flexure (Ch. F)",
      demand: formatMoment(check.demand_mux_nm, unitSystem),
      capacity: formatMoment(check.phi_mnx_nm, unitSystem),
      dcr: check.dcr_flexure,
    },
    {
      label: "Shear (Ch. G)",
      demand: formatForce(check.demand_vu_n, unitSystem),
      capacity: formatForce(check.phi_vn_n, unitSystem),
      dcr: check.dcr_shear,
    },
    {
      label: "Axial / Col (Ch. E)",
      demand: formatForce(check.demand_pu_n, unitSystem),
      capacity: formatForce(check.phi_pn_n, unitSystem),
      dcr: check.dcr_axial,
    },
    {
      label: "Interaction (H1-1)",
      demand: "P-Mx-My",
      capacity: "≤ 1.000",
      dcr: check.dcr_interaction,
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-semibold text-slate-900">SNI 1729:2020 Check</div>
          <div className="font-mono text-[10px] text-slate-500 truncate">
            Gov: {check.governing_combo}
          </div>
        </div>
        <div className="text-right">
          <div
            className="font-mono text-[14px] font-bold tabular-nums"
            style={{ color: dcrColor(check.governing_dcr) }}
          >
            {check.governing_dcr.toFixed(3)}
          </div>
          <span
            className={`inline-block rounded border px-1.5 py-[1px] font-mono text-[9px] font-bold ${dcrBadgeClass(check.status)}`}
          >
            {dcrStatusLabel(check.status)}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {rows.map((row) => {
          const pct = Math.min(100, Math.max(2, row.dcr * 100));
          return (
            <div key={row.label} className="space-y-0.5">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-slate-700">{row.label}</span>
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{ color: dcrColor(row.dcr) }}
                >
                  {row.dcr.toFixed(3)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, background: dcrColor(row.dcr) }}
                />
              </div>
              <div className="flex justify-between font-mono text-[9.5px] text-slate-500 tabular-nums">
                <span>Demand: {row.demand}</span>
                <span>φCap: {row.capacity}</span>
              </div>
            </div>
          );
        })}
      </div>

      {check.steps.length > 0 && (
        <div className="border-t border-slate-200/80 pt-1.5">
          <button
            type="button"
            onClick={() => setStepsOpen((v) => !v)}
            className="flex w-full items-center justify-between text-[10.5px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            <span>Calculation Steps ({check.steps.length})</span>
            {stepsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {stepsOpen && (
            <div className="mt-1.5 max-h-[190px] overflow-y-auto panel-scroll space-y-1 pr-0.5">
              {check.steps.map((st, idx) => (
                <div
                  key={`${st.clause}-${idx}`}
                  className="rounded-lg border border-slate-200/70 bg-slate-50 px-2 py-1 font-mono text-[9.5px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-blue-700">{st.clause}</span>
                    <span className="font-bold text-slate-800">{st.value}</span>
                  </div>
                  <div className="font-sans text-[10px] text-slate-600">{st.label}</div>
                  <div className="text-slate-500 break-words">{st.formula}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
