import { Howl, Howler } from "howler";
import type { PlayOptions, SoundId } from "../types/hospital";
import { SOUND_DEFS, renderSound } from "./synth";

type Listener = () => void;

class HorrorAudioEngine {
  private howls = new Map<SoundId, Howl>();
  private baseVolume = new Map<SoundId, number>();
  private loops = new Map<SoundId, { sid: number; level: number }>();
  private stopTimers = new Map<SoundId, number>();
  private listeners = new Set<Listener>();
  ready = false;
  muted = false;
  volume = 0.75;

  /** Must be called from a user gesture (click / key). */
  init() {
    if (this.ready) return;
    Howler.autoUnlock = true;
    Howler.volume(this.volume);
    for (const def of SOUND_DEFS) {
      const url = renderSound(def);
      this.baseVolume.set(def.id, def.volume);
      this.howls.set(
        def.id,
        new Howl({
          src: [url],
          format: ["wav"],
          loop: def.loop,
          volume: def.volume,
          preload: true,
        })
      );
    }
    this.ready = true;
    this.emit();
  }

  play(id: SoundId, opts: PlayOptions = {}) {
    const h = this.howls.get(id);
    if (!h) return -1;
    const sid = h.play();
    h.volume((this.baseVolume.get(id) ?? 1) * (opts.volume ?? 1), sid);
    if (opts.rate) h.rate(opts.rate, sid);
    if (typeof opts.pan === "number") {
      try {
        h.stereo(Math.max(-1, Math.min(1, opts.pan)), sid);
      } catch {
        /* stereo unsupported in html5 mode */
      }
    }
    return sid;
  }

  stop(id: SoundId) {
    this.howls.get(id)?.stop();
  }

  startLoop(id: SoundId, level = 1, fadeMs = 2000, rate?: number) {
    const h = this.howls.get(id);
    if (!h) return;
    const base = this.baseVolume.get(id) ?? 1;
    const pendingStop = this.stopTimers.get(id);
    if (pendingStop) {
      window.clearTimeout(pendingStop);
      this.stopTimers.delete(id);
    }
    const existing = this.loops.get(id);
    if (existing) {
      h.fade(h.volume(existing.sid) as number, base * level, fadeMs, existing.sid);
      existing.level = level;
      return;
    }
    const sid = h.play();
    if (rate) h.rate(rate, sid);
    h.volume(0, sid);
    h.fade(0, base * level, fadeMs, sid);
    this.loops.set(id, { sid, level });
  }

  setLoopLevel(id: SoundId, level: number, fadeMs = 1200) {
    if (!this.loops.has(id)) {
      if (level > 0) this.startLoop(id, level, fadeMs);
      return;
    }
    if (level <= 0) {
      this.stopLoop(id, fadeMs);
      return;
    }
    this.startLoop(id, level, fadeMs);
  }

  stopLoop(id: SoundId, fadeMs = 1500) {
    const h = this.howls.get(id);
    const loop = this.loops.get(id);
    if (!h || !loop) return;
    h.fade(h.volume(loop.sid) as number, 0, fadeMs, loop.sid);
    this.loops.delete(id);
    const t = window.setTimeout(() => {
      h.stop(loop.sid);
      this.stopTimers.delete(id);
    }, fadeMs + 50);
    this.stopTimers.set(id, t);
  }

  /** Cut everything for a moment of absolute silence. */
  silence(fadeMs = 400) {
    for (const id of Array.from(this.loops.keys())) this.stopLoop(id, fadeMs);
    this.howls.forEach((h, id) => {
      if (!SOUND_DEFS.find((d) => d.id === id)?.loop) h.fade(h.volume() as number, 0, fadeMs);
    });
    window.setTimeout(() => {
      this.howls.forEach((h, id) => {
        if (!SOUND_DEFS.find((d) => d.id === id)?.loop) {
          h.stop();
          h.volume(this.baseVolume.get(id) ?? 1);
        }
      });
    }, fadeMs + 30);
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    Howler.volume(this.volume);
    if (this.volume > 0 && this.muted) this.setMuted(false);
    this.emit();
  }

  setMuted(m: boolean) {
    this.muted = m;
    Howler.mute(m);
    this.emit();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }
}

export const horrorAudio = new HorrorAudioEngine();
