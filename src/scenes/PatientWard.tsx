import { useCallback, useRef } from "react";
import gsap from "gsap";
import SceneShell from "../components/SceneShell";
import Hotspot from "../components/Hotspot";
import Silhouette from "../components/Silhouette";
import { SCENES } from "../data/hospital";
import { openRecord } from "../components/horrorStore";
import { horrorAudio } from "../audio/horrorAudio";
import { useFlashlightTarget } from "../hooks/useFlashlight";
import { rand, useTimers } from "../hooks/useHorrorUtils";

const scene = SCENES["patient-ward"];

/** Crop of the background photo so a real curtain can physically sway. */
const CURTAIN = { l: 66, t: 17, w: 13, h: 53 };

export default function PatientWard() {
  const curtainRef = useRef<HTMLDivElement>(null);
  const wheelchairRef = useRef<HTMLDivElement>(null);
  const curtainShadow = useRef<HTMLDivElement>(null);
  const doorShadow = useRef<HTMLDivElement>(null);
  const lastSway = useRef(0);
  const timers = useTimers();

  const sway = useCallback((strength = 1) => {
    const el = curtainRef.current;
    if (!el) return;
    const now = performance.now();
    if (now - lastSway.current < 5000) return;
    lastSway.current = now;
    gsap.killTweensOf(el);
    gsap.timeline()
      .to(el, { skewX: 3.5 * strength, rotate: 0.6 * strength, duration: 1.4, ease: "sine.inOut" })
      .to(el, { skewX: -2.2 * strength, rotate: -0.4 * strength, duration: 1.6, ease: "sine.inOut" })
      .to(el, { skewX: 1.2 * strength, rotate: 0.2, duration: 1.5, ease: "sine.inOut" })
      .to(el, { skewX: 0, rotate: 0, duration: 2, ease: "sine.inOut" });
    horrorAudio.play("whoosh", { volume: 0.18 * strength, pan: 0.5, rate: 0.7 });
  }, []);

  useFlashlightTarget(curtainRef, () => sway(0.7), { dwell: 700, reach: 0.25 });

  const rollWheelchair = () => {
    const el = wheelchairRef.current;
    if (!el) return;
    horrorAudio.play("creak", { volume: 0.22, rate: 1.9, pan: -0.1 });
    timers.set(() => horrorAudio.play("creak", { volume: 0.18, rate: 2.1, pan: 0 }), 2600);
    gsap.to(el, {
      left: "45%",
      top: "63%",
      width: "15.5%",
      duration: 7.5,
      ease: "power1.inOut",
    });
    const bob = el.querySelector(".wheelchair-bob");
    if (bob) gsap.to(bob, { y: -1.5, duration: 0.35, repeat: 18, yoyo: true, ease: "sine.inOut" });
  };

  const passShadows = () => {
    const ds = doorShadow.current, cs = curtainShadow.current;
    if (ds) {
      gsap.fromTo(ds, { left: "-70%", opacity: 0 }, {
        keyframes: [
          { opacity: 0.85, duration: 0.25 },
          { left: "110%", duration: 1.3, ease: "none" },
          { opacity: 0, duration: 0.2 },
        ],
      });
    }
    if (cs) {
      timers.set(() => {
        horrorAudio.play("whisper", { volume: 0.45, pan: -0.7 });
        gsap.fromTo(cs, { left: "16%", opacity: 0 }, {
          keyframes: [
            { opacity: 0.6, duration: 0.6 },
            { left: "29%", duration: 3.2, ease: "sine.inOut" },
            { opacity: 0, duration: 0.8 },
          ],
        });
      }, 2400);
    }
  };

  const scheduleKnock = useCallback(() => {
    timers.set(() => {
      horrorAudio.play("knock", { volume: rand(0.25, 0.45), pan: rand(-0.9, 0.9), rate: rand(0.9, 1.05) });
      scheduleKnock();
    }, rand(11000, 22000));
  }, [timers]);

  return (
    <SceneShell
      scene={scene}
      onActive={(active) => {
        timers.clear();
        if (active) scheduleKnock();
      }}
      onEvent={(id) => {
        if (id === "ward-curtain") sway(1);
        if (id === "ward-wheelchair") rollWheelchair();
        if (id === "ward-shadow") passShadows();
      }}
    >
      {/* distant doorway figure */}
      <div className="clip-region" style={{ left: "41.3%", top: "29%", width: "5.8%", height: "21%" }}>
        <Silhouette ref={doorShadow} className="sil-door" />
      </div>

      {/* shadow behind the left curtains */}
      <Silhouette ref={curtainShadow} className="sil-curtain" variant="leaning" />

      {/* swaying torn curtain (a crop of the real photograph) */}
      <div
        ref={curtainRef}
        className="photo-crop curtain-crop"
        style={{
          left: `${CURTAIN.l}%`,
          top: `${CURTAIN.t}%`,
          width: `${CURTAIN.w}%`,
          height: `${CURTAIN.h}%`,
          backgroundImage: `url(${scene.background})`,
          backgroundSize: `${(100 / CURTAIN.w) * 100}% ${(100 / CURTAIN.h) * 100}%`,
          backgroundPosition: `${(CURTAIN.l / (100 - CURTAIN.w)) * 100}% ${(CURTAIN.t / (100 - CURTAIN.h)) * 100}%`,
        }}
      />

      {/* wheelchair that moves by itself */}
      <div ref={wheelchairRef} className="wheelchair" style={{ left: "35%", top: "57%", width: "12%" }}>
        <div className="wheelchair-bob">
          <img src="/images/wheelchair.jpg" alt="" draggable={false} />
        </div>
      </div>

      <Hotspot x={13} y={60} w={15} h={16} label="Examine bed 4 — read the patient record" hint="Bed 4" onActivate={() => openRecord("bed4")} />
      <Hotspot x={31} y={51} w={10} h={10} label="Examine bed 9 — read the observation chart" hint="Bed 9" onActivate={() => openRecord("bed9")} />
      <Hotspot x={64} y={56} w={11} h={11} label="Examine bed 12 — read the unidentified patient file" hint="Bed 12" onActivate={() => openRecord("bed12")} />
    </SceneShell>
  );
}
