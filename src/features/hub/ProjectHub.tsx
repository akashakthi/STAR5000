import {
  Box,
  FileCode2,
  FolderOpen,
  Grid3X3,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import { tauriClient } from "../../api/tauriClient";
import { BrandEmblem } from "../../components/BrandEmblem";
import { Button, StatusBadge } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useResultsStore } from "../../stores/useResultsStore";
import { useUiStore } from "../../stores/useUiStore";

const TEMPLATES = [
  {
    id: "4story_reference",
    title: "4-Story Steel Frame",
    meta: "2×2 bays · 45 joints · 84 members",
    icon: Layers,
    accent: "from-blue-500 to-blue-700",
  },
  {
    id: "1story_uas",
    title: "1-Story Portal (UAS)",
    meta: "1×1 bay · 6×5×4 m · BJ 41",
    icon: Box,
    accent: "from-emerald-500 to-emerald-700",
  },
  {
    id: "2d_portal",
    title: "2D Moment Portal",
    meta: "8.0 m span · 4.5 m height",
    icon: Grid3X3,
    accent: "from-amber-500 to-amber-600",
  },
  {
    id: "blank_grid",
    title: "Blank Grid Wizard",
    meta: "Custom X / Y / Z coordinates",
    icon: Plus,
    accent: "from-slate-600 to-slate-800",
  },
];

const SHOWCASE_PROJECTS = [
  {
    id: "4story_reference",
    file: "SteelFrame_4Story.star5",
    image: "/renders/4story_steel.jpg",
    spec: "2×2 Bays · 4 Floors · H 250 / WF 300",
    badge: "REFERENCE" as const,
    tone: "info" as const,
  },
  {
    id: "1story_uas",
    file: "Portal_1Story_UAS.star5",
    image: "/renders/1story_portal.jpg",
    spec: "6×5×4 m · H 200 / WF 300 · BJ 41",
    badge: "SAFE · 0.70" as const,
    tone: "safe" as const,
  },
  {
    id: "warehouse_2bay",
    file: "Warehouse_2Bay.star5",
    image: "/renders/warehouse_frame.jpg",
    spec: "2×2 Bays · 16×12×5.5 m · WF 350",
    badge: "TEMPLATE" as const,
    tone: "neutral" as const,
  },
];

export function ProjectHub() {
  const setLoadedModel = useModelStore((s) => s.setLoadedModel);
  const clearResults = useResultsStore((s) => s.clearResults);
  const setScreen = useUiStore((s) => s.setScreen);
  const setNavMode = useUiStore((s) => s.setNavMode);
  const showToast = useUiStore((s) => s.showToast);

  const openTemplate = async (templateId: string) => {
    try {
      const model = await tauriClient.createTemplate(templateId);
      clearResults();
      setLoadedModel(model, null);
      setNavMode("model");
      setScreen("studio");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleOpenStar5 = async () => {
    try {
      const opened = await tauriClient.openProjectDialog();
      if (!opened) return;
      clearResults();
      setLoadedModel(opened.model, opened.path);
      setNavMode("model");
      setScreen("studio");
      showToast(`Opened ${opened.model.name}`, "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleImportS2k = async () => {
    try {
      const imported = await tauriClient.importS2kDialog();
      if (!imported) return;
      clearResults();
      setLoadedModel(imported.model, null);
      setNavMode("model");
      setScreen("studio");
      showToast(
        imported.warnings.length
          ? `Imported .s2k (${imported.warnings.length} notes)`
          : "Imported SAP2000 .s2k model",
        "success",
      );
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#F4F6F9]">
      {/* Dark Midnight Slate Sidebar (Hi-Fi 01) */}
      <aside className="dark-anchor flex w-[256px] shrink-0 flex-col justify-between p-4 text-slate-200">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1 pt-1">
            <BrandEmblem size={30} />
            <div>
              <div className="text-[15px] font-bold tracking-tight text-white">STAR5000</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
                SNI 1729:2020 Studio
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Workspace
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-blue-600/20 px-3 py-2 text-[13px] font-medium text-white border border-blue-500/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <LayoutGrid className="h-4 w-4 text-blue-400" />
              Projects &amp; Templates
            </div>
            <button
              type="button"
              onClick={handleOpenStar5}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-slate-300 hover:bg-white/6 hover:text-white transition-colors cursor-pointer"
            >
              <FolderOpen className="h-4 w-4 text-slate-400" />
              Open .star5 File
            </button>
            <button
              type="button"
              onClick={handleImportS2k}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-slate-300 hover:bg-white/6 hover:text-white transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4 text-slate-400" />
              Import SAP2000 .s2k
            </button>
          </nav>

          <nav className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Engine Spec
            </div>
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>Solver</span>
                <span className="font-mono text-slate-200">6-DOF LU</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Design Code</span>
                <span className="font-mono text-slate-200">SNI 1729:2020</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Interchange</span>
                <span className="font-mono text-blue-300">.star5 · .s2k</span>
              </div>
            </div>
          </nav>
        </div>

        <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 px-3 py-2.5 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-700 flex items-center justify-center text-[11px] font-bold text-white shadow-inner">
            U
          </div>
          <div className="min-w-0">
            <div className="truncate text-[12px] font-semibold text-white">Offline Desktop</div>
            <div className="truncate text-[10px] text-emerald-400 flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block" />
              Rust Core Ready
            </div>
          </div>
        </div>
      </aside>

      {/* Main Clean Grid Content */}
      <main className="cad-grid-bg flex-1 overflow-y-auto panel-scroll">
        <div className="mx-auto max-w-[1140px] px-8 py-7 space-y-7">
          {/* Header */}
          <header className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-[24px] font-bold tracking-tight text-slate-900">Projects</h1>
              <p className="text-[13px] text-slate-500">
                Launch a verified steel frame template or open a saved project.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="secondary" onClick={handleImportS2k}>
                <FileCode2 className="h-4 w-4 text-slate-500" />
                Import .s2k
              </Button>
              <Button variant="primary" onClick={() => openTemplate("4story_reference")}>
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            </div>
          </header>

          {/* Quick Start Templates */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Quick Start Templates
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => openTemplate(tpl.id)}
                    className="card-elevated rounded-[14px] p-4 text-left flex flex-col gap-3 cursor-pointer"
                  >
                    <div
                      className={`h-10 w-10 rounded-xl bg-gradient-to-br ${tpl.accent} text-white flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.3)]`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900">{tpl.title}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">{tpl.meta}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Featured / Recent 3D Steel Projects */}
          <section className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Verified Starter Models
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SHOWCASE_PROJECTS.map((proj) => (
                <button
                  key={proj.file}
                  type="button"
                  onClick={() => openTemplate(proj.id)}
                  className="card-elevated group overflow-hidden rounded-[14px] text-left cursor-pointer"
                >
                  <div className="relative h-[168px] w-full overflow-hidden bg-slate-100 border-b border-slate-200/80">
                    <img
                      src={proj.image}
                      alt={proj.file}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[12px] font-semibold text-slate-900">
                        {proj.file}
                      </span>
                      <StatusBadge label={proj.badge} tone={proj.tone} />
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">{proj.spec}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
