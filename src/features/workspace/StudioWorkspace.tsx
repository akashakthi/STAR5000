import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Anchor,
  Box,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Flame,
  Home,
  Layers,
  Loader2,
  PanelLeft,
  PanelRight,
  Pencil,
  Play,
  Redo2,
  Save,
  ShieldCheck,
  Table2,
  Tag,
  Undo2,
  Zap,
} from "lucide-react";
import { tauriClient } from "../../api/tauriClient";
import { BrandEmblem } from "../../components/BrandEmblem";
import { SteelSectionIcon } from "../../components/SteelSectionIcon";
import {
  Button,
  DcrMeter,
  StatusBadge,
  ToggleSwitch,
  dcrStatusLabel,
  dcrStatusToTone,
} from "../../components/UiPrimitives";
import { Viewport3D } from "../../engine3d/Viewport3D";
import { GridModal } from "../modals/GridModal";
import { LoadsModal } from "../modals/LoadsModal";
import { MaterialModal } from "../modals/MaterialModal";
import { SectionModal } from "../modals/SectionModal";
import { ResultsTableDrawer } from "../results/ResultsTableDrawer";
import { SplitOrthoView } from "./SplitOrthoView";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useUiStore } from "../../stores/useUiStore";
import { useViewportStore, type DiagramType } from "../../stores/useViewportStore";
import type { CameraPreset } from "../../types/structural";
import {
  formatDispMm,
  formatForce,
  formatLength,
  formatLineLoad,
  formatMoment,
  formatStressMpa,
  unitLabel,
} from "../../utils/units";

const VIEW_PRESETS: { id: CameraPreset; label: string; key: string }[] = [
  { id: "iso", label: "3D Iso", key: "1" },
  { id: "top", label: "Top (XY)", key: "2" },
  { id: "side_x", label: "Side X (YZ)", key: "3" },
  { id: "side_y", label: "Side Y (XZ)", key: "4" },
  { id: "front", label: "Front", key: "5" },
];

