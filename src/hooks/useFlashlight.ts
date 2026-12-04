import { useEffect, useRef } from "react";

/**
 * Global flashlight state. Mutated every frame by <Flashlight/> so that
 * scenes can query "is this object currently lit?" without React re-renders.
 */
export const flashlight = {
  x: typeof window !== "undefined" ? window.innerWidth / 2 : 0,
  y: typeof window !== "undefined" ? window.innerHeight * 0.55 : 0,
  tx: typeof window !== "undefined" ? window.innerWidth / 2 : 0,
  ty: typeof window !== "undefined" ? window.innerHeight * 0.55 : 0,
  radius: 260,
  targetRadius: 260,
  darkness: 0.95,
  targetDarkness: 0.95,
  power: 1,
  blackout: false,
  flickerUntil: 0,
  lastMove: 0,
  /** effective beam radius this frame (radius * power) */
  beam: 260,
};

export function setFlashlightRadius(r: number) {
  flashlight.targetRadius = r;
}

export function setDarkness(d: number) {
  flashlight.targetDarkness = d;
}

export function flickerFlashlight(ms = 900) {
  flashlight.flickerUntil = performance.now() + ms;
}

export function setBlackout(on: boolean) {
  flashlight.blackout = on;
}

export function pointFlashlightAt(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  flashlight.tx = r.left + r.width / 2;
  flashlight.ty = r.top + r.height / 2;
  flashlight.lastMove = performance.now();
}

export function resetFlashlight() {
  flashlight.blackout = false;
  flashlight.flickerUntil = 0;
  flashlight.targetRadius = 260;
  flashlight.targetDarkness = 0.95;
}

/* ---------------- lit-object detection ---------------- */

interface Target {
  el: HTMLElement;
  dwell: number;
  reach: number;
  litSince: number | null;
  lit: boolean;
  onLit: () => void;
  onUnlit?: () => void;
  enabled: () => boolean;
}

const targets = new Set<Target>();

export function checkFlashlightTargets(now: number) {
  if (targets.size === 0) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  targets.forEach((t) => {
    if (!t.enabled()) {
      t.litSince = null;
      return;
    }
    const r = t.el.getBoundingClientRect();
    const visible = r.width > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    const stageHidden = t.el.closest("[data-stage-hidden='true']");
    let isLit = false;
    if (visible && !stageHidden && flashlight.power > 0.5) {
      const cx = Math.max(r.left, Math.min(flashlight.x, r.right));
      const cy = Math.max(r.top, Math.min(flashlight.y, r.bottom));
      const d = Math.hypot(flashlight.x - cx, flashlight.y - cy);
      isLit = d < flashlight.beam * t.reach;
    }
    if (isLit) {
      if (t.litSince === null) t.litSince = now;
      if (!t.lit && now - t.litSince >= t.dwell) {
        t.lit = true;
        t.onLit();
      }
    } else {
      t.litSince = null;
      if (t.lit) {
        t.lit = false;
        t.onUnlit?.();
      }
    }
  });
}

interface TargetOptions {
  dwell?: number;
  reach?: number;
  enabled?: boolean;
  onUnlit?: () => void;
}

/** Fires `onLit` when the flashlight beam rests on the element for `dwell` ms. */
export function useFlashlightTarget(
  ref: React.RefObject<HTMLElement | null>,
  onLit: () => void,
  opts: TargetOptions = {}
) {
  const cb = useRef(onLit);
  const unlit = useRef(opts.onUnlit);
  const enabled = useRef(opts.enabled ?? true);
  cb.current = onLit;
  unlit.current = opts.onUnlit;
  enabled.current = opts.enabled ?? true;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const t: Target = {
      el,
      dwell: opts.dwell ?? 500,
      reach: opts.reach ?? 0.4,
      litSince: null,
      lit: false,
      onLit: () => cb.current(),
      onUnlit: () => unlit.current?.(),
      enabled: () => enabled.current,
    };
    targets.add(t);
    return () => {
      targets.delete(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}
