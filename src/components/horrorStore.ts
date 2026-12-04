import { useSyncExternalStore } from "react";
import type { SceneId } from "../types/hospital";

interface HorrorState {
  scene: SceneId;
  record: string | null;
  ended: boolean;
}

let state: HorrorState = { scene: "entrance", record: null, ended: false };
const listeners = new Set<() => void>();

export const horrorStore = {
  get: () => state,
  set(patch: Partial<HorrorState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  reset() {
    state = { scene: "entrance", record: null, ended: false };
    listeners.forEach((l) => l());
  },
};

export function useHorrorState<T>(selector: (s: HorrorState) => T): T {
  return useSyncExternalStore(horrorStore.subscribe, () => selector(horrorStore.get()));
}

export const openRecord = (id: string) => horrorStore.set({ record: id });
export const closeRecord = () => horrorStore.set({ record: null });
