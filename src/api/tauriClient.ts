import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  AnalysisResults,
  DesignOptions,
  DiagnosticReport,
  SectionProperties,
  SectionShape,
  SniDesignReport,
  SteelMaterial,
  SteelSection,
  StructuralModel,
} from "../types/structural";

export interface CatalogPresets {
  materials: SteelMaterial[];
  sections: SteelSection[];
}

export interface SaveResult {
  path: string;
  bytes: number;
}

export interface S2kImportResult {
  model: StructuralModel;
  warnings: string[];
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function assertTauri() {
  if (!isTauriRuntime()) {
    throw new Error("Desktop engine unavailable. Launch via `npx.cmd tauri dev` or STAR5000.exe.");
  }
}

export const tauriClient = {
  async createTemplate(templateId: string): Promise<StructuralModel> {
    assertTauri();
    return invoke<StructuralModel>("project_create_template", { templateId });
  },

  async openProjectDialog(): Promise<{ path: string; model: StructuralModel } | null> {
    assertTauri();
    const picked = await open({
      multiple: false,
      filters: [{ name: "STAR5000 Project", extensions: ["star5", "json"] }],
    });
    if (!picked || typeof picked !== "string") return null;
    const model = await invoke<StructuralModel>("project_open", { path: picked });
    return { path: picked, model };
  },

  async saveProjectDialog(
    model: StructuralModel,
    currentPath?: string | null,
  ): Promise<SaveResult | null> {
    assertTauri();
    const target =
      currentPath ??
      (await save({
        defaultPath: `${model.name || "STAR5000_Project"}.star5`,
        filters: [{ name: "STAR5000 Project", extensions: ["star5"] }],
      }));
    if (!target) return null;
    return invoke<SaveResult>("project_save", { path: target, model });
  },

  async runPreflight(model: StructuralModel): Promise<DiagnosticReport> {
    assertTauri();
    return invoke<DiagnosticReport>("model_preflight", { model });
  },

  async runAnalysis(model: StructuralModel): Promise<AnalysisResults> {
    assertTauri();
    return invoke<AnalysisResults>("solver_run_analysis", { model });
  },

  async runSniDesign(
    model: StructuralModel,
    analysis: AnalysisResults,
    options: DesignOptions = {
      cb_override: null,
      k_override: null,
      include_b2_amplification: true,
    },
  ): Promise<SniDesignReport> {
    assertTauri();
    return invoke<SniDesignReport>("design_run_sni", { model, analysis, options });
  },

  async exportS2kDialog(model: StructuralModel): Promise<SaveResult | null> {
    assertTauri();
    const target = await save({
      defaultPath: `${model.name || "STAR5000_Model"}.s2k`,
      filters: [{ name: "SAP2000 Text File", extensions: ["s2k"] }],
    });
    if (!target) return null;
    return invoke<SaveResult>("s2k_export_file", { path: target, model });
  },

  async importS2kDialog(): Promise<S2kImportResult | null> {
    assertTauri();
    const picked = await open({
      multiple: false,
      filters: [{ name: "SAP2000 Text File", extensions: ["s2k", "$2k"] }],
    });
    if (!picked || typeof picked !== "string") return null;
    return invoke<S2kImportResult>("s2k_import_file", { path: picked });
  },

  async getCatalogPresets(): Promise<CatalogPresets> {
    assertTauri();
    return invoke<CatalogPresets>("catalog_presets");
  },

  async computeSectionProperties(shape: SectionShape): Promise<SectionProperties> {
    assertTauri();
    return invoke<SectionProperties>("section_compute_properties", { shape });
  },

  async rebuildFromGrid(params: {
    name: string;
    xSpacings: number[];
    ySpacings: number[];
    zHeights: number[];
    material: SteelMaterial;
    columnSection: SteelSection;
    beamSection: SteelSection;
    fixedBase: boolean;
  }): Promise<StructuralModel> {
    assertTauri();
    return invoke<StructuralModel>("model_rebuild_from_grid", params);
  },

  async exportExcelDialog(
    model: StructuralModel,
    analysis: AnalysisResults,
    sni: SniDesignReport,
  ): Promise<SaveResult | null> {
    assertTauri();
    const target = await save({
      defaultPath: `${model.name || "STAR5000"}_Report.xlsx`,
      filters: [{ name: "Excel Workbook", extensions: ["xlsx"] }],
    });
    if (!target) return null;
    return invoke<SaveResult>("report_export_xlsx", { path: target, model, analysis, sni });
  },

  async exportPdfDialog(
    model: StructuralModel,
    analysis: AnalysisResults,
    sni: SniDesignReport,
  ): Promise<SaveResult | null> {
    assertTauri();
    const target = await save({
      defaultPath: `${model.name || "STAR5000"}_Report.pdf`,
      filters: [{ name: "PDF Calculation Report", extensions: ["pdf"] }],
    });
    if (!target) return null;
    return invoke<SaveResult>("report_export_pdf", { path: target, model, analysis, sni });
  },
};
