import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import SceneShell from "../components/SceneShell";
import Hotspot from "../components/Hotspot";
import Silhouette from "../components/Silhouette";
import { SCENES } from "../data/hospital";
import { closeRecord, horrorStore, openRecord, useHorrorState } from "../components/horrorStore";
import { horrorAudio } from "../audio/horrorAudio";
import { flickerFlashlight, setBlackout, setFlashlightRadius } from "../hooks/useFlashlight";
import { lockScroll, prefersReducedMotion } from "../hooks/useHorrorUtils";
import { screenFlash, shakeCamera } from "../components/fx";

const scene = SCENES["operating-theatre"];

interface Props {
  onRestart: () => void;
}

export default function OperatingTheatre({ onRestart }: Props) {
  const lampRef = useRef<HTMLDivElement>(null);
  const coneRef = useRef<HTMLDivElement>(null);
  const curtainShadow = useRef<HTMLDivElement>(null);
  const cornerShadow = useRef<HTMLDivElement>(null);
  const scareRef = useRef<HTMLDivElement>(null);
  const scareImg = useRef<HTMLImageElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const started = useRef(false);
  const ended = useHorrorState((s) => s.ended);

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
      lockScroll(false);
    };
  }, []);

  useEffect(() => {
    if (ended && endRef.current) {
      gsap.fromTo(endRef.current, { opacity: 0 }, { opacity: 1, duration: 3, ease: "power1.inOut" });
      gsap.fromTo(
        endRef.current.querySelectorAll(".end-line"),
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 2, stagger: 1.4, delay: 0.8 }
      );
    }
  }, [ended]);

  const lampOn = (tl: gsap.core.Timeline, at: number) => {
    const lamp = lampRef.current, cone = coneRef.current;
    tl.call(() => horrorAudio.play("lightOn", { volume: 0.9 }), [], at);
    [lamp, cone].forEach((el) => {
      if (!el) return;
      tl.to(el, { opacity: 0.8, duration: 0.05 }, at + 0.05)
        .to(el, { opacity: 0, duration: 0.05 }, at + 0.15)
        .to(el, { opacity: 0.6, duration: 0.04 }, at + 0.35)
        .to(el, { opacity: 0.1, duration: 0.08 }, at + 0.42)
        .to(el, { opacity: 1, duration: 0.6 }, at + 0.7);
    });
    tl.call(() => horrorAudio.startLoop("buzz", 0.7, 800), [], at + 0.7);
  };

  const beginFinale = () => {
    if (started.current) return;
    started.current = true;
    const reduced = prefersReducedMotion();
    lockScroll(true);
    setFlashlightRadius(210);
    horrorAudio.startLoop("drone", 1, 3000);

    const tl = gsap.timeline();
    tlRef.current = tl;

    lampOn(tl, 1.6);

    // a shadow moves behind the curtain
    tl.call(() => horrorAudio.play("whisper", { volume: 0.8, pan: -0.75 }), [], 4.2);
    tl.fromTo(
      curtainShadow.current,
      { left: "2%", opacity: 0 },
      { keyframes: [{ opacity: 0.65, duration: 0.6 }, { left: "24%", duration: 2.8, ease: "sine.inOut" }, { opacity: 0, duration: 0.6 }] },
      4.2
    );

    // something standing in the dark corner
    tl.fromTo(cornerShadow.current, { opacity: 0 }, { opacity: 0.55, duration: 1.6 }, 6.4);
    tl.to(cornerShadow.current, { opacity: 0, duration: 0.08 }, 8.6);
    tl.call(() => flickerFlashlight(400), [], 8.6);

    // footsteps approach, faster and louder
    let t = 7.4;
    let interval = 1.0;
    let i = 0;
    while (t < 12.1) {
      const k = i;
      tl.call(
        () => horrorAudio.play("footstep", { volume: Math.min(1, 0.15 + k * 0.08), rate: 0.9 + Math.random() * 0.1, pan: Math.max(0, 0.8 - k * 0.07) }),
        [],
        t
      );
      t += interval;
      interval = Math.max(0.32, interval * 0.86);
      i++;
    }
    tl.call(() => horrorAudio.play("riser", { volume: 0.8 }), [], 8.2);

    // total darkness
    tl.call(() => {
      closeRecord();
      horrorAudio.play("bang", { volume: 0.7, rate: 1.3 });
      horrorAudio.silence(120);
      setBlackout(true);
      if (lampRef.current) gsap.set(lampRef.current, { opacity: 0 });
      if (coneRef.current) gsap.set(coneRef.current, { opacity: 0 });
    }, [], 12.25);
    tl.call(() => horrorAudio.play("breath", { volume: 0.6 }), [], 13.4);

    // the reveal
    tl.call(() => {
      const s = scareRef.current, img = scareImg.current;
      if (!s || !img) return;
      gsap.set(s, { autoAlpha: 1 });
      if (reduced) gsap.fromTo(img, { opacity: 0 }, { opacity: 1, duration: 0.25 });
      else gsap.fromTo(img, { scale: 1.45, opacity: 0.6 }, { scale: 1.02, opacity: 1, duration: 0.18, ease: "expo.out" });
      if (!reduced) gsap.to(img, { scale: 1.12, duration: 1.2, ease: "none", delay: 0.18 });
      horrorAudio.play("jumpscare", { volume: 1 });
      horrorAudio.play("impact", { volume: 0.9 });
      screenFlash("rgba(235,240,240,0.9)", 0.12);
      shakeCamera(28, 1.1);
      if (!reduced) gsap.fromTo(s, { x: -14, y: 8 }, { x: 0, y: 0, duration: 0.05, repeat: 14, yoyo: true, ease: "none" });
    }, [], 14.7);

    // fade into silence and darkness
    tl.call(() => {
      if (scareRef.current) gsap.to(scareRef.current, { autoAlpha: 0, duration: 0.06 });
    }, [], 15.95);
    tl.call(() => {
      horrorStore.set({ ended: true });
    }, [], 18.5);
  };

  return (
    <SceneShell
      scene={scene}
      onActive={(active) => {
        if (active && !started.current) horrorAudio.startLoop("drone", 0.5, 3000);
        if (!active && !started.current) horrorAudio.stopLoop("drone", 1500);
      }}
      onEvent={(id) => id === "theatre-begin" && beginFinale()}
      emissive={
        <>
      <div ref={coneRef} className="surgical-cone" style={{ opacity: 0 }} aria-hidden="true" />
      <div ref={lampRef} className="surgical-light" style={{ left: "51.6%", top: "24.5%", opacity: 0 }} aria-hidden="true" />
        </>
      }
      overlay={
        <>
          {typeof document !== "undefined" &&
            createPortal(
              <div ref={scareRef} className="jumpscare" aria-hidden="true">
                <img ref={scareImg} src="/images/final-figure.jpg" alt="" draggable={false} />
              </div>,
              document.body
            )}
          {ended &&
            createPortal(
              <div ref={endRef} className="ending" role="dialog" aria-label="The end">
                <p className="end-line end-small">03:13 AM · Theatre 13</p>
                <h2 className="end-line">Some patients never left.</h2>
                <p className="end-line end-sub">Neither did you.</p>
                <p className="end-line end-meta">Ward 13 · Established 1897 · Closed Forever</p>
                <button type="button" className="end-line end-btn" onClick={onRestart} autoFocus>
                  Walk back to the entrance
                </button>
              </div>,
              document.body
            )}
        </>
      }
    >
      <Silhouette ref={curtainShadow} className="sil-theatre-curtain" />
      <Silhouette ref={cornerShadow} className="sil-corner" variant="leaning" />
      <Hotspot x={17} y={76} w={18} h={12} label="Read the surgical register beside the instruments" hint="Surgical register" onActivate={() => openRecord("surgical")} />
    </SceneShell>
  );
}
