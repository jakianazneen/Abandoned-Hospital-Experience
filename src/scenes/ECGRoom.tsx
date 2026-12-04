import { useCallback, useRef, useState } from "react";
import gsap from "gsap";
import SceneShell from "../components/SceneShell";
import Hotspot from "../components/Hotspot";
import ECGMonitor, { type ECGMode } from "../components/ECGMonitor";
import { SCENES } from "../data/hospital";
import { openRecord } from "../components/horrorStore";
import { horrorAudio } from "../audio/horrorAudio";
import { flickerFlashlight, useFlashlightTarget } from "../hooks/useFlashlight";
import { useTimers } from "../hooks/useHorrorUtils";
import { screenFlash, shakeCamera } from "../components/fx";

const scene = SCENES["ecg-room"];

export default function ECGRoom() {
  const [mode, setMode] = useState<ECGMode>("off");
  const [warning, setWarning] = useState<string | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const warnRef = useRef<HTMLDivElement>(null);
  const running = useRef(false);
  const modeRef = useRef<ECGMode>("off");
  const timers = useTimers();

  const go = (m: ECGMode) => {
    modeRef.current = m;
    setMode(m);
  };

  const onBeat = useCallback(() => {
    const m = modeRef.current;
    if (m === "normal") {
      horrorAudio.play("heartbeat", { volume: 0.75 });
      horrorAudio.play("beep", { volume: 0.9, pan: 0.45 });
    } else if (m === "tachy") {
      horrorAudio.play("heartbeat", { volume: 0.9, rate: 1.15 });
      horrorAudio.play("beep", { volume: 1, pan: 0.45, rate: 1.03 });
    }
  }, []);

  const showWarning = (text: string) => {
    setWarning(text);
    requestAnimationFrame(() => {
      if (warnRef.current) gsap.fromTo(warnRef.current, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.25 });
    });
  };

  const powerOn = () => {
    if (running.current) return;
    running.current = true;
    const scr = screenRef.current;
    if (scr) {
      gsap.fromTo(
        scr,
        { scaleY: 0.02, scaleX: 0.6, filter: "brightness(4)" },
        { scaleY: 1, scaleX: 1, filter: "brightness(1)", duration: 0.7, ease: "expo.out" }
      );
    }
    horrorAudio.play("lightOn", { volume: 0.45, pan: 0.45 });
    go("boot");
    timers.set(() => horrorAudio.play("beep", { volume: 1, pan: 0.45 }), 400);
    timers.set(() => go("normal"), 1500);
    timers.set(() => {
      go("tachy");
      horrorAudio.play("riser", { volume: 0.7 });
    }, 10500);
    timers.set(() => {
      go("vf");
      flickerFlashlight(700);
      screenFlash("rgba(0,0,0,0.9)", 0.5);
      showWarning("WARNING — BED 13 — VENTRICULAR FIBRILLATION");
      for (let i = 0; i < 4; i++) timers.set(() => horrorAudio.play("alarm", { volume: 1, pan: 0.45 }), i * 950);
    }, 15000);
    timers.set(() => {
      go("flat");
      horrorAudio.play("flatline", { volume: 1, pan: 0.45 });
      showWarning("NO PULSE DETECTED — PATIENT 13");
    }, 19000);
    timers.set(() => {
      horrorAudio.play("impact", { volume: 0.8 });
      horrorAudio.play("whisper", { volume: 0.7, pan: -0.85 });
      flickerFlashlight(1400);
      screenFlash("rgba(210,220,226,0.55)", 0.25);
      shakeCamera(8, 0.5);
      showWarning("SHE IS STANDING BEHIND YOU");
    }, 22500);
    timers.set(() => setWarning(null), 26500);
    timers.set(() => {
      const s = screenRef.current;
      if (s) gsap.to(s, { scaleY: 0.02, filter: "brightness(3)", duration: 0.25, ease: "power2.in", onComplete: () => { go("off"); gsap.set(s, { scaleY: 1, filter: "brightness(1)" }); } });
      else go("off");
    }, 28000);
  };

  const monitorRef = useRef<HTMLDivElement>(null);
  useFlashlightTarget(monitorRef, powerOn, { dwell: 650, reach: 0.3 });

  return (
    <SceneShell
      scene={scene}
      onActive={(active) => {
        if (!active) {
          timers.clear();
          horrorAudio.stop("flatline");
          running.current = false;
          setWarning(null);
          go("off");
        }
      }}
      emissive={
        <>
      <div
        ref={monitorRef}
        className={`ecg-screen ${mode !== "off" ? "is-on" : ""}`}
        style={{ left: "68.2%", top: "25.8%", width: "13.3%", height: "20%" }}
      >
        <div ref={screenRef} className="ecg-screen-inner">
          <ECGMonitor mode={mode} onBeat={onBeat} />
          <div className="crt-lines" aria-hidden="true" />
        </div>
      </div>
      {mode !== "off" && <div className="ecg-glow" style={{ left: "74.8%", top: "36%" }} aria-hidden="true" />}
        </>
      }
      overlay={
        warning ? (
          <div ref={warnRef} className="ecg-warning" role="alert">
            <span className="ecg-warning-bar" aria-hidden="true" />
            {warning}
          </div>
        ) : null
      }
    >


      <Hotspot
        x={74.8}
        y={35.8}
        w={14}
        h={22}
        label="Examine the ECG monitor"
        hint={mode === "off" ? "Hold your light on the monitor" : "Monitor"}
        onActivate={powerOn}
        className="hotspot-quiet"
      />
      <Hotspot x={45} y={58} w={12} h={14} label="Read the cardiac chart on the bedside table" hint="Cardiac chart" onActivate={() => openRecord("ecgChart")} />
    </SceneShell>
  );
}