export function StudioWorkspace() {
  const model = useModelStore((s) => s.model);
  const filePath = useModelStore((s) => s.filePath);
  const isDirty = useModelStore((s) => s.isDirty);
  const modelRevision = useModelStore((s) => s.modelRevision);
  const pastLen = useModelStore((s) => s.past.length);
  const futureLen = useModelStore((s) => s.future.length);
  const selectedMemberId = useModelStore((s) => s.selectedMemberId);
  const selectedJointId = useModelStore((s) => s.selectedJointId);
  const markSaved = useModelStore((s) => s.markSaved);
  const selectMember = useModelStore((s) => s.selectMember);
  const clearSelection = useModelStore((s) => s.clearSelection);
  const updateMemberSection = useModelStore((s) => s.updateMemberSection);
  const updateMemberLb = useModelStore((s) => s.updateMemberLb);
  const updateJointRestraint = useModelStore((s) => s.updateJointRestraint);
  const autoFixBaseSupports = useModelStore((s) => s.autoFixBaseSupports);
  const undo = useModelStore((s) => s.undo);
  const redo = useModelStore((s) => s.redo);

  const analysis = useResultsStore((s) => s.analysis);
  const sniReport = useResultsStore((s) => s.sniReport);
  const analyzedRevision = useResultsStore((s) => s.analyzedRevision);
  const isSolving = useResultsStore((s) => s.isSolving);
  const error = useResultsStore((s) => s.error);
  const dismissError = useResultsStore((s) => s.dismissError);
  const runFullAnalysis = useResultsStore((s) => s.runFullAnalysis);

  const navMode = useUiStore((s) => s.navMode);
  const explorerTab = useUiStore((s) => s.explorerTab);
  const activeModal = useUiStore((s) => s.activeModal);
  const tableDrawerOpen = useUiStore((s) => s.tableDrawerOpen);
  const unitSystem = useUiStore((s) => s.unitSystem);
  const setScreen = useUiStore((s) => s.setScreen);
  const setNavMode = useUiStore((s) => s.setNavMode);
  const setExplorerTab = useUiStore((s) => s.setExplorerTab);
  const openModal = useUiStore((s) => s.openModal);
  const toggleTableDrawer = useUiStore((s) => s.toggleTableDrawer);
  const toggleUnitSystem = useUiStore((s) => s.toggleUnitSystem);
  const showToast = useUiStore((s) => s.showToast);

  const cameraPreset = useViewportStore((s) => s.cameraPreset);
  const splitView = useViewportStore((s) => s.splitView);
  const showExtruded = useViewportStore((s) => s.showExtruded);
  const showSupports = useViewportStore((s) => s.showSupports);
  const showLoads = useViewportStore((s) => s.showLoads);
  const showLabels = useViewportStore((s) => s.showLabels);
  const showDeformed = useViewportStore((s) => s.showDeformed);
  const showDcrHeatmap = useViewportStore((s) => s.showDcrHeatmap);
  const activeDiagram = useViewportStore((s) => s.activeDiagram);
  const diagramScale = useViewportStore((s) => s.diagramScale);
  const deformScale = useViewportStore((s) => s.deformScale);
  const animateDeform = useViewportStore((s) => s.animateDeform);
  const activeComboIndex = useViewportStore((s) => s.activeComboIndex);
  const leftPanelOpen = useViewportStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useViewportStore((s) => s.rightPanelOpen);
  const setCameraPreset = useViewportStore((s) => s.setCameraPreset);
  const setSplitView = useViewportStore((s) => s.setSplitView);
  const setActiveDiagram = useViewportStore((s) => s.setActiveDiagram);
  const setDiagramScale = useViewportStore((s) => s.setDiagramScale);
  const toggleFlag = useViewportStore((s) => s.toggleFlag);
  const setDeformScale = useViewportStore((s) => s.setDeformScale);
  const setActiveComboIndex = useViewportStore((s) => s.setActiveComboIndex);
  const setShowDeformed = useViewportStore((s) => s.setShowDeformed);
  const setShowDcrHeatmap = useViewportStore((s) => s.setShowDcrHeatmap);

  const isStale = analysis !== null && analyzedRevision !== modelRevision;
  const activeCombo = analysis?.combos[activeComboIndex] ?? null;
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const selectedMember = model?.members.find((m) => m.id === selectedMemberId) ?? null;
  const selectedMemberSec = selectedMember
    ? model?.sections.find((s) => s.id === selectedMember.section_id) ?? null
    : null;
  const selectedMemberMat = selectedMember
    ? model?.materials.find((m) => m.id === selectedMember.material_id) ?? null
    : null;
  const selectedMemberDesign = selectedMember
    ? sniReport?.members.find((d) => d.member_id === selectedMember.id) ?? null
    : null;
  const selectedJoint = model?.joints.find((j) => j.id === selectedJointId) ?? null;

  const handleRun = async () => {
    const ok = await runFullAnalysis();
    if (ok && navMode === "model") {
      setShowDeformed(true);
      setNavMode("analysis");
    }
  };

  const handleSave = async () => {
    if (!model) return;
    try {
      const res = await tauriClient.saveProjectDialog(model, filePath);
      if (!res) return;
      markSaved(res.path);
      showToast(`Saved ${res.path.split(/[\\/]/).pop()}`, "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleExportS2k = async () => {
    if (!model) return;
    setExportMenuOpen(false);
    try {
      const res = await tauriClient.exportS2kDialog(model);
      if (!res) return;
      showToast("Exported SAP2000 .s2k file", "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleExportXlsx = async () => {
    if (!model || !analysis || !sniReport) return;
    setExportMenuOpen(false);
    try {
      const res = await tauriClient.exportExcelDialog(model, analysis, sniReport);
      if (!res) return;
      showToast("Exported Excel workbook (.xlsx)", "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleExportPdf = async () => {
    if (!model || !analysis || !sniReport) return;
    setExportMenuOpen(false);
    try {
      const res = await tauriClient.exportPdfDialog(model, analysis, sniReport);
      if (!res) return;
      showToast("Exported calculation report (.pdf)", "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  // Global keyboard shortcuts (F5, Ctrl+Z/Y, 1..5, Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "F5") {
        e.preventDefault();
        void handleRun();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      } else if (e.key === "Escape") {
        clearSelection();
      } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        setCameraPreset(VIEW_PRESETS[idx].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!model) return null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F4F6F9]">
      {/* TOP APP BAR (52px — Simplified Guided Stepper) */}
      <header className="z-30 flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/92 px-3 backdrop-blur-md shadow-[0_1px_6px_rgba(15,23,42,0.05)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setScreen("hub")}
            className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100 cursor-pointer"
            title="Back to Project Hub"
          >
            <BrandEmblem size={24} />
            <span className="text-[13px] font-bold tracking-tight text-slate-900">STAR5000</span>
          </button>
          <span className="h-4 w-px bg-slate-200" />
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="truncate font-mono text-[12px] font-semibold text-slate-700">
              {model.name}.star5
            </span>
            {isDirty && <span className="h-2 w-2 rounded-full bg-amber-500" title="Unsaved changes" />}
            {isStale && <StatusBadge label="OUTDATED" tone="warn" />}
          </div>
          <div className="ml-1 flex items-center gap-0.5">
            <Button variant="ghost" size="sm" disabled={pastLen === 0} onClick={undo} title="Undo (Ctrl+Z)">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" disabled={futureLen === 0} onClick={redo} title="Redo (Ctrl+Y)">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* 5-Step Guided Workflow Stepper (Matches Figma Hi-Fi 02) */}
        <div className="hidden xl:flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/90 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]">
          {[
            { id: "grid", step: "1", label: "Grid", active: activeModal === "grid", onClick: () => openModal("grid") },
            { id: "sections", step: "2", label: "Sections", active: activeModal === "section", onClick: () => openModal("section") },
            { id: "loads", step: "3", label: "Loads", active: activeModal === "loads", onClick: () => openModal("loads") },
            {
              id: "analyze",
              step: "4",
              label: "Analyze",
              active: navMode === "analysis" && activeModal === "none",
              onClick: () => {
                if (!analysis) {
                  void handleRun();
                } else {
                  setNavMode("analysis");
                  setShowDeformed(true);
                  setShowDcrHeatmap(false);
                }
              },
            },
            {
              id: "sni",
              step: "5",
              label: "SNI Check",
              active: navMode === "sni" && activeModal === "none",
              onClick: () => {
                if (!sniReport) {
                  void runFullAnalysis().then((ok) => {
                    if (ok) {
                      setNavMode("sni");
                      setShowDcrHeatmap(true);
                      setShowDeformed(false);
                    }
                  });
                } else {
                  setNavMode("sni");
                  setShowDcrHeatmap(true);
                  setShowDeformed(false);
                }
              },
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-all cursor-pointer ${
                item.active
                  ? "bg-white text-slate-900 shadow-[0_2px_6px_rgba(15,23,42,0.1),inset_0_1px_0_#fff]"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                  item.active ? "bg-blue-600 text-white" : "bg-slate-300/80 text-slate-600"
                }`}
              >
                {item.step}
              </span>
              {item.label}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleSave} title="Save .star5 (Ctrl+S)">
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setExportMenuOpen((v) => !v)}
              title="Export .s2k / Excel / PDF"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Export
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </Button>
            {exportMenuOpen && (
              <div
                className="glass-panel absolute right-0 top-9 z-40 w-[210px] rounded-xl p-1.5 space-y-0.5 text-[12px]"
                onMouseLeave={() => setExportMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={handleExportS2k}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600" />
                  SAP2000 Text (.s2k)
                </button>
                <button
                  type="button"
                  disabled={!analysis || !sniReport}
                  onClick={handleExportXlsx}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Excel Workbook (.xlsx)
                </button>
                <button
                  type="button"
                  disabled={!analysis || !sniReport}
                  onClick={handleExportPdf}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-red-600" />
                  Report PDF (.pdf)
                </button>
              </div>
            )}
          </div>
          <Button variant="primary" size="sm" onClick={handleRun} disabled={isSolving}>
            {isSolving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {isSolving ? "Solving..." : "Run Analysis"}
          </Button>
        </div>
      </header>

      {/* MAIN WORKSPACE BODY */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Far-Left Dark Icon Rail (48px) */}
        <nav className="dark-anchor z-20 flex w-[48px] shrink-0 flex-col items-center justify-between py-2.5 text-slate-400">
          <div className="flex flex-col items-center gap-2">
            <RailButton
              active={false}
              title="Project Hub"
              onClick={() => setScreen("hub")}
            >
              <Home className="h-4 w-4" />
            </RailButton>
            <div className="h-px w-6 bg-slate-700/70 my-0.5" />
            <RailButton
              active={navMode === "model"}
              title="Model Studio"
              onClick={() => {
                setNavMode("model");
                setShowDeformed(false);
                setShowDcrHeatmap(false);
              }}
            >
              <Box className="h-4 w-4" />
            </RailButton>
            <RailButton
              active={navMode === "analysis"}
              title="Analysis & Deformed Shape"
              onClick={() => {
                setNavMode("analysis");
                if (analysis) {
                  setShowDeformed(true);
                  setShowDcrHeatmap(false);
                }
              }}
            >
              <Activity className="h-4 w-4" />
            </RailButton>
            <RailButton
              active={navMode === "sni"}
              title="SNI 1729:2020 Design Check"
              onClick={() => {
                setNavMode("sni");
                if (sniReport) {
                  setShowDcrHeatmap(true);
                  setShowDeformed(false);
                }
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </RailButton>
          </div>
          <div className="flex flex-col items-center gap-2">
            <RailButton
              active={leftPanelOpen}
              title="Toggle Explorer"
              onClick={() => toggleFlag("leftPanelOpen")}
            >
              <PanelLeft className="h-4 w-4" />
            </RailButton>
            <RailButton
              active={rightPanelOpen}
              title="Toggle Inspector"
              onClick={() => toggleFlag("rightPanelOpen")}
            >
              <PanelRight className="h-4 w-4" />
            </RailButton>
          </div>
        </nav>

        {/* CENTER 3D / SPLIT ORTHO VIEWPORT */}
        <main className="relative flex-1 overflow-hidden">
          {splitView ? <SplitOrthoView /> : <Viewport3D />}

          {/* Floating Top-Center View Switcher Pill */}
          <div className="glass-dock absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl p-1">
            {VIEW_PRESETS.map((vp) => {
              const active = !splitView && cameraPreset === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setCameraPreset(vp.id)}
                  title={`Shortcut: ${vp.key}`}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white shadow-[0_2px_6px_rgba(15,23,42,0.28)]"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  {vp.label}
                </button>
              );
            })}
            <span className="h-4 w-px bg-slate-300/80 mx-0.5" />
            <button
              type="button"
              onClick={() => setSplitView(!splitView)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                splitView
                  ? "bg-blue-600 text-white shadow-[0_2px_8px_rgba(37,99,235,0.38)]"
                  : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
              }`}
            >
              Split
            </button>
          </div>

          {/* Pre-Flight / Solver Error Banner with 1-Click Auto-Fix */}
          {error && (
            <div className="glass-panel absolute left-1/2 top-16 z-30 flex -translate-x-1/2 max-w-[540px] items-center gap-3 rounded-xl border border-red-300 bg-red-50/95 px-4 py-2.5 text-[12px] text-red-900 shadow-lg">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{error.code}</div>
                <div className="text-[11px] text-red-800">{error.message}</div>
              </div>
              {error.recovery_hint === "AUTO_FIX_FIXED_SUPPORTS" && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    autoFixBaseSupports();
                    dismissError();
                    showToast("Assigned Fixed supports to base joints", "success");
                  }}
                >
                  Auto-Fix
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={dismissError}>
                Dismiss
              </Button>
            </div>
          )}

          {/* Left Floating Glass Panel: Model Explorer */}
          {leftPanelOpen && (
            <aside className="glass-panel absolute left-3 top-3 bottom-3 z-20 flex w-[240px] flex-col overflow-hidden rounded-[14px]">
              <div className="border-b border-slate-200/70 px-3 pt-3 pb-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-slate-900">Model Explorer</span>
                  <span className="font-mono text-[10px] font-medium text-slate-500">
                    {model.joints.length}J · {model.members.length}M
                  </span>
                </div>
                <div className="grid grid-cols-2 rounded-lg bg-slate-200/70 p-0.5 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]">
                  {(["model", "loads"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setExplorerTab(tab)}
                      className={`rounded-md py-1 text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                        explorerTab === tab
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto panel-scroll p-2.5 space-y-3 text-[12px]">
                {explorerTab === "model" ? (
                  <>
                    <ExplorerSection
                      title="Grid System"
                      count={`${model.grid.x.length}×${model.grid.y.length}×${model.grid.z.length}`}
                      onEdit={() => openModal("grid")}
                    >
                      <div className="font-mono text-[11px] text-slate-600 space-y-0.5">
                        <div>X: {model.grid.x.map((g) => g.ordinate_m.toFixed(1)).join(", ")} m</div>
                        <div>Y: {model.grid.y.map((g) => g.ordinate_m.toFixed(1)).join(", ")} m</div>
                        <div>Z: {model.grid.z.map((g) => g.ordinate_m.toFixed(1)).join(", ")} m</div>
                      </div>
                    </ExplorerSection>

                    <ExplorerSection
                      title="Materials"
                      count={String(model.materials.length)}
                      onEdit={() => openModal("material")}
                    >
                      {model.materials.map((m) => (
                        <div key={m.id} className="flex items-center justify-between text-[11px] py-0.5">
                          <span className="font-medium text-slate-800">{m.name}</span>
                          <span className="font-mono text-slate-500">Fy {formatStressMpa(m.fy_pa)}</span>
                        </div>
                      ))}
                    </ExplorerSection>

                    <ExplorerSection
                      title="Frame Sections"
                      count={String(model.sections.length)}
                      onEdit={() => openModal("section")}
                    >
                      {model.sections.map((s) => (
                        <div key={s.id} className="flex items-center gap-2 py-0.5">
                          <SteelSectionIcon shape={s.shape} size={18} />
                          <span className="truncate font-mono text-[11px] text-slate-700">{s.name}</span>
                        </div>
                      ))}
                    </ExplorerSection>

                    <ExplorerSection title="Members" count={String(model.members.length)}>
                      <div className="max-h-[210px] overflow-y-auto panel-scroll space-y-0.5 pr-1">
                        {model.members.map((mem) => {
                          const dcr = sniReport?.members.find((d) => d.member_id === mem.id)?.governing_dcr;
                          const active = mem.id === selectedMemberId;
                          return (
                            <button
                              key={mem.id}
                              type="button"
                              onClick={() => selectMember(mem.id)}
                              className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                                active
                                  ? "bg-blue-600 text-white font-semibold"
                                  : "text-slate-700 hover:bg-slate-200/70"
                              }`}
                            >
                              <span className="font-mono">{mem.id}</span>
                              <span className={`font-mono text-[10px] ${active ? "text-blue-100" : dcr && dcr > 1 ? "text-red-600 font-semibold" : "text-slate-500"}`}>
                                {dcr !== undefined ? `DCR ${dcr.toFixed(2)}` : mem.role.replace("_", " ")}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </ExplorerSection>
                  </>
                ) : (
                  <>
                    <ExplorerSection title="Load Patterns" count={String(model.load_patterns.length)}>
                      {model.load_patterns.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-[11px] py-0.5">
                          <span className="font-medium text-slate-800">{p.name}</span>
                          <span className="font-mono text-slate-500">SW×{p.self_weight_multiplier.toFixed(1)}</span>
                        </div>
                      ))}
                    </ExplorerSection>

                    <ExplorerSection title="Combinations" count={String(model.combinations.length)}>
                      <div className="space-y-1">
                        {model.combinations.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setActiveComboIndex(idx)}
                            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                              activeComboIndex === idx
                                ? "bg-slate-900 text-white font-semibold"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            <span className="truncate">{c.name}</span>
                          </button>
                        ))}
                      </div>
                    </ExplorerSection>

                    <ExplorerSection
                      title="Member Loads"
                      count={String(model.member_loads.length)}
                      onEdit={() => openModal("loads")}
                    >
                      <div className="max-h-[180px] overflow-y-auto panel-scroll space-y-1 text-[10px] font-mono text-slate-600">
                        {model.member_loads.slice(0, 24).map((ml, i) => (
                          <div key={`${ml.member_id}-${ml.pattern_id}-${i}`} className="flex justify-between">
                            <span>{ml.member_id} · {ml.pattern_id}</span>
                            <span>{formatLineLoad(ml.stations[0]?.load_n_m ?? 0, unitSystem)}</span>
                          </div>
                        ))}
                      </div>
                    </ExplorerSection>
                  </>
                )}
              </div>
            </aside>
          )}

          {/* Right Floating Glass Panel: Contextual Inspector / Analysis / SNI */}
          {rightPanelOpen && (
            <aside className="glass-panel absolute right-3 top-3 bottom-3 z-20 flex w-[294px] flex-col overflow-hidden rounded-[14px]">
              {/* Top Hero Anchor Card (Dark Slate matching Figma) */}
              <div className="dark-hero-card m-2.5 rounded-xl p-3 text-white">
                {selectedMember ? (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.12em] text-blue-300 font-semibold">
                        Selected {selectedMember.role.replace("_", " ")}
                      </div>
                      <div className="font-mono text-[18px] font-bold">{selectedMember.id}</div>
                      <div className="text-[11px] text-slate-300 font-mono">
                        {selectedMemberSec?.name}
                      </div>
                    </div>
                    {selectedMemberSec && (
                      <div className="rounded-lg bg-white p-1">
                        <SteelSectionIcon shape={selectedMemberSec.shape} size={36} />
                      </div>
                    )}
                  </div>
                ) : selectedJoint ? (
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.12em] text-emerald-300 font-semibold">
                      Selected Joint
                    </div>
                    <div className="font-mono text-[18px] font-bold">{selectedJoint.id}</div>
                    <div className="font-mono text-[11px] text-slate-300">
                      ({formatLength(selectedJoint.x, unitSystem)}, {formatLength(selectedJoint.y, unitSystem)}, {formatLength(selectedJoint.z, unitSystem)})
                    </div>
                  </div>
                ) : sniReport ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                        SNI 1729:2020 Max DCR
                      </span>
                      <StatusBadge
                        label={sniReport.all_passed ? "ALL PASS" : `${sniReport.fail_count} FAIL`}
                        tone={sniReport.all_passed ? "safe" : "fail"}
                      />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[26px] font-bold tabular-nums leading-none">
                        {sniReport.max_dcr.toFixed(3)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-300">
                        @{sniReport.critical_member_id}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Model Ready
                    </div>
                    <div className="text-[16px] font-bold">{model.name}</div>
                    <div className="text-[11px] text-slate-300">
                      Click a member or press <span className="font-mono text-blue-300">F5</span> to solve.
                    </div>
                  </div>
                )}
              </div>

              {/* Inspector Body */}
              <div className="flex-1 overflow-y-auto panel-scroll px-3 pb-3 space-y-3.5 text-[12px]">
                {selectedMember && selectedMemberSec && selectedMemberMat ? (
                  <>
                    <div className="space-y-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">Assigned Section</span>
                        <select
                          className="input-inset w-full rounded-lg px-2.5 py-1.5 font-mono text-[12px]"
                          value={selectedMember.section_id}
                          onChange={(e) => updateMemberSection(selectedMember.id, e.target.value)}
                        >
                          {model.sections.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">Unbraced Length Lb (m)</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          className="input-inset w-full rounded-lg px-2.5 py-1.5 font-mono text-[12px] tabular-nums"
                          value={selectedMember.lb_m ?? ""}
                          placeholder="Auto (full length)"
                          onChange={(e) => {
                            const val = e.target.value === "" ? null : Math.max(0.1, Number(e.target.value));
                            updateMemberLb(selectedMember.id, val);
                          }}
                        />
                      </label>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5 space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between"><span className="text-slate-500">Material</span><span>{selectedMemberMat.name}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Area A</span><span>{(selectedMemberSec.props.area * 1e4).toFixed(2)} cm²</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Inertia Ix</span><span>{(selectedMemberSec.props.ix * 1e8).toFixed(0)} cm⁴</span></div>
                    </div>

                    {selectedMemberDesign && (
                      <div className="space-y-2.5 border-t border-slate-200/80 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            SNI 1729:2020 Check
                          </span>
                          <StatusBadge
                            label={dcrStatusLabel(selectedMemberDesign.status)}
                            tone={dcrStatusToTone(selectedMemberDesign.status)}
                          />
                        </div>
                        <DcrMeter label="Flexure (Ch. F)" dcr={selectedMemberDesign.dcr_flexure} />
                        <DcrMeter label="Shear (Ch. G)" dcr={selectedMemberDesign.dcr_shear} />
                        <DcrMeter label="Axial (Ch. E3)" dcr={selectedMemberDesign.dcr_axial} />
                        <DcrMeter label="P-M (Ch. H1-1)" dcr={selectedMemberDesign.dcr_interaction} />

                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Step-by-Step Equations
                          </div>
                          {selectedMemberDesign.steps.map((st, idx) => (
                            <div
                              key={idx}
                              className="rounded-lg border border-slate-200 bg-white/90 p-2 space-y-0.5 text-[10px]"
                            >
                              <div className="font-semibold text-blue-700">{st.clause}</div>
                              <div className="font-mono text-slate-500 leading-snug">{st.formula}</div>
                              <div className="font-mono text-slate-800">{st.value}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : selectedJoint ? (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-medium text-slate-500">Support Restraint</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        {
                          label: "Fixed",
                          r: { ux: true, uy: true, uz: true, rx: true, ry: true, rz: true },
                        },
                        {
                          label: "Pinned",
                          r: { ux: true, uy: true, uz: true, rx: false, ry: false, rz: false },
                        },
                        {
                          label: "Free",
                          r: { ux: false, uy: false, uz: false, rx: false, ry: false, rz: false },
                        },
                      ].map((opt) => (
                        <Button
                          key={opt.label}
                          variant="secondary"
                          size="sm"
                          onClick={() => updateJointRestraint(selectedJoint.id, opt.r)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Combo selector + Global Equilibrium + Summary */}
                    {analysis && activeCombo ? (
                      <div className="space-y-3">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-slate-500">Active Combination</span>
                          <select
                            className="input-inset w-full rounded-lg px-2.5 py-1.5 font-mono text-[12px]"
                            value={activeComboIndex}
                            onChange={(e) => setActiveComboIndex(Number(e.target.value))}
                          >
                            {analysis.combos.map((c, idx) => (
                              <option key={c.combo_id} value={idx}>
                                {c.combo_name}
                              </option>
                            ))}
                          </select>
                        </label>

                        {/* Equilibrium Verification Card (40% UAS Rubric!) */}
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Global Equilibrium
                            </span>
                            <span className="font-mono text-[10px] font-bold text-emerald-700">
                              Δ {activeCombo.equilibrium.max_force_diff_pct.toFixed(4)}%
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-2 font-mono text-[10px] text-emerald-900/80 tabular-nums">
                            <span>ΣFz: {formatForce(activeCombo.equilibrium.applied_force[2], unitSystem)}</span>
                            <span>ΣRz: {formatForce(activeCombo.equilibrium.reaction_force[2], unitSystem)}</span>
                            <span>δmax: {formatDispMm(activeCombo.max_translation_m)}</span>
                            <span>{analysis.solve_time_ms.toFixed(2)} ms</span>
                          </div>
                        </div>

                        {showDeformed && (
                          <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-700">Deform Scale</span>
                              <span className="font-mono font-semibold text-blue-700">{deformScale}×</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={120}
                              value={deformScale}
                              onChange={(e) => setDeformScale(Number(e.target.value))}
                              className="w-full accent-blue-600"
                            />
                            <ToggleSwitch
                              label="Animate Deformed Shape"
                              checked={animateDeform}
                              onChange={() => toggleFlag("animateDeform")}
                            />
                          </div>
                        )}

                        {sniReport && (
                          <div className="space-y-2 border-t border-slate-200/80 pt-2.5">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              Serviceability
                            </div>
                            <DcrMeter
                              label={`Beam Sag (${sniReport.serviceability.governing_beam_id || "—"})`}
                              dcr={sniReport.serviceability.beam_dcr}
                              limitText="L/240"
                            />
                            <DcrMeter
                              label="Story Drift"
                              dcr={sniReport.serviceability.drift_dcr}
                              limitText="H/400"
                            />

                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 pt-2">
                              Critical Members
                            </div>
                            <div className="space-y-1">
                              {[...sniReport.members]
                                .sort((a, b) => b.governing_dcr - a.governing_dcr)
                                .slice(0, 6)
                                .map((m) => (
                                  <button
                                    key={m.member_id}
                                    type="button"
                                    onClick={() => selectMember(m.member_id)}
                                    className="flex w-full items-center justify-between rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1.5 text-[11px] hover:border-blue-300 cursor-pointer"
                                  >
                                    <span className="font-mono font-semibold text-slate-800">
                                      {m.member_id}
                                      <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                                        {formatMoment(m.demand_mux_nm, unitSystem, 1)}
                                      </span>
                                    </span>
                                    <StatusBadge
                                      label={m.governing_dcr.toFixed(2)}
                                      tone={dcrStatusToTone(m.status)}
                                    />
                                  </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-2">
                              <Button variant="secondary" size="sm" onClick={handleExportPdf}>
                                <FileText className="h-3.5 w-3.5 text-red-600" />
                                PDF Report
                              </Button>
                              <Button variant="secondary" size="sm" onClick={handleExportXlsx}>
                                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                                Excel .xlsx
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Display Layers
                        </div>
                        <div className="space-y-0.5">
                          <ToggleSwitch
                            label="Extruded 3D Profiles"
                            checked={showExtruded}
                            onChange={() => toggleFlag("showExtruded")}
                          />
                          <ToggleSwitch
                            label="Support Restraints"
                            checked={showSupports}
                            onChange={() => toggleFlag("showSupports")}
                          />
                          <ToggleSwitch
                            label="Load Arrows"
                            checked={showLoads}
                            onChange={() => toggleFlag("showLoads")}
                          />
                          <ToggleSwitch
                            label="Member Labels"
                            checked={showLabels}
                            onChange={() => toggleFlag("showLabels")}
                          />
                        </div>
                        <div className="pt-2">
                          <Button variant="primary" className="w-full" onClick={handleRun} disabled={isSolving}>
                            <Zap className="h-3.5 w-3.5" />
                            Run 3D Analysis (F5)
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </aside>
          )}

          {/* Floating Diagram Selector Pill (shown when analysis is ready and not in split view) */}
          {analysis && !splitView && !tableDrawerOpen && (
            <div className="glass-dock absolute bottom-[62px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl px-2 py-1">
              {(
                [
                  { id: "none", label: "Off" },
                  { id: "m3", label: "M3-3" },
                  { id: "m2", label: "M2-2" },
                  { id: "v2", label: "V2-2" },
                  { id: "v3", label: "V3-3" },
                  { id: "n", label: "Axial N" },
                  { id: "t", label: "Torsion" },
                ] as { id: DiagramType; label: string }[]
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setActiveDiagram(d.id)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                    activeDiagram === d.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {d.label}
                </button>
              ))}
              {activeDiagram !== "none" && (
                <div className="ml-1 flex items-center gap-1.5 border-l border-slate-300/70 pl-2">
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.1}
                    value={diagramScale}
                    onChange={(e) => setDiagramScale(Number(e.target.value))}
                    className="w-16 accent-blue-600"
                    title="Diagram scale"
                  />
                </div>
              )}
            </div>
          )}

          {/* Floating Bottom-Center Glass CAD Dock */}
          {!tableDrawerOpen && (
            <div className="glass-dock absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl p-1.5">
              <DockToggle
                active={showExtruded}
                label="Extrude 3D"
                onClick={() => toggleFlag("showExtruded")}
              >
                <Layers className="h-3.5 w-3.5" />
              </DockToggle>
              <DockToggle
                active={showSupports}
                label="Supports"
                onClick={() => toggleFlag("showSupports")}
              >
                <Anchor className="h-3.5 w-3.5" />
              </DockToggle>
              <DockToggle
                active={showLoads}
                label="Loads"
                onClick={() => openModal("loads")}
              >
                <Flame className="h-3.5 w-3.5" />
              </DockToggle>
              <DockToggle
                active={showLabels}
                label="Labels"
                onClick={() => toggleFlag("showLabels")}
              >
                <Tag className="h-3.5 w-3.5" />
              </DockToggle>
              <div className="mx-1 h-5 w-px bg-slate-300/80" />
              <DockToggle
                active={showDeformed}
                disabled={!analysis}
                label="Deformed"
                onClick={() => toggleFlag("showDeformed")}
              >
                <Activity className="h-3.5 w-3.5" />
              </DockToggle>
              <DockToggle
                active={showDcrHeatmap}
                disabled={!sniReport}
                label="DCR Map"
                onClick={() => toggleFlag("showDcrHeatmap")}
              >
                <Eye className="h-3.5 w-3.5" />
              </DockToggle>
              <DockToggle
                active={tableDrawerOpen}
                disabled={!analysis}
                label="Tables"
                onClick={toggleTableDrawer}
              >
                <Table2 className="h-3.5 w-3.5" />
              </DockToggle>
            </div>
          )}

          {/* Collapsible Results Table Drawer */}
          {tableDrawerOpen && <ResultsTableDrawer />}
        </main>
      </div>

      {/* Engineering Setup Modals (Figma Hi-Fi 04) */}
      {activeModal === "grid" && <GridModal />}
      {activeModal === "material" && <MaterialModal />}
      {activeModal === "section" && <SectionModal />}
      {activeModal === "loads" && <LoadsModal />}

      {/* BOTTOM STATUS BAR (28px) */}
      <footer className="flex h-[28px] shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 font-mono text-[11px] text-slate-600">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 uppercase">{cameraPreset.replace("_", " ")}</span>
          <span className="text-slate-300">|</span>
          <span>{model.joints.length} Joints · {model.members.length} Members</span>
          {analysis && (
            <>
              <span className="text-slate-300">|</span>
              <span className="text-emerald-700 font-semibold">
                Solved {analysis.solve_time_ms.toFixed(2)} ms · Eq {activeCombo?.equilibrium.passed ? "PASS" : "CHECK"}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={toggleUnitSystem}
          className="rounded px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
          title="Switch display units"
        >
          GLOBAL · {unitLabel(unitSystem)}
        </button>
      </footer>
    </div>
  );
}

function RailButton({
  active,
  title,
  onClick,
  children,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all cursor-pointer ${
        active
          ? "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.3)]"
          : "text-slate-400 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function ExplorerSection({
  title,
  count,
  onEdit,
  children,
}: {
  title: string;
  count: string;
  onEdit?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
        <span>{title}</span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">{count}</span>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="rounded p-0.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
              title={`Edit ${title}`}
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

function DockToggle({
  active,
  disabled = false,
  label,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? "bg-slate-900 text-white shadow-[0_3px_8px_rgba(15,23,42,0.28),inset_0_1px_0_rgba(255,255,255,0.16)]"
          : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-900"
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}
