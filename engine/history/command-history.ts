import { create } from "zustand";
import type { StudioDocument } from "@/types/studio";

const MAX_HISTORY_ENTRIES = 50;

export interface EditorHistoryState {
  document: StudioDocument | null;
  past: StudioDocument[];
  future: StudioDocument[];
  selectedLayerId: string | null;
  selectedPhotoIndex: number | null;
  lastSavedAt: number | null;
  dirty: boolean;

  initDocument: (doc: StudioDocument) => void;
  updateDocument: (
    updater: (prev: StudioDocument) => StudioDocument,
    options?: { recordHistory?: boolean; mergeKey?: string },
  ) => void;
  commitSnapshot: (snapshotBeforeChange: StudioDocument) => void;
  undo: () => void;
  redo: () => void;
  resetHistory: () => void;
  selectLayer: (id: string | null) => void;
  selectPhoto: (index: number | null) => void;
  markSaved: (timestamp?: number) => void;
  clearDocument: () => void;
}

let lastMergeKey: string | null = null;
let lastMergeTime = 0;

export const useEditorStore = create<EditorHistoryState>((set, get) => ({
  document: null,
  past: [],
  future: [],
  selectedLayerId: null,
  selectedPhotoIndex: null,
  lastSavedAt: null,
  dirty: false,

  initDocument: (doc) => {
    lastMergeKey = null;
    set({
      document: structuredClone(doc),
      past: [],
      future: [],
      selectedLayerId: null,
      selectedPhotoIndex: null,
      dirty: false,
    });
  },

  updateDocument: (updater, options) => {
    const current = get().document;
    if (!current) return;
    const next = updater(current);
    if (next === current) return;

    const recordHistory = options?.recordHistory ?? true;
    const now = Date.now();
    const mergeKey = options?.mergeKey;

    if (!recordHistory) {
      set({ document: { ...next, updatedAt: now }, dirty: true });
      return;
    }

    // Group continuous interactions (e.g., slider drags) within 600ms under the same mergeKey
    const shouldMerge =
      Boolean(mergeKey) &&
      mergeKey === lastMergeKey &&
      now - lastMergeTime < 600 &&
      get().past.length > 0;

    lastMergeKey = mergeKey ?? null;
    lastMergeTime = now;

    if (shouldMerge) {
      set({
        document: { ...next, updatedAt: now },
        future: [],
        dirty: true,
      });
      return;
    }

    const nextPast = [...get().past, current];
    if (nextPast.length > MAX_HISTORY_ENTRIES) {
      nextPast.shift();
    }
    set({
      document: { ...next, updatedAt: now },
      past: nextPast,
      future: [],
      dirty: true,
    });
  },

  commitSnapshot: (snapshotBeforeChange) => {
    const current = get().document;
    if (!current) return;
    const nextPast = [...get().past, snapshotBeforeChange];
    if (nextPast.length > MAX_HISTORY_ENTRIES) {
      nextPast.shift();
    }
    set({
      past: nextPast,
      future: [],
      dirty: true,
    });
  },

  undo: () => {
    const { document, past, future } = get();
    if (!document || past.length === 0) return;
    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const nextFuture = [document, ...future].slice(
      0,
      MAX_HISTORY_ENTRIES,
    );
    lastMergeKey = null;
    set({
      document: previous,
      past: nextPast,
      future: nextFuture,
      dirty: true,
    });
  },

  redo: () => {
    const { document, past, future } = get();
    if (!document || future.length === 0) return;
    const next = future[0];
    const nextFuture = future.slice(1);
    const nextPast = [...past, document].slice(
      -MAX_HISTORY_ENTRIES,
    );
    lastMergeKey = null;
    set({
      document: next,
      past: nextPast,
      future: nextFuture,
      dirty: true,
    });
  },

  resetHistory: () => {
    lastMergeKey = null;
    set({ past: [], future: [] });
  },

  selectLayer: (id) => set({ selectedLayerId: id }),
  selectPhoto: (index) => set({ selectedPhotoIndex: index }),
  markSaved: (timestamp = Date.now()) =>
    set({ lastSavedAt: timestamp, dirty: false }),
  clearDocument: () => {
    lastMergeKey = null;
    set({
      document: null,
      past: [],
      future: [],
      selectedLayerId: null,
      selectedPhotoIndex: null,
      lastSavedAt: null,
      dirty: false,
    });
  },
}));
