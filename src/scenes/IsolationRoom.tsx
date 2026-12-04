import { useCallback, useRef, useState } from "react";
import gsap from "gsap";
import SceneShell from "../components/SceneShell";
import Hotspot from "../components/Hotspot";
import Silhouette from "../components/Silhouette";
import { SCENES } from "../data/hospital";
import { openRecord } from "../components/horrorStore";
import { horrorAudio } from "../audio/horrorAudio";
import { flickerFlashlight } from "../hooks/useFlashlight";
import { rand, useTimers } from "../hooks/useHorrorUtils";
import { shakeCamera } from "../components/fx";

const scene = SCENES["isolation-room"];

export default function IsolationRoom() {
  const shadowRef = useRef<HTMLDivElement>(null);
  const backlightRef = useRef<HTMLDivElement>(null);
  const slipRef = useRef<HTMLButtonElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const tries = useRef(0);
  const busy = useRef(false);
  const [slipVisible, setSlipVisible] = useState(false);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const timers = useTimers();
  const ambient = useTimers();

  const say = (text: string, ms = 3000) => {
    setSubtitle(text);
    requestAnimationFrame(() => {
      if (subRef.current) gsap.fromTo(subRef.current, { opacity: 0 }, { opacity: 0.85, duration: 0.8 });
    });
    timers.set(() => setSubtitle(null), ms);
  };

  const passWindow = (fast = false) => {
    const el = shadowRef.current, bl = backlightRef.current;
    if (!el) return;
    if (bl) gsap.fromTo(bl, { opacity: 0.9 }, { opacity: 0.35, duration: fast ? 0.4 : 1.2, yoyo: true, repeat: 1 });
    gsap.fromTo(
      el,
      { left: "-60%", opacity: 0.0 },
      {
        keyframes: [
          { opacity: 0.9, duration: 0.2 },
          { left: "110%", duration: fast ? 0.7 : 2.6, ease: fast ? "power2.in" : "sine.inOut" },
          { opacity: 0, duration: 0.1 },
        ],
      }
    );
    horrorAudio.play("whoosh", { volume: fast ? 0.5 : 0.25, rate: fast ? 1.2 : 0.7 });
  };

  const startAmbient = useCallback(() => {
    ambient.clear();
    const scratch = () => {
      ambient.set(() => {
        horrorAudio.play("scratch", { volume: rand(0.45, 0.75), pan: rand(-0.25, 0.25), rate: rand(0.85, 1.1) });
        scratch();
      }, rand(4500, 8500));
    };
    const knock = () => {
      ambient.set(() => {
        horrorAudio.play("knock", { volume: rand(0.5, 0.8), pan: rand(-0.15, 0.15), rate: rand(0.85, 1) });
        knock();
      }, rand(8000, 15000));
    };
    const windowPass = () => {
      ambient.set(() => {
        passWindow();
        windowPass();
      }, rand(12000, 20000));
    };
    ambient.set(() => horrorAudio.play("knock", { volume: 0.7 }), 1500);
    scratch();
    knock();
    windowPass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ambient]);

  const tryHandle = () => {
    if (busy.current) return;
    busy.current = true;
    tries.current += 1;
    const n = tries.current;
    horrorAudio.play("rattle", { volume: 1, pan: 0.25 });
    shakeCamera(4, 0.45);

    if (n === 1) {
      ambient.clear();
      say("Locked. The scratching stopped.");
      timers.set(() => {
        horrorAudio.play("bang", { volume: 1 });
        shakeCamera(12, 0.5);
        flickerFlashlight(500);
      }, 2300);
      timers.set(() => {
        busy.current = false;
        startAmbient();
      }, 4500);
    } else if (n === 2) {
      horrorAudio.play("whisper", { volume: 0.9, pan: 0 });
      timers.set(() => passWindow(true), 500);
      [800, 1300, 1900].forEach((t) => timers.set(() => horrorAudio.play("scratch", { volume: 0.9, rate: rand(1, 1.2) }), t));
      say("Something on the other side is answering.");
      timers.set(() => (busy.current = false), 2800);
    } else if (n === 3) {
      ambient.clear();
      say("…silence.", 2500);
      timers.set(() => horrorAudio.play("knock", { volume: 0.2, rate: 0.8 }), 3200);
      timers.set(() => {
        horrorAudio.play("paper", { volume: 1 });
        setSlipVisible(true);
        requestAnimationFrame(() => {
          if (slipRef.current) gsap.fromTo(slipRef.current, { yPercent: -105 }, { yPercent: 0, duration: 1.8, ease: "power2.out" });
        });
        say("Something was pushed under the door.", 4000);
      }, 4600);
      timers.set(() => {
        busy.current = false;
        startAmbient();
      }, 9000);
    } else {
      say(n % 2 ? "It won't open. It was never meant to." : "Locked from the inside.");
      timers.set(() => (busy.current = false), 1200);
    }
  };

  return (
    <SceneShell
      scene={scene}
      onActive={(active) => {
        if (active) startAmbient();
        else {
          ambient.clear();
          timers.clear();
          busy.current = false;
          setSubtitle(null);
        }
      }}
      onEvent={(id) => {
        if (id === "isolation-window" || id === "isolation-window-2") passWindow();
      }}
      emissive={
        <>
      {/* observation window: dim light from inside, a figure passes */}
      <div className="clip-region iso-window" style={{ left: "44%", top: "19.9%", width: "13.4%", height: "18.8%" }}>
        <div ref={backlightRef} className="iso-backlight" />
        <Silhouette ref={shadowRef} className="sil-window" />
        <div className="iso-wire" />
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
      {/* gap under the door */}
      <div className="clip-region slip-region" style={{ left: "38%", top: "86.6%", width: "24%", height: "13.4%" }}>
        {slipVisible && (
          <button
            ref={slipRef}
            type="button"
            className="slip"
            aria-label="Pick up the record pushed under the door"
            onClick={() => openRecord("hidden")}
          >
            <span className="slip-text">PATIENT 13</span>
          </button>
        )}
      </div>

      <Hotspot x={62.6} y={53} w={6} h={10} label="Try the door handle" hint="Try the handle" onActivate={tryHandle} />
      <Hotspot x={23} y={91} w={15} h={9} label="Read the isolation night log on the floor" hint="Night log" onActivate={() => openRecord("isolationLog")} />
    </SceneShell>
  );
}
