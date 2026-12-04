import { useEffect, useRef, useState } from "react";
import type { SceneId, SoundId } from "../types/hospital";
import { SCENES, SCENE_ORDER } from "../data/hospital";
import { useHorrorState } from "./horrorStore";
import { horrorAudio } from "../audio/horrorAudio";

interface Props {
  onSceneChange?: (scene: SceneId) => void;
}

/** Ambient bed levels per area of the hospital. */
const MIX: Record<SceneId, Partial<Record<SoundId, number>>> = {
  entrance: { wind: 1, ambience: 0.35 },
  "patient-ward": { wind: 0.35, ambience: 1 },
  "ecg-room": { wind: 0.15, ambience: 0.9 },
  "nurse-corridor": { wind: 0.2, ambience: 1 },
  "isolation-room": { wind: 0.05, ambience: 0.8 },
  "operating-theatre": { wind: 0, ambience: 0.55 },
};

/**
 * Tracks which room the visitor is in (driven by ScrollTrigger in each scene),
 * balances the ambient sound bed and renders the minimal cinematic HUD.
 */
export default function SceneManager({ onSceneChange }: Props) {
  const scene = useHorrorState((s) => s.scene);
  const ended = useHorrorState((s) => s.ended);
  const [clock, setClock] = useState("03:13:00");
  const [progress, setProgress] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const idleTimer = useRef<number>(0);

  useEffect(() => {
    onSceneChange?.(scene);
    const mix = MIX[scene];
    if (!ended) {
      (["wind", "ambience"] as SoundId[]).forEach((id) => horrorAudio.setLoopLevel(id, mix[id] ?? 0, 2500));
    }
  }, [scene, onSceneChange, ended]);

  useEffect(() => {
    const start = Date.now();
    const iv = window.setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      const mm = 13 + Math.floor(s / 60);
      setClock(`03:${String(mm % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
      setShowHint(false);
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setShowHint(true), 9000);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idleTimer.current);
    };
  }, []);

  if (scene === "entrance" || ended) return null;
  const data = SCENES[scene as Exclude<SceneId, "entrance">];

  return (
    <>
      <div className="hud hud-left" aria-live="polite">
        <span className="hud-rec">
          <i aria-hidden="true" /> REC {clock}
        </span>
        <span className="hud-scene">
          {String(data.index).padStart(2, "0")} / 05 — {data.title}
        </span>
        <span className="hud-loc">{data.location}</span>
      </div>
      <div className="hud-progress" aria-hidden="true">
        <div className="hud-progress-fill" style={{ transform: `scaleY(${progress})` }} />
        {SCENE_ORDER.map((id, i) => (
          <span
            key={id}
            className={`hud-tick ${id === scene ? "is-current" : ""}`}
            style={{ top: `${(i / (SCENE_ORDER.length - 1)) * 100}%` }}
          />
        ))}
      </div>
      <div className={`scroll-hint ${showHint && scene !== "operating-theatre" ? "is-visible" : ""}`} aria-hidden="true">
        <span>Move the light · Scroll to go deeper</span>
        <i />
      </div>
    </>
  );
}
