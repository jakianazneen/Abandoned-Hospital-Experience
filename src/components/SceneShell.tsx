import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { HospitalScene } from "../types/hospital";
import { eventsFor } from "../data/hospital";
import { horrorAudio } from "../audio/horrorAudio";
import { horrorStore } from "./horrorStore";
import { prefersReducedMotion } from "../hooks/useHorrorUtils";
import { setDarkness } from "../hooks/useFlashlight";

gsap.registerPlugin(ScrollTrigger);

interface SceneShellProps {
  scene: HospitalScene;
  /** Elements positioned in % of the photographic frame */
  children?: ReactNode;
  /** Screen-space overlays (inside the stage, above the frame) */
  overlay?: ReactNode;
  /** Light-emitting elements in frame % — rendered above the darkness */
  emissive?: ReactNode;
  /** Ambient darkness outside the flashlight beam (0..1) */
  darkness?: number;
  onActive?: (active: boolean, direction: number) => void;
  onProgress?: (p: number) => void;
  onEvent?: (id: string) => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export default function SceneShell({ scene, children, overlay, emissive, darkness = 0.95, onActive, onProgress, onEvent }: SceneShellProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const emissiveRef = useRef<HTMLDivElement>(null);
  const darknessRef = useRef(darkness);
  darknessRef.current = darkness;
  const captionRef = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onActive, onProgress, onEvent });
  cbs.current = { onActive, onProgress, onEvent };

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const events = eventsFor(scene.id).filter((e) => e.trigger === "scroll");
    const fired = new Set<string>();
    const firedOnce = new Set<string>();
    const fadeIn = scene.fadeIn !== false;
    const fadeOut = scene.fadeOut !== false;
    let active = false;

    const apply = (p: number) => {
      const stage = stageRef.current, cam = cameraRef.current, cap = captionRef.current;
      if (!stage || !cam) return;
      const aIn = fadeIn ? clamp(p / 0.09) : 1;
      const aOut = fadeOut ? clamp((1 - p) / 0.09) : 1;
      const alpha = active ? Math.min(aIn, aOut) : 0;
      stage.style.opacity = alpha.toFixed(3);
      const hidden = alpha < 0.02;
      stage.style.visibility = hidden ? "hidden" : "visible";
      stage.dataset.stageHidden = String(hidden);
      stage.dataset.active = String(active);
      const scale = reduced ? 1.06 : 1.06 + p * 0.16;
      cam.style.transform = `scale(${scale.toFixed(4)})`;
      if (emissiveRef.current) emissiveRef.current.style.transform = cam.style.transform;
      if (cap) {
        const c = clamp((p - (fadeIn ? 0.05 : 0.0)) / 0.05) * clamp((0.24 - p) / 0.06);
        cap.style.opacity = (fadeIn ? c : Math.min(1, clamp((0.24 - p) / 0.06))).toFixed(3);
        cap.style.transform = `translateY(${((1 - c) * 10).toFixed(1)}px)`;
      }
      if (active) {
        for (const e of events) {
          if (e.at !== undefined && p >= e.at && !fired.has(e.id) && !firedOnce.has(e.id)) {
            fired.add(e.id);
            if (e.once) firedOnce.add(e.id);
            if (e.sound) horrorAudio.play(e.sound, { volume: e.volume, pan: e.pan });
            cbs.current.onEvent?.(e.id);
          }
        }
        cbs.current.onProgress?.(p);
      }
    };

    const ctx = gsap.context(() => {
      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        // the first room starts slightly before 0 so it is active at the very top
        start: scene.fadeIn === false ? -1 : "top top",
        end: "bottom top",
        onToggle: (self) => {
          active = self.isActive;
          if (active) {
            horrorStore.set({ scene: scene.id });
            setDarkness(darknessRef.current);
          }
          else fired.clear();
          apply(self.progress);
          cbs.current.onActive?.(active, self.direction);
        },
        onUpdate: (self) => apply(self.progress),
      });
      active = st.isActive || (window.scrollY <= 1 && scene.fadeIn === false);
      apply(st.progress);
      if (active) {
        horrorStore.set({ scene: scene.id });
        setDarkness(darknessRef.current);
        cbs.current.onActive?.(true, 1);
      }
    });
    return () => ctx.revert();
  }, [scene]);

  return (
    <section
      ref={sectionRef}
      id={scene.id}
      className="scene-section"
      style={{ height: `${scene.heightVh}vh` }}
      aria-label={`${scene.title} — ${scene.location}`}
    >
      <div ref={stageRef} className="scene-stage" data-scene={scene.id} data-stage-hidden="true">
        <div className="scene-shake">
          <div
            ref={cameraRef}
            className="scene-camera"
            style={{ transformOrigin: `${scene.focus.x}% ${scene.focus.y}%` }}
          >
            <div className="scene-parallax">
              <div className="scene-frame">
                <img src={scene.background} alt="" className="scene-bg" draggable={false} />
                {children}
              </div>
            </div>
          </div>
          <div className="scene-grade" />
          <div className="scene-dark" />
          {emissive && (
            <div
              ref={emissiveRef}
              className="scene-camera scene-emissive"
              style={{ transformOrigin: `${scene.focus.x}% ${scene.focus.y}%` }}
            >
              <div className="scene-parallax">
                <div className="scene-frame">{emissive}</div>
              </div>
            </div>
          )}
          {overlay}
        </div>
        <div ref={captionRef} className="scene-caption" aria-hidden="true">
          <span className="scene-caption-chapter">Chapter {scene.chapter}</span>
          <h2 className="scene-caption-title">{scene.title}</h2>
          <span className="scene-caption-location">{scene.location}</span>
          <p className="scene-caption-desc">“{scene.description}”</p>
        </div>
      </div>
    </section>
  );
}
