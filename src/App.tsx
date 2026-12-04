import { useCallback, useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Flashlight from "./components/Flashlight";
import FilmOverlay from "./components/FilmOverlay";
import SceneManager from "./components/SceneManager";
import HorrorAudioController from "./components/HorrorAudioController";
import PatientRecord from "./components/PatientRecord";
import { horrorStore } from "./components/horrorStore";
import HospitalEntrance from "./scenes/HospitalEntrance";
import PatientWard from "./scenes/PatientWard";
import ECGRoom from "./scenes/ECGRoom";
import NurseCorridor from "./scenes/NurseCorridor";
import IsolationRoom from "./scenes/IsolationRoom";
import OperatingTheatre from "./scenes/OperatingTheatre";
import { horrorAudio } from "./audio/horrorAudio";
import { resetFlashlight, setBlackout } from "./hooks/useFlashlight";
import { lockScroll } from "./hooks/useHorrorUtils";

const PRELOAD = [
  "/images/hospital-exterior.jpg",
  "/images/hospital-door.jpg",
  "/images/patient-ward.jpg",
  "/images/ecg-room.jpg",
  "/images/nurse-corridor.jpg",
  "/images/isolation-room.jpg",
  "/images/operating-theatre.jpg",
  "/images/nurse-figure.jpg",
  "/images/final-figure.jpg",
  "/images/wheelchair.jpg",
];

function Experience({ onRestart }: { onRestart: () => void }) {
  const [journeyMounted, setJourneyMounted] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    lockScroll(true);
    PRELOAD.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const handleEntered = useCallback(() => {
    setEntered(true);
    window.scrollTo(0, 0);
    lockScroll(false);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, []);

  return (
    <div className="app">
      <a className="skip-note sr-only" href="#patient-ward">
        Interactive horror experience. Use Tab to find objects, Enter to interact, scroll or Page Down to go deeper, M to mute.
      </a>

      {journeyMounted && (
        <main className="journey" aria-label="Inside Ward 13">
          <PatientWard />
          <ECGRoom />
          <NurseCorridor />
          <IsolationRoom />
          <OperatingTheatre onRestart={onRestart} />
        </main>
      )}

      {!entered && <HospitalEntrance onEnterStart={() => setJourneyMounted(true)} onEntered={handleEntered} />}

      <Flashlight />
      <div id="fx-flash" aria-hidden="true" />
      {entered && <SceneManager />}
      <PatientRecord />
      <HorrorAudioController />
      <FilmOverlay />
    </div>
  );
}

export default function App() {
  const [run, setRun] = useState(0);

  const restart = useCallback(() => {
    horrorAudio.silence(300);
    setBlackout(false);
    resetFlashlight();
    lockScroll(false);
    window.scrollTo(0, 0);
    horrorStore.reset();
    setRun((r) => r + 1);
  }, []);

  return <Experience key={run} onRestart={restart} />;
}
