import { create } from "zustand";
import type { Template, MediaType, ClipEffect, ClipFilter, TextOverlay, DesignCategory, BeforeAfterPair, FloorPlanPin, ProjectMetadata } from "@/types";

export interface MediaItem {
  id: string;
  file?: File;
  filePath?: string;
  previewUrl: string;
  type: MediaType;
  duration: number;
  uploaded: boolean;
  uploading: boolean;
  progress: number;
  // Per-clip settings
  transition_out: string;
  transition_duration: number;
  effect: ClipEffect;
  filter: ClipFilter;
  text_overlay: TextOverlay | null;
  // Design mode fields
  design_category: DesignCategory | null;
  design_label: string | null;
}

type EditorMode = "preset" | "custom";

interface EditorState {
  projectId: string | null;
  title: string;
  template: string;
  musicId: string | null;
  items: MediaItem[];
  mode: EditorMode;
  selectedClipId: string | null;

  // Design mode
  pairs: BeforeAfterPair[];
  floorPlanPins: FloorPlanPin[];
  projectMetadata: ProjectMetadata;

  setProjectId: (id: string) => void;
  setTitle: (title: string) => void;
  setTemplate: (template: string) => void;
  setMusicId: (id: string | null) => void;
  addItems: (items: MediaItem[]) => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, patch: Partial<MediaItem>) => void;
  reorderItems: (from: number, to: number) => void;
  clearItems: () => void;
  setItemDuration: (id: string, duration: number) => void;
  setMode: (mode: EditorMode) => void;
  selectClip: (id: string | null) => void;
  updateClipSettings: (id: string, settings: Partial<Pick<MediaItem, "duration" | "transition_out" | "transition_duration" | "effect" | "filter" | "text_overlay">>) => void;
  setDesignCategory: (mediaId: string, category: DesignCategory | null) => void;
  setDesignLabel: (mediaId: string, label: string) => void;
  setPairs: (pairs: BeforeAfterPair[]) => void;
  addPair: (pair: BeforeAfterPair) => void;
  removePair: (pairId: string) => void;
  setFloorPlanPins: (pins: FloorPlanPin[]) => void;
  addPin: (pin: FloorPlanPin) => void;
  removePin: (pinId: string) => void;
  updatePin: (pinId: string, patch: Partial<FloorPlanPin>) => void;
  setProjectMetadata: (metadata: Partial<ProjectMetadata>) => void;
  reset: () => void;
}

const defaultClipSettings = {
  transition_out: "fade",
  transition_duration: 0.5,
  effect: "none" as ClipEffect,
  filter: "none" as ClipFilter,
  text_overlay: null,
  design_category: null as DesignCategory | null,
  design_label: null as string | null,
};

export const useEditorStore = create<EditorState>((set) => ({
  projectId: null,
  title: "Untitled Project",
  template: "cinematic",
  musicId: null,
  items: [],
  mode: "preset",
  selectedClipId: null,
  pairs: [],
  floorPlanPins: [],
  projectMetadata: {},

  setProjectId: (projectId) => set({ projectId }),
  setTitle: (title) => set({ title }),
  setTemplate: (template) => set({ template }),
  setMusicId: (musicId) => set({ musicId }),
  setMode: (mode) => set({ mode }),
  selectClip: (selectedClipId) => set({ selectedClipId }),

  addItems: (newItems) =>
    set((state) => ({
      items: [
        ...state.items,
        ...newItems.map((i) => ({ ...defaultClipSettings, ...i })),
      ],
    })),

  removeItem: (id) =>
    set((state) => ({ items: state.items.filter((item) => item.id !== id) })),

  updateItem: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) => item.id === id ? { ...item, ...patch } : item),
    })),

  reorderItems: (from, to) =>
    set((state) => {
      const items = [...state.items];
      const [moved] = items.splice(from, 1);
      items.splice(to, 0, moved);
      return { items };
    }),

  clearItems: () => set({ items: [] }),

  setItemDuration: (id, duration) =>
    set((state) => ({
      items: state.items.map((item) => item.id === id ? { ...item, duration } : item),
    })),

  updateClipSettings: (id, settings) =>
    set((state) => ({
      items: state.items.map((item) => item.id === id ? { ...item, ...settings } : item),
    })),

  setDesignCategory: (mediaId, category) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === mediaId ? { ...item, design_category: category } : item
      ),
    })),

  setDesignLabel: (mediaId, label) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === mediaId ? { ...item, design_label: label } : item
      ),
    })),

  setPairs: (pairs) => set({ pairs }),
  addPair: (pair) => set((state) => ({ pairs: [...state.pairs, pair] })),
  removePair: (pairId) => set((state) => ({ pairs: state.pairs.filter((p) => p.id !== pairId) })),

  setFloorPlanPins: (floorPlanPins) => set({ floorPlanPins }),
  addPin: (pin) => set((state) => ({ floorPlanPins: [...state.floorPlanPins, pin] })),
  removePin: (pinId) => set((state) => ({ floorPlanPins: state.floorPlanPins.filter((p) => p.id !== pinId) })),
  updatePin: (pinId, patch) =>
    set((state) => ({
      floorPlanPins: state.floorPlanPins.map((p) => p.id === pinId ? { ...p, ...patch } : p),
    })),

  setProjectMetadata: (metadata) =>
    set((state) => ({ projectMetadata: { ...state.projectMetadata, ...metadata } })),

  reset: () =>
    set({
      projectId: null,
      title: "Untitled Project",
      template: "cinematic",
      musicId: null,
      items: [],
      mode: "preset",
      selectedClipId: null,
      pairs: [],
      floorPlanPins: [],
      projectMetadata: {},
    }),
}));
