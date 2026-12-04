import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Hotspot from "../components/Hotspot";
import { horrorAudio } from "../audio/horrorAudio";
import { setDarkness, setFlashlightRadius } from "../hooks/useFlashlight";
import { prefersReducedMotion } from "../hooks/useHorrorUtils";

interface Props {
  onEnterStart: () => void;
  onEntered: () => void;
}

export default function HospitalEntrance({ onEnterStart, onEntered }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const exteriorCam = useRef<HTMLDivElement>(null);
  const exteriorEm = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const doorLayer = useRef<HTMLDivElement>(null);
  const doorCam = useRef<HTMLDivElement>(null);
  const leftDoor = useRef<HTMLDivElement>(null);
  const rightDoor = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);

  // atmospheric setup + flickering entrance lamp
  useEffect(() => {
    setFlashlightRadius(320);
    setDarkness(0.72);
    const reduced = prefersReducedMotion();
    let t = 0;
    const flick = () => {
      const lamp = lampRef.current;
      if (!lamp) return;
      const burst = Math.random() < 0.25;
      if (burst && !reduced) {
        gsap.timeline()
          .to(lamp, { opacity: 0.1, duration: 0.05 })
          .to(lamp, { opacity: 0.9, duration: 0.04 })
          .to(lamp, { opacity: 0.05, duration: 0.08 })
          .to(lamp, { opacity: 1, duration: 0.05 });
      } else {
        gsap.to(lamp, { opacity: 0.75 + Math.random() * 0.25, duration: 0.3 });
      }
      t = window.setTimeout(flick, 400 + Math.random() * 1800);
    };
    flick();
    gsap.fromTo(titleRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 3, delay: 0.6, ease: "power2.out" });
    return () => window.clearTimeout(t);
  }, []);

  const enter = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setStarted(true);
    horrorAudio.init();
    horrorAudio.startLoop("wind", 1, 1500);
    horrorAudio.startLoop("ambience", 0.35, 3000);

    const reduced = prefersReducedMotion();
    const k = reduced ? 0.5 : 1;
    const tl = gsap.timeline();
    tl.to(titleRef.current, { opacity: 0, y: -10, duration: 0.8 * k }, 0);
    if (!reduced) {
      tl.to([exteriorCam.current, exteriorEm.current], { scale: 3.4, duration: 3.2, ease: "power2.in" }, 0);
      [0.1, 0.75, 1.4, 2.0, 2.55].forEach((at, i) =>
        tl.call(() => horrorAudio.play("footstep", { volume: 0.35 + i * 0.12, rate: 0.95 + Math.random() * 0.1, pan: i % 2 ? 0.15 : -0.15 }), [], at)
      );
    } else {
      tl.call(() => horrorAudio.play("footstep", { volume: 0.5 }), [], 0.1);
    }
    const doorAt = reduced ? 0.6 : 2.7;
    tl.fromTo(doorLayer.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 * k }, doorAt);
    tl.fromTo(doorCam.current, { scale: reduced ? 1 : 1.12 }, { scale: 1, duration: 1.2 * k, ease: "power2.out" }, doorAt);
    tl.call(() => {
      setFlashlightRadius(280);
      setDarkness(0.9);
    }, [], doorAt + 0.4);
    const openAt = doorAt + 1.3 * k;
    tl.call(() => horrorAudio.play("creak", { volume: 1 }), [], openAt);
    // mount the hospital interior behind the door as it starts to open
    tl.call(onEnterStart, [], openAt + 0.2);
    tl.to(leftDoor.current, { rotateY: -100, duration: 2.6 * k, ease: "power2.inOut" }, openAt + 0.1);
    tl.to(rightDoor.current, { rotateY: 100, duration: 2.7 * k, ease: "power2.inOut" }, openAt + 0.15);
    if (!reduced) tl.to(doorCam.current, { scale: 1.9, duration: 3.2, ease: "power2.in" }, openAt + 0.6);
    tl.call(() => {
      horrorAudio.play("whoosh", { volume: 0.5 });
      horrorAudio.setLoopLevel("wind", 0.35, 3000);
      horrorAudio.setLoopLevel("ambience", 1, 4000);
      setFlashlightRadius(260);
      setDarkness(0.95);
    }, [], openAt + 2.3 * k);
    tl.to(rootRef.current, { autoAlpha: 0, duration: 1.6 * k, ease: "power1.inOut" }, openAt + 2.6 * k);
    tl.call(onEntered, [], openAt + 4.3 * k);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && !startedRef.current && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={rootRef} className="entrance" aria-label="Hospital entrance">
      {/* Exterior */}
      <div className="entrance-exterior">
        <div ref={exteriorCam} className="scene-camera" style={{ transformOrigin: "50.2% 62%" }}>
          <div className="scene-parallax">
            <div className="scene-frame">
              <img src="/images/hospital-exterior.jpg" alt="" className="scene-bg" draggable={false} />
              <Hotspot
                x={50.2}
                y={62.5}
                w={8}
                h={24}
                label="Push open the hospital door and enter Ward 13"
                hint="Enter"
                onActivate={enter}
                disabled={started}
                className="hotspot-door"
              />
            </div>
          </div>
        </div>
        <div className="fog fog-a" />
        <div className="fog fog-b" />
        <div className="scene-grade" />
        <div className="scene-dark" />
        <div ref={exteriorEm} className="scene-camera scene-emissive" style={{ transformOrigin: "50.2% 62%" }}>
          <div className="scene-parallax">
            <div className="scene-frame">
              <div ref={lampRef} className="entrance-lamp" style={{ left: "50.2%", top: "49.3%" }} />
              <div className="entrance-lamp-pool" style={{ left: "50.2%", top: "76%" }} />
            </div>
          </div>
        </div>
        <div className="fog fog-c" />
      </div>

      <div ref={titleRef} className="entrance-title">
        <span className="entrance-overline">St. Agnes Infirmary</span>
        <h1>
          The Abandoned
          <br />
          Hospital
        </h1>
        <p className="entrance-sub">Ward 13 · Established 1897 · Closed Forever</p>
        <p className="entrance-tag">Some patients never left...</p>
      </div>

      {!started && (
        <div className="entrance-instructions">
          <span>Move your light across the building</span>
          <span className="sep" aria-hidden="true" />
          <span>Click the door to enter</span>
        </div>
      )}

      {/* Door close-up */}
      <div ref={doorLayer} className="door-layer" aria-hidden="true">
        <div ref={doorCam} className="door-cam">
          <div className="door-frame">
            <div className="door-void">
              <img src="/images/patient-ward.jpg" alt="" />
            </div>
            <div ref={leftDoor} className="door-half door-left" />
            <div ref={rightDoor} className="door-half door-right" />
          </div>
        </div>
        <div className="scene-grade" />
        <div className="scene-dark" />
      </div>
    </div>
  );
}
