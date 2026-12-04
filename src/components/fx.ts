import gsap from "gsap";
import { prefersReducedMotion } from "../hooks/useHorrorUtils";

/** Short camera shake on the currently active scene. */
export function shakeCamera(intensity = 14, duration = 0.6) {
  if (prefersReducedMotion()) return;
  const el = document.querySelector<HTMLElement>(".scene-stage[data-active='true'] .scene-shake");
  if (!el) return;
  const steps = Math.max(4, Math.round(duration / 0.04));
  const tl = gsap.timeline({ onComplete: () => gsap.set(el, { x: 0, y: 0, rotation: 0 }) });
  for (let i = 0; i < steps; i++) {
    const k = intensity * (1 - i / steps);
    tl.to(el, {
      x: (Math.random() - 0.5) * 2 * k,
      y: (Math.random() - 0.5) * 2 * k,
      rotation: (Math.random() - 0.5) * k * 0.06,
      duration: 0.04,
      ease: "none",
    });
  }
}

/** Full-screen flash (white for lightning-like flicker, black for blackout pulses). */
export function screenFlash(color = "rgba(220,228,235,0.85)", duration = 0.35) {
  const el = document.getElementById("fx-flash");
  if (!el) return;
  const reduced = prefersReducedMotion();
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { opacity: reduced ? 0.35 : 1, backgroundColor: color },
    { opacity: 0, duration: reduced ? duration * 1.5 : duration, ease: "power2.out" }
  );
}
