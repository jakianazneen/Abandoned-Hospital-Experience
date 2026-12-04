import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX, Headphones } from "lucide-react";
import { horrorAudio } from "../audio/horrorAudio";

const snapshot = () => `${horrorAudio.ready}|${horrorAudio.muted}|${horrorAudio.volume}`;

export default function HorrorAudioController() {
  useSyncExternalStore((cb) => horrorAudio.subscribe(cb), snapshot);
  const { muted, volume, ready } = horrorAudio;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "m" || e.key === "M") && !(e.target instanceof HTMLInputElement)) {
        horrorAudio.setMuted(!horrorAudio.muted);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="audio-ctrl" role="group" aria-label="Sound controls">
      {!ready && (
        <span className="audio-hint">
          <Headphones size={14} strokeWidth={1.5} aria-hidden="true" /> Headphones recommended
        </span>
      )}
      <button
        type="button"
        className="audio-btn"
        onClick={() => horrorAudio.setMuted(!muted)}
        aria-pressed={muted}
        aria-label={muted ? "Unmute sound (M)" : "Mute sound (M)"}
        title={muted ? "Unmute (M)" : "Mute (M)"}
      >
        {muted || volume === 0 ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />}
      </button>
      <label className="audio-slider">
        <span className="sr-only">Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          onChange={(e) => horrorAudio.setVolume(parseFloat(e.target.value))}
          aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)} percent`}
          style={{ ["--vol" as string]: `${(muted ? 0 : volume) * 100}%` }}
        />
      </label>
    </div>
  );
}
