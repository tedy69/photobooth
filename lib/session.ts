import type { FilterPresetId } from "@/types/studio";

export interface Session {
  templateId: string;
  photos: string[];
  photoPresets: (FilterPresetId | null)[];
  retakeIndex: number | null;
}

export type SessionAction =
  | { type: "capture"; src: string; count: number; preset?: FilterPresetId }
  | { type: "retake"; index: number }
  | { type: "replace"; index: number; src: string; preset?: FilterPresetId }
  | { type: "reorder"; fromIndex: number; toIndex: number }
  | { type: "remove"; index: number }
  | { type: "importMany"; srcs: string[]; count: number; preset?: FilterPresetId }
  | { type: "restore"; templateId: string; photos: string[]; photoPresets?: (FilterPresetId | null)[] }
  | { type: "reset"; templateId?: string };

export const initialSession: Session = {
  templateId: "4x1",
  photos: [],
  photoPresets: [],
  retakeIndex: null,
};

export function sessionReducer(state: Session, action: SessionAction): Session {
  if (action.type === "reset") {
    return {
      ...initialSession,
      templateId: action.templateId ?? state.templateId,
    };
  }
  if (action.type === "restore") {
    return {
      templateId: action.templateId,
      photos: [...action.photos],
      photoPresets: action.photos.map((_, index) => action.photoPresets?.[index] ?? null),
      retakeIndex: null,
    };
  }
  if (action.type === "retake") {
    return action.index >= 0 && action.index < state.photos.length
      ? { ...state, retakeIndex: action.index }
      : state;
  }
  if (action.type === "replace") {
    if (
      !action.src ||
      action.index < 0 ||
      action.index >= state.photos.length
    ) {
      return state;
    }
    const photos = [...state.photos];
    const photoPresets = [...state.photoPresets];
    photos[action.index] = action.src;
    photoPresets[action.index] = action.preset ?? null;
    return { ...state, photos, photoPresets, retakeIndex: null };
  }
  if (action.type === "reorder") {
    const { fromIndex, toIndex } = action;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= state.photos.length ||
      toIndex >= state.photos.length
    ) {
      return state;
    }
    const photos = [...state.photos];
    const [moved] = photos.splice(fromIndex, 1);
    photos.splice(toIndex, 0, moved);
    const photoPresets = [...state.photoPresets];
    const [preset] = photoPresets.splice(fromIndex, 1);
    photoPresets.splice(toIndex, 0, preset);
    return { ...state, photos, photoPresets, retakeIndex: null };
  }
  if (action.type === "remove") {
    if (action.index < 0 || action.index >= state.photos.length) return state;
    const photos = state.photos.filter((_, idx) => idx !== action.index);
    return { ...state, photos, photoPresets: state.photoPresets.filter((_, index) => index !== action.index), retakeIndex: null };
  }
  if (action.type === "importMany") {
    const valid = action.srcs.filter(Boolean);
    if (!valid.length) return state;
    const photos = [...state.photos];
    const photoPresets = [...state.photoPresets];
    for (const src of valid) {
      if (photos.length >= action.count) break;
      photos.push(src);
      photoPresets.push(action.preset ?? null);
    }
    return { ...state, photos, photoPresets, retakeIndex: null };
  }
  if (!action.src) return state;
  if (state.retakeIndex !== null) {
    return sessionReducer(state, { type: "replace", index: state.retakeIndex, preset: action.preset, src: action.src });
  }
  if (state.photos.length >= action.count) return state;
  return {
    ...state,
    photos: [...state.photos, action.src],
    photoPresets: [...state.photoPresets, action.preset ?? null],
  };
}

export function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
  });
}

export const samplePhotos = Array.from(
  { length: 6 },
  (_, i) => `/samples/0${i + 1}.jpg`,
);
