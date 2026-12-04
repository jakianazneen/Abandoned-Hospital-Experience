import { useEffect, useRef } from "react";

export type ECGMode = "off" | "boot" | "normal" | "tachy" | "vf" | "flat";

interface Props {
  mode: ECGMode;
  onBeat?: () => void;
}

const g = (u: number, c: number, w: number) => Math.exp(-(((u - c) / w) ** 2));

/** Realistic sweeping ECG trace drawn on a canvas, CRT phosphor style. */
export default function ECGMonitor({ mode, onBeat }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const beatRef = useRef(onBeat);
  modeRef.current = mode;
  beatRef.current = onBeat;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let W = 0, H = 0, dpr = 1;
    let trace = new Float32Array(1);
    let sweep = 0;
    let simT = 0;
    let beatStart = -10;
    let nextBeat = 0.4;
    let rr = 0.83;
    let pvc = false;
    let hr = 72;
    let spo2 = 97;
    let blink = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(60, Math.floor(r.width * dpr));
      H = Math.max(40, Math.floor(r.height * dpr));
      canvas.width = W;
      canvas.height = H;
      trace = new Float32Array(W).fill(NaN);
      sweep = 0;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const value = (t: number, m: ECGMode) => {
      if (m === "flat" || m === "boot" || m === "off") return (Math.random() - 0.5) * 0.015;
      if (m === "vf") {
        return (
          0.35 * Math.sin(t * 31 + Math.sin(t * 3) * 4) +
          0.22 * Math.sin(t * 47 + Math.sin(t * 1.7) * 6) +
          0.1 * Math.sin(t * 13) +
          (Math.random() - 0.5) * 0.05
        ) * (0.6 + 0.4 * Math.sin(t * 2.3));
      }
      // beat scheduling
      if (t >= nextBeat) {
        beatStart = t - nextBeat > 0.1 ? t : nextBeat;
        if (m === "normal") {
          rr = 0.83 + (Math.random() - 0.5) * 0.04;
          pvc = false;
        } else {
          rr = 0.36 + Math.random() * 0.22;
          pvc = Math.random() < 0.28;
        }
        nextBeat = beatStart + rr;
        beatRef.current?.();
      }
      const u = t - beatStart;
      const k = m === "tachy" ? 0.7 : 1;
      if (pvc) {
        return 0.9 * g(u, 0.12 * k, 0.05) - 0.55 * g(u, 0.24 * k, 0.07) + (Math.random() - 0.5) * 0.02;
      }
      return (
        0.12 * g(u, 0.08 * k, 0.025) -
        0.12 * g(u, 0.17 * k, 0.01) +
        1.0 * g(u, 0.19 * k, 0.011) -
        0.26 * g(u, 0.212 * k, 0.012) +
        (m === "tachy" ? -0.22 : 0.27) * g(u, 0.4 * k, 0.045) +
        (Math.random() - 0.5) * 0.012
      );
    };

    let last = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = modeRef.current;
      blink += dt;
      ctx.clearRect(0, 0, W, H);
      if (m === "off") {
        raf = requestAnimationFrame(draw);
        return;
      }

      // background phosphor + grid
      ctx.fillStyle = "rgba(4,14,9,0.96)";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(90,160,110,0.08)";
      ctx.lineWidth = 1;
      const gs = Math.max(6, Math.floor(W / 16));
      for (let x = 0; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // advance sweep
      const speed = W * 0.28; // px per second
      const steps = Math.max(1, Math.round(speed * dt));
      for (let i = 0; i < steps; i++) {
        simT += 1 / speed;
        trace[sweep] = value(simT, m);
        sweep = (sweep + 1) % W;
        const gap = Math.floor(W * 0.04);
        for (let j = 1; j <= gap; j++) trace[(sweep + j) % W] = NaN;
      }

      // trace
      const base = H * 0.62;
      const amp = H * 0.36;
      const col = m === "vf" || m === "flat" ? "rgba(214,190,150,0.95)" : "rgba(150,226,168,0.95)";
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, 1.4 * dpr);
      ctx.shadowColor = col;
      ctx.shadowBlur = 6 * dpr;
      ctx.beginPath();
      let pen = false;
      for (let x = 0; x < W; x++) {
        const v = trace[x];
        if (Number.isNaN(v)) { pen = false; continue; }
        const y = base - v * amp;
        if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // read-outs
      const fs = Math.max(8, Math.floor(H * 0.11));
      ctx.font = `${fs}px "IBM Plex Mono", monospace`;
      ctx.fillStyle = "rgba(150,226,168,0.75)";
      ctx.textBaseline = "top";
      ctx.fillText("II  25mm/s", W * 0.04, H * 0.05);
      if (m === "boot") {
        ctx.fillText("CARDIOSCOPE MK.II", W * 0.04, H * 0.22);
        ctx.fillText("SELF TEST ........", W * 0.04, H * 0.36);
      }
      if (m === "normal") { hr += (72 - hr) * 0.05 + (Math.random() - 0.5) * 0.3; spo2 += (97 - spo2) * 0.02; }
      if (m === "tachy") { hr += (158 - hr) * 0.03 + (Math.random() - 0.5) * 4; spo2 += (84 - spo2) * 0.01; }
      if (m === "vf") { spo2 += (61 - spo2) * 0.02; }
      if (m === "flat") { hr = 0; spo2 += (0 - spo2) * 0.02; }
      const big = Math.floor(H * 0.2);
      ctx.font = `${big}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "right";
      ctx.fillStyle = m === "tachy" || m === "vf" ? "rgba(226,170,130,0.95)" : "rgba(150,226,168,0.9)";
      const hrText = m === "vf" ? "---" : m === "boot" ? "--" : String(Math.round(hr));
      ctx.fillText(hrText, W * 0.96, H * 0.04);
      ctx.font = `${Math.floor(fs * 0.85)}px "IBM Plex Mono", monospace`;
      ctx.fillText(`HR   SpO2 ${m === "boot" ? "--" : Math.round(spo2)}`, W * 0.96, H * 0.04 + big);
      ctx.textAlign = "left";

      if ((m === "vf" || m === "flat") && Math.floor(blink * 2.5) % 2 === 0) {
        ctx.fillStyle = "rgba(196,72,58,0.95)";
        ctx.font = `${Math.floor(H * 0.13)}px "IBM Plex Mono", monospace`;
        ctx.fillText(m === "vf" ? "! V-FIB" : "! ASYSTOLE", W * 0.04, H * 0.84);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="ecg-canvas" aria-hidden="true" />;
}
