import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import SceneShell from "../components/SceneShell";
import Hotspot from "../components/Hotspot";
import { SCENES } from "../data/hospital";
import { openRecord } from "../components/horrorStore";
import { horrorAudio } from "../audio/horrorAudio";
import { flashlight, flickerFlashlight, useFlashlightTarget } from "../hooks/useFlashlight";
import { rand, useTimers } from "../hooks/useHorrorUtils";
import { screenFlash, shakeCamera } from "../components/fx";

const scene = SCENES["nurse-corridor"];

type Stage = "idle" | "far" | "gone1" | "mid" | "gone2" | "close" | "done";

const POS: Record<"far" | "mid" | "close", { x: number; feet: number; h: number }> = {
  far: { x: 52, feet: 53, h: 14 },
  mid: { x: 49.5, feet: 69, h: 38 },
  close: { x: 51, feet: 104, h: 96 },
};

export default function NurseCorridor() {
  const nurseRef = useRef<HTMLDivElement>(null);
  const lightsRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const stage = useRef<Stage>("idle");
  const active = useRef(false);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const timers = useTimers();
  const stepTimer = useRef<number>(0);
  const lookAway = useRef<{ since: number | null; armed: boolean }>({ since: null, armed: false });

  /* ---------- footsteps ---------- */
  const stopSteps = () => window.clearTimeout(stepTimer.current);
  const walk = useCallback((interval: number, vol: number, grow = 0.02, max = 0.6, pan = 0) => {
    stopSteps();
    let v = vol;
    let i = 0;
    const step = () => {
      horrorAudio.play("footstep", { volume: v, rate: rand(0.85, 1.0), pan: pan + (i % 2 ? 0.08 : -0.08) });
      v = Math.min(max, v + grow);
      i++;
      stepTimer.current = window.setTimeout(step, interval + rand(-60, 60));
    };
    step();
  }, []);

  const place = (key: "far" | "mid" | "close", fade = 0) => {
    const el = nurseRef.current;
    if (!el) return;
    const p = POS[key];
    gsap.killTweensOf(el);
    gsap.set(el, { left: `${p.x}%`, top: `${p.feet}%`, height: `${p.h}%` });
    if (fade > 0) gsap.fromTo(el, { opacity: 0 }, { opacity: 0.92, duration: fade, ease: "power1.in" });
    else gsap.set(el, { opacity: 0.95 });
  };

  const say = (text: string, ms = 3200) => {
    setSubtitle(text);
    requestAnimationFrame(() => {
      if (subRef.current) gsap.fromTo(subRef.current, { opacity: 0 }, { opacity: 0.85, duration: 1.2 });
    });
    timers.set(() => setSubtitle(null), ms);
  };

  /* ---------- lights flicker -> she vanishes ---------- */
  const vanish = (next: Stage) => {
    const lights = lightsRef.current;
    horrorAudio.play("flicker", { volume: 1 });
    flickerFlashlight(1300);
    stopSteps();
    if (lights) {
      gsap.timeline()
        .to(lights, { opacity: 0, duration: 0.05 })
        .to(lights, { opacity: 1, duration: 0.05 })
        .to(lights, { opacity: 0, duration: 0.12 })
        .to(lights, { opacity: 0.8, duration: 0.05 })
        .to(lights, { opacity: 0, duration: 0.4 })
        .to(lights, { opacity: 1, duration: 0.08 });
    }
    timers.set(() => {
      screenFlash("rgba(0,0,0,1)", 0.6);
      if (nurseRef.current) gsap.set(nurseRef.current, { opacity: 0 });
      stage.current = next;
      lookAway.current = { since: null, armed: false };
      horrorAudio.stopLoop("buzz", 200);
    }, 380);
    timers.set(() => {
      if (active.current) horrorAudio.startLoop("buzz", 1, 600);
      if (next === "gone1") say("…the footsteps stopped. Don't look behind you.");
      if (next === "gone2") say("She knows you are looking for her.");
    }, 2200);
  };

  const appear = (key: "mid" | "close") => {
    stage.current = key;
    place(key, 0);
    if (key === "mid") {
      horrorAudio.play("whisper", { volume: 0.7, pan: 0 });
      horrorAudio.play("bang", { volume: 0.35, rate: 0.7 });
      walk(820, 0.45, 0.02, 0.7);
      timers.set(() => stopSteps(), 2500);
      timers.set(() => stage.current === "mid" && vanish("gone2"), 6500);
    } else {
      horrorAudio.play("impact", { volume: 1 });
      horrorAudio.play("breath", { volume: 1 });
      shakeCamera(16, 0.7);
      screenFlash("rgba(200,210,215,0.4)", 0.2);
      timers.set(() => {
        vanish("done");
        // she runs past you
        timers.set(() => {
          for (let i = 0; i < 7; i++)
            timers.set(() => horrorAudio.play("footstep", { volume: 0.9, rate: 1.15, pan: -1 + (i / 6) * 2 }), i * 210);
        }, 900);
      }, 1500);
    }
  };

  const begin = () => {
    if (stage.current !== "idle") return;
    walk(1000, 0.1, 0.025, 0.42);
    timers.set(() => {
      if (stage.current !== "idle") return;
      stage.current = "far";
      place("far", 2.4);
      horrorAudio.play("riser", { volume: 0.25, rate: 0.6 });
    }, 3800);
    timers.set(() => stage.current === "far" && vanish("gone1"), 14000);
  };

  useFlashlightTarget(
    nurseRef,
    () => {
      if (stage.current === "far") timers.set(() => stage.current === "far" && vanish("gone1"), 1400);
    },
    { dwell: 1100, reach: 0.25 }
  );

  /* ---------- "look back" detection ---------- */
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (!active.current) return;
      const s = stage.current;
      if (s !== "gone1" && s !== "gone2") return;
      const off = Math.abs(flashlight.x - window.innerWidth / 2) / window.innerWidth;
      const now = performance.now();
      const la = lookAway.current;
      if (off > 0.27) {
        if (la.since === null) la.since = now;
        if (now - la.since > 1300) la.armed = true;
      } else {
        la.since = null;
        if (la.armed && off < 0.16) {
          la.armed = false;
          appear(s === "gone1" ? "mid" : "close");
        }
      }
    }, 150);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ambient fluorescent flicker
  useEffect(() => {
    let t = 0;
    const tick = () => {
      const l = lightsRef.current;
      if (l && active.current && stage.current !== "close") {
        if (Math.random() < 0.3) {
          gsap.timeline().to(l, { opacity: 0.15, duration: 0.04 }).to(l, { opacity: 1, duration: 0.06 });
        } else gsap.to(l, { opacity: 0.8 + Math.random() * 0.2, duration: 0.2 });
      }
      t = window.setTimeout(tick, 300 + Math.random() * 1500);
    };
    tick();
    return () => window.clearTimeout(t);
  }, []);

  return (
    <SceneShell
      scene={scene}
      onActive={(isActive, dir) => {
        active.current = isActive;
        if (isActive) {
          horrorAudio.startLoop("buzz", 1, 1500);
          // came back into the corridor from deeper inside: she is closer now
          if (dir < 0 && (stage.current === "gone1" || stage.current === "gone2")) {
            timers.set(() => appear(stage.current === "gone1" ? "mid" : "close"), 900);
          }
        } else {
          timers.clear();
          stopSteps();
          setSubtitle(null);
          horrorAudio.stopLoop("buzz", 800);
          if (stage.current === "far" || stage.current === "idle") {
            stage.current = "idle";
            if (nurseRef.current) gsap.set(nurseRef.current, { opacity: 0 });
          }
          if (stage.current === "close") {
            stage.current = "done";
            if (nurseRef.current) gsap.set(nurseRef.current, { opacity: 0 });
          }
          if (stage.current === "mid") {
            stage.current = "gone2";
            if (nurseRef.current) gsap.set(nurseRef.current, { opacity: 0 });
          }
        }
      }}
      onEvent={(id) => id === "corridor-steps" && begin()}
      darkness={0.9}
      emissive={
        <>
      <div ref={lightsRef} className="corridor-lights" aria-hidden="true">
        <span className="tube" style={{ left: "51.5%", top: "5.5%", width: "17%" }} />
        <span className="tube" style={{ left: "52%", top: "23.5%", width: "10%" }} />
        <span className="tube" style={{ left: "52%", top: "31.8%", width: "5.5%" }} />
        <span className="floor-pool" style={{ left: "52%", top: "70%" }} />
      </div>
      <div ref={nurseRef} className="nurse" style={{ opacity: 0 }} aria-hidden="true">
        <img src="/images/nurse-figure.jpg" alt="" draggable={false} />
      </div>
        </>
      }
      overlay={
        subtitle ? (
          <p ref={subRef} className="scene-subtitle" aria-live="polite">
            {subtitle}
          </p>
        ) : null
      }
    >
      <Hotspot x={68} y={50} w={12} h={10} label="Search the nurse station — read the night duty roster" hint="Nurse station" onActivate={() => openRecord("roster")} />
    </SceneShell>
  );
}
