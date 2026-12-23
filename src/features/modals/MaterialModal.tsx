import { useEffect, useState } from "react";
import { Layers, Plus, Trash2 } from "lucide-react";
import { tauriClient } from "../../api/tauriClient";
import { Button } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useUiStore } from "../../stores/useUiStore";
import type { SteelMaterial } from "../../types/structural";
import { ModalShell } from "./ModalShell";
import {
  convertStressPa,
  convertUnitWeight,
  formatStressPa,
  getUnitSpec,
  stressToSi,
  stressUnitLabel,
  unitWeightLabel,
  unitWeightToSi,
} from "../../utils/units";

export function MaterialModal() {
  const model = useModelStore((s) => s.model)!;
  const upsertMaterial = useModelStore((s) => s.upsertMaterial);
  const deleteMaterial = useModelStore((s) => s.deleteMaterial);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const closeModal = useUiStore((s) => s.closeModal);
  const showToast = useUiStore((s) => s.showToast);

  const spec = getUnitSpec(unitSystem);
  const stressUnit = stressUnitLabel(unitSystem);
  const weightUnit = unitWeightLabel(unitSystem);

  const [presets, setPresets] = useState<SteelMaterial[]>([]);
  const [draft, setDraft] = useState<SteelMaterial>(
    () => model.materials[0] ?? {
      id: "MAT-BJ41",
      name: "BJ 41",
      fy_pa: 250e6,
      fu_pa: 410e6,
      e_pa: 200e9,
      nu: 0.3,
      gamma_n_m3: 78500,
      color_hex: "#2563EB",
    },
  );

  useEffect(() => {
    tauriClient.getCatalogPresets().then((p) => setPresets(p.materials)).catch(() => {});
  }, []);

  const gPa = draft.e_pa / (2 * (1 + draft.nu));

  const handleSave = () => {
    if (!draft.name.trim()) return;
    upsertMaterial({ ...draft });
    showToast(`Saved material ${draft.name}`, "success");
    closeModal();
  };

  return (
    <ModalShell
      title="Material Property Data"
      subtitle="SNI 1729:2020 steel presets and mechanical properties."
      icon={<Layers className="h-4.5 w-4.5" />}
      widthClass="max-w-[720px]"
      onClose={closeModal}
      footer={
        <>
          <Button variant="secondary" onClick={closeModal}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>Save Material</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5">
        {/* Project materials + Presets */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              In Project
            </div>
            {model.materials.map((m) => (
              <div
                key={m.id}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[12px] cursor-pointer ${
                  draft.id === m.id
                    ? "border-blue-400 bg-blue-50 text-blue-900 font-semibold"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                onClick={() => setDraft(m)}
              >
                <span className="truncate">{m.name}</span>
                {model.materials.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMaterial(m.id);
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              SNI / ASTM Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraft({ ...p })}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Form fields */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Material Name</span>
              <input
                type="text"
                className="input-inset w-full rounded-lg px-3 py-1.5 text-[13px] font-medium"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <NumField
              label="Yield Stress Fy"
              unit={stressUnit}
              step="any"
              value={Number(convertStressPa(draft.fy_pa, unitSystem).toFixed(spec.stressDigits))}
              onChange={(v) => setDraft({ ...draft, fy_pa: Math.max(1e6, stressToSi(v, unitSystem)) })}
            />
            <NumField
              label="Tensile Stress Fu"
              unit={stressUnit}
              step="any"
              value={Number(convertStressPa(draft.fu_pa, unitSystem).toFixed(spec.stressDigits))}
              onChange={(v) => setDraft({ ...draft, fu_pa: Math.max(1e6, stressToSi(v, unitSystem)) })}
            />
            <NumField
              label="Elastic Modulus E"
              unit={stressUnit}
              step="any"
              value={Number(convertStressPa(draft.e_pa, unitSystem).toFixed(spec.stressDigits))}
              onChange={(v) => setDraft({ ...draft, e_pa: Math.max(1e9, stressToSi(v, unitSystem)) })}
            />
            <NumField
              label="Poisson's Ratio ν"
              unit="—"
              step={0.01}
              value={draft.nu}
              onChange={(v) => setDraft({ ...draft, nu: Math.min(0.49, Math.max(0.0, v)) })}
            />
            <NumField
              label="Unit Weight γ"
              unit={weightUnit}
              step="any"
              value={Number(convertUnitWeight(draft.gamma_n_m3, unitSystem).toFixed(spec.unitWeightDigits))}
              onChange={(v) => setDraft({ ...draft, gamma_n_m3: Math.max(0, unitWeightToSi(v, unitSystem)) })}
            />
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-medium text-slate-400">Shear Modulus G (Auto)</div>
              <div className="font-mono text-[13px] font-semibold text-slate-800">
                {formatStressPa(gPa, unitSystem)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function NumField({
  label,
  unit,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  step?: number | "any";
  onChange: (v: number) => void;
}) {
  return (
    <label className="space-y-1">
      <span className="text-[11px] font-medium text-slate-500">{label}</span>
      <div className="flex items-center overflow-hidden rounded-lg input-inset">
        <input
          type="number"
          step={step}
          className="w-full bg-transparent px-2.5 py-1.5 font-mono text-[12px] tabular-nums focus:outline-none"
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
        />
        <span className="border-l border-slate-200 bg-slate-100/90 px-2 py-1.5 font-mono text-[10px] text-slate-500">
          {unit}
        </span>
      </div>
    </label>
  );
}
