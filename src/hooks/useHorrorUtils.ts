import { useCallback, useEffect, useRef, useState } from "react";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fn = () => setReduced(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

/** Scene-scoped timers that can be cleared together (e.g. when leaving a room). */
export function useTimers() {
  const ids = useRef<Set<number>>(new Set());
  const set = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      ids.current.delete(id);
      fn();
    }, ms);
    ids.current.add(id);
    return id;
  }, []);
  const clear = useCallback(() => {
    ids.current.forEach((id) => window.clearTimeout(id));
    ids.current.clear();
  }, []);
  useEffect(() => clear, [clear]);
  return { set, clear };
}

export const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Lock / unlock page scrolling (used before entering and during the finale). */
export function lockScroll(lock: boolean) {
  document.documentElement.classList.toggle("scroll-locked", lock);
}
