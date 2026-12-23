import { create } from "zustand";
import type {
  JointLoad,
  MemberDistributedLoad,
  MemberRole,
  Restraint,
  SteelMaterial,
  SteelSection,
  StructuralModel,
} from "../types/structural";

const MAX_HISTORY = 50;

interface ModelState {
  model: StructuralModel | null;
  filePath: string | null;
  isDirty: boolean;
  modelRevision: number;
  past: StructuralModel[];
  future: StructuralModel[];
  selectedMemberId: string | null;
  selectedJointId: string | null;

  setLoadedModel: (model: StructuralModel, filePath?: string | null) => void;
  markSaved: (filePath: string) => void;
  selectMember: (id: string | null) => void;
  selectJoint: (id: string | null) => void;
  clearSelection: () => void;

  commitModelEdit: (updater: (draft: StructuralModel) => StructuralModel) => void;
  updateMemberSection: (memberId: string, sectionId: string) => void;
  updateMemberLb: (memberId: string, lbM: number | null) => void;
  updateJointRestraint: (jointId: string, restraint: Restraint) => void;
  replaceModelFromGrid: (next: StructuralModel) => void;
  upsertMaterial: (mat: SteelMaterial) => void;
  deleteMaterial: (id: string) => void;
  upsertSection: (sec: SteelSection) => void;
  assignSectionByRole: (role: MemberRole, sectionId: string) => void;
  setMemberLoads: (loads: MemberDistributedLoad[]) => void;
  setJointLoads: (loads: JointLoad[]) => void;
  autoFixBaseSupports: () => void;
  undo: () => void;
  redo: () => void;
}

export const useModelStore = create<ModelState>((set, get) => ({
  model: null,
  filePath: null,
  isDirty: false,
  modelRevision: 0,
  past: [],
  future: [],
  selectedMemberId: null,
  selectedJointId: null,

  setLoadedModel: (model, filePath = null) =>
    set({
      model,
      filePath,
      isDirty: false,
      modelRevision: get().modelRevision + 1,
      past: [],
      future: [],
      selectedMemberId: null,
      selectedJointId: null,
    }),

  markSaved: (filePath) => set({ filePath, isDirty: false }),

  selectMember: (id) => set({ selectedMemberId: id, selectedJointId: null }),
  selectJoint: (id) => set({ selectedJointId: id, selectedMemberId: null }),
  clearSelection: () => set({ selectedMemberId: null, selectedJointId: null }),

  commitModelEdit: (updater) => {
    const { model, past, modelRevision } = get();
    if (!model) return;
    const snapshot = structuredClone(model);
    const next = updater(structuredClone(model));
    set({
      model: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), snapshot],
      future: [],
      isDirty: true,
      modelRevision: modelRevision + 1,
    });
  },

  updateMemberSection: (memberId, sectionId) =>
    get().commitModelEdit((m) => ({
      ...m,
      members: m.members.map((mem) =>
        mem.id === memberId ? { ...mem, section_id: sectionId } : mem,
      ),
    })),

  updateMemberLb: (memberId, lbM) =>
    get().commitModelEdit((m) => ({
      ...m,
      members: m.members.map((mem) =>
        mem.id === memberId ? { ...mem, lb_m: lbM } : mem,
      ),
    })),

  updateJointRestraint: (jointId, restraint) =>
    get().commitModelEdit((m) => ({
      ...m,
      joints: m.joints.map((j) =>
        j.id === jointId ? { ...j, restraint } : j,
      ),
    })),

  replaceModelFromGrid: (next) =>
    get().commitModelEdit(() => next),

  upsertMaterial: (mat) =>
    get().commitModelEdit((m) => {
      const exists = m.materials.some((x) => x.id === mat.id);
      return {
        ...m,
        materials: exists
          ? m.materials.map((x) => (x.id === mat.id ? mat : x))
          : [...m.materials, mat],
      };
    }),

  deleteMaterial: (id) =>
    get().commitModelEdit((m) => {
      if (m.materials.length <= 1) return m;
      const inUse = m.members.some((mem) => mem.material_id === id);
      if (inUse) return m;
      return {
        ...m,
        materials: m.materials.filter((x) => x.id !== id),
      };
    }),

  upsertSection: (sec) =>
    get().commitModelEdit((m) => {
      const exists = m.sections.some((x) => x.id === sec.id);
      return {
        ...m,
        sections: exists
          ? m.sections.map((x) => (x.id === sec.id ? sec : x))
          : [...m.sections, sec],
      };
    }),

  assignSectionByRole: (role, sectionId) =>
    get().commitModelEdit((m) => ({
      ...m,
      members: m.members.map((mem) => {
        const match =
          role === "primary_beam"
            ? mem.role === "primary_beam" || mem.role === "secondary_beam"
            : mem.role === role;
        return match ? { ...mem, section_id: sectionId } : mem;
      }),
    })),

  setMemberLoads: (member_loads) =>
    get().commitModelEdit((m) => ({ ...m, member_loads })),

  setJointLoads: (joint_loads) =>
    get().commitModelEdit((m) => ({ ...m, joint_loads })),

  autoFixBaseSupports: () =>
    get().commitModelEdit((m) => {
      const minZ = Math.min(...m.joints.map((j) => j.z));
      return {
        ...m,
        joints: m.joints.map((j) =>
          Math.abs(j.z - minZ) < 1e-4
            ? { ...j, restraint: { ux: true, uy: true, uz: true, rx: true, ry: true, rz: true } }
            : j,
        ),
      };
    }),

  undo: () => {
    const { past, model, future, modelRevision } = get();
    if (!model || past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      model: previous,
      past: past.slice(0, -1),
      future: [model, ...future.slice(0, MAX_HISTORY - 1)],
      isDirty: true,
      modelRevision: modelRevision + 1,
    });
  },

  redo: () => {
    const { past, model, future, modelRevision } = get();
    if (!model || future.length === 0) return;
    const next = future[0];
    set({
      model: next,
      past: [...past, model],
      future: future.slice(1),
      isDirty: true,
      modelRevision: modelRevision + 1,
    });
  },
}));
