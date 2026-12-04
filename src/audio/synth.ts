/**
 * Procedural horror sound design.
 * Every sound is synthesised offline into a PCM buffer and encoded as WAV,
 * then handed to Howler.js. No external audio files / licences required.
 */
import type { SoundId } from "../types/hospital";

export const SR = 22050;
const TAU = Math.PI * 2;

type Rand = () => number;
function mulberry(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buf = (sec: number) => new Float32Array(Math.max(1, Math.floor(sec * SR)));

function noise(sec: number, r: Rand) {
  const b = buf(sec);
  for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1;
  return b;
}

function lp(x: Float32Array, fc: number) {
  const a = 1 - Math.exp((-TAU * fc) / SR);
  const out = new Float32Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y += a * (x[i] - y);
    out[i] = y;
  }
  return out;
}

function hp(x: Float32Array, fc: number) {
  const l = lp(x, fc);
  for (let i = 0; i < x.length; i++) l[i] = x[i] - l[i];
  return l;
}

function bp(x: Float32Array, f: number, q: number, fFn?: (i: number) => number) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b2 = 0, a1 = 0, a2 = 0;
  const compute = (freq: number) => {
    const w = (TAU * Math.min(Math.max(freq, 20), SR * 0.45)) / SR;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    b0 = alpha / a0;
    b2 = -alpha / a0;
    a1 = (-2 * Math.cos(w)) / a0;
    a2 = (1 - alpha) / a0;
  };
  compute(f);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    if (fFn && (i & 63) === 0) compute(fFn(i));
    const y = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

function mixInto(target: Float32Array, src: Float32Array, gain = 1, offset = 0) {
  for (let i = 0; i < src.length && i + offset < target.length; i++) {
    target[i + offset] += src[i] * gain;
  }
  return target;
}

function normalize(x: Float32Array, peak = 0.8) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  if (m > 0) {
    const g = peak / m;
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

function fadeEdges(x: Float32Array, inS = 0.005, outS = 0.02) {
  const ni = Math.floor(inS * SR), no = Math.floor(outS * SR);
  for (let i = 0; i < ni && i < x.length; i++) x[i] *= i / ni;
  for (let i = 0; i < no && i < x.length; i++) x[x.length - 1 - i] *= i / no;
  return x;
}

/** Crossfade the tail into the head so the buffer loops seamlessly. */
function loopify(x: Float32Array, xfSec: number) {
  const X = Math.floor(xfSec * SR);
  const N = x.length;
  const out = new Float32Array(N - X);
  for (let i = 0; i < out.length; i++) {
    if (i < X) {
      const k = i / X;
      out[i] = x[i] * Math.sqrt(k) + x[N - X + i] * Math.sqrt(1 - k);
    } else out[i] = x[i];
  }
  return out;
}

/** Small Schroeder reverb for a sense of large empty tiled rooms. */
function reverb(x: Float32Array, mix = 0.3, tail = 1.2, decay = 0.8) {
  const n = x.length + Math.floor(tail * SR);
  const dry = new Float32Array(n);
  dry.set(x);
  const wet = new Float32Array(n);
  const combs = [778, 808, 745, 711, 901];
  for (const d of combs) {
    const line = new Float32Array(d);
    let idx = 0;
    let lpState = 0;
    for (let i = 0; i < n; i++) {
      const out = line[idx];
      lpState = out * 0.7 + lpState * 0.3;
      line[idx] = dry[i] + lpState * decay;
      wet[i] += out / combs.length;
      idx = (idx + 1) % d;
    }
  }
  for (const d of [112, 278]) {
    const line = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const bufOut = line[idx];
      const input = wet[i];
      const out = -input * 0.5 + bufOut;
      line[idx] = input + bufOut * 0.5;
      wet[i] = out;
      idx = (idx + 1) % d;
    }
  }
  for (let i = 0; i < n; i++) dry[i] = dry[i] * (1 - mix) + wet[i] * mix * 2.2;
  return dry;
}

/* ------------------------------------------------------------------ */
/* Sound builders                                                      */
/* ------------------------------------------------------------------ */

function ambience() {
  const r = mulberry(11);
  const b = buf(11);
  let br = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    br = (br + (r() * 2 - 1) * 0.03) * 0.996;
    b[i] =
      br * 0.9 +
      0.22 * Math.sin(TAU * 55 * t) * (0.6 + 0.4 * Math.sin(TAU * 0.07 * t)) +
      0.18 * Math.sin(TAU * 55.35 * t) +
      0.1 * Math.sin(TAU * 82.6 * t) * (0.5 + 0.5 * Math.sin(TAU * 0.05 * t + 1)) +
      0.018 * Math.sin(TAU * 1318 * t) * Math.max(0, Math.sin(TAU * 0.11 * t));
  }
  return normalize(loopify(lp(b, 900), 1), 0.6);
}

function wind() {
  const r = mulberry(22);
  const n = noise(9, r);
  const body = bp(n, 400, 0.7, (i) => {
    const t = i / SR;
    return 280 + 420 * (0.5 + 0.5 * Math.sin(TAU * 0.13 * t + Math.sin(TAU * 0.04 * t) * 2));
  });
  const whistle = bp(n, 1000, 9, (i) => 900 + 300 * Math.sin(TAU * 0.09 * (i / SR)));
  const out = buf(9);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const g = Math.pow(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * 0.09 * t + Math.sin(TAU * 0.031 * t) * 2)), 2);
    out[i] = (body[i] * 1.0 + whistle[i] * 0.35) * g;
  }
  return normalize(loopify(out, 1.2), 0.6);
}

function buzz() {
  const r = mulberry(33);
  const b = buf(4.2);
  let crackle = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let s = 0;
    for (let k = 1; k <= 7; k++) s += Math.sin(TAU * 120 * k * t) / (k * 1.3);
    const hiss = (r() * 2 - 1) * Math.pow(Math.abs(Math.sin(TAU * 60 * t)), 12) * 0.35;
    if (crackle <= 0 && r() < 0.00035) crackle = Math.floor(SR * (0.02 + r() * 0.06));
    const cr = crackle-- > 0 ? (r() * 2 - 1) * 0.9 : 0;
    b[i] = s * 0.25 + hiss + cr;
  }
  return normalize(loopify(b, 0.2), 0.5);
}

function drone() {
  const r = mulberry(44);
  const b = buf(11);
  const freqs = [41.2, 41.7, 61.8, 82.5, 123.6];
  const ph = freqs.map(() => r());
  let br = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let s = 0;
    freqs.forEach((f, k) => {
      ph[k] = (ph[k] + f / SR) % 1;
      s += (2 * ph[k] - 1) / (k + 1.5);
    });
    br = (br + (r() * 2 - 1) * 0.03) * 0.997;
    b[i] = s * (0.6 + 0.4 * Math.sin(TAU * 0.06 * t)) + br * 0.7;
  }
  return normalize(loopify(lp(lp(b, 260), 400), 1.5), 0.65);
}

function creak() {
  const r = mulberry(55);
  const d = 2.9;
  const exc = buf(d);
  let phase = 0;
  for (let i = 0; i < exc.length; i++) {
    const t = i / SR;
    const rate = 22 + 95 * Math.pow(Math.sin((Math.PI * t) / d), 1.5) + (r() - 0.5) * 25;
    phase += rate / SR;
    if (phase >= 1) {
      phase -= 1;
      exc[i] = 0.4 + r() * 0.6;
    }
    exc[i] += (r() * 2 - 1) * 0.02;
  }
  const drift = (base: number) => (i: number) => base * (1 + 0.1 * Math.sin(TAU * 0.6 * (i / SR)));
  const out = buf(d);
  mixInto(out, bp(exc, 480, 14, drift(480)), 1);
  mixInto(out, bp(exc, 1120, 16, drift(1120)), 0.8);
  mixInto(out, bp(exc, 2350, 12, drift(2350)), 0.4);
  mixInto(out, bp(exc, 3400, 10, drift(3400)), 0.15);
  // final heavy wooden settle
  const thud = buf(0.4);
  for (let i = 0; i < thud.length; i++) {
    const t = i / SR;
    thud[i] = Math.sin(TAU * 70 * t) * Math.exp(-t * 18) * 0.6;
  }
  mixInto(out, thud, 1, Math.floor((d - 0.45) * SR));
  return normalize(reverb(fadeEdges(out, 0.05, 0.1), 0.3, 1.4), 0.85);
}

function footstep() {
  const r = mulberry(66);
  const d = 0.45;
  const b = buf(d);
  const n = lp(noise(d, r), 1500);
  const g = hp(noise(d, r), 3000);
  let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const f = 90 * Math.exp(-t * 9) + 48;
    ph += f / SR;
    b[i] =
      Math.sin(TAU * ph) * Math.exp(-t * 24) +
      n[i] * Math.exp(-t * 40) * 1.4 +
      g[i] * Math.exp(-t * 70) * 0.25;
  }
  return normalize(reverb(fadeEdges(b, 0.002, 0.05), 0.32, 1.0), 0.85);
}

function heartbeat() {
  const b = buf(0.95);
  const thump = (start: number, f0: number, amp: number, dec: number) => {
    let ph = 0;
    for (let i = Math.floor(start * SR); i < b.length; i++) {
      const t = i / SR - start;
      const f = f0 * (1 + 0.6 * Math.exp(-t * 30));
      ph += f / SR;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * dec);
      b[i] += (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * ph * 2)) * env * amp;
    }
  };
  thump(0.01, 52, 1, 17);
  thump(0.29, 64, 0.7, 22);
  return normalize(fadeEdges(lp(b, 220), 0.002, 0.08), 0.95);
}

function beep() {
  const b = buf(0.17);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = Math.sin(TAU * 1000 * t) + 0.12 * Math.sin(TAU * 2000 * t);
  }
  return normalize(fadeEdges(b, 0.004, 0.03), 0.6);
}

function flatline() {
  const b = buf(3.6);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = Math.sin(TAU * 1000 * t) + 0.1 * Math.sin(TAU * 2000 * t);
  }
  return normalize(fadeEdges(b, 0.01, 0.5), 0.55);
}

function alarm() {
  const b = buf(0.95);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const seg = Math.floor(t / 0.22);
    const f = seg % 2 === 0 ? 880 : 698;
    const local = t - seg * 0.22;
    const env = local < 0.19 ? Math.min(1, local / 0.005) * Math.min(1, (0.19 - local) / 0.01) : 0;
    b[i] = (Math.sin(TAU * f * t) + Math.sin(TAU * 3 * f * t) / 4) * env;
  }
  return normalize(b, 0.55);
}

function whisper() {
  const r = mulberry(77);
  const d = 4.6;
  const n = noise(d, r);
  const vowels = [
    [650, 1150],
    [380, 2100],
    [320, 850],
    [520, 1750],
    [450, 1000],
  ];
  type Seg = { s: number; e: number; f1: number; f2: number; sib: boolean };
  const segs: Seg[] = [];
  let t = 0.15;
  while (t < d - 0.3) {
    const words = 2 + Math.floor(r() * 4);
    for (let w = 0; w < words && t < d - 0.3; w++) {
      const len = 0.08 + r() * 0.22;
      const v = vowels[Math.floor(r() * vowels.length)];
      segs.push({ s: t, e: t + len, f1: v[0], f2: v[1], sib: r() < 0.3 });
      t += len + r() * 0.04;
    }
    t += 0.25 + r() * 0.4;
  }
  const segAt = (time: number) => segs.find((s) => time >= s.s && time < s.e);
  const f1 = bp(n, 500, 5, (i) => segAt(i / SR)?.f1 ?? 500);
  const f2 = bp(n, 1500, 7, (i) => segAt(i / SR)?.f2 ?? 1500);
  const sib = hp(n, 4500);
  const out = buf(d);
  for (let i = 0; i < out.length; i++) {
    const time = i / SR;
    const s = segAt(time);
    if (!s) continue;
    const k = (time - s.s) / (s.e - s.s);
    const env = Math.sin(Math.PI * k);
    out[i] = s.sib ? sib[i] * env * 0.45 : (f1[i] + f2[i] * 0.8) * env;
  }
  return normalize(reverb(out, 0.45, 1.6, 0.82), 0.7);
}

function scratch() {
  const r = mulberry(88);
  const d = 3.2;
  const n = noise(d, r);
  const h = bp(hp(n, 1800), 3200, 1.6);
  const out = buf(d);
  let t = 0.05;
  while (t < d - 0.4) {
    const len = 0.18 + r() * 0.3;
    const s = Math.floor(t * SR), e = Math.floor((t + len) * SR);
    let grain = 1;
    for (let i = s; i < e && i < out.length; i++) {
      if ((i & 31) === 0) grain = r() < 0.35 ? 1 : 0.25;
      const k = (i - s) / (e - s);
      out[i] += h[i] * grain * Math.pow(Math.sin(Math.PI * k), 0.6);
    }
    t += len + 0.05 + r() * 0.3;
  }
  return normalize(reverb(out, 0.22, 0.8), 0.7);
}

function knock() {
  const r = mulberry(99);
  const out = buf(1.5);
  const times = [0, 0.27, 0.52];
  const amps = [1, 0.85, 1.05];
  times.forEach((st, k) => {
    const n = lp(noise(0.3, r), 900);
    const k1 = buf(0.3);
    for (let i = 0; i < k1.length; i++) {
      const t = i / SR;
      k1[i] =
        Math.sin(TAU * 96 * t) * Math.exp(-t * 26) +
        0.5 * Math.sin(TAU * 188 * t) * Math.exp(-t * 40) +
        n[i] * Math.exp(-t * 70) * 1.2;
    }
    mixInto(out, k1, amps[k], Math.floor(st * SR));
  });
  return normalize(reverb(out, 0.35, 1.2), 0.85);
}

function bang() {
  const r = mulberry(111);
  const d = 1.6;
  const out = buf(d);
  const n = lp(noise(d, r), 2200);
  const partials = [180, 293, 417, 611, 873, 1240];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = Math.sin(TAU * 48 * t) * Math.exp(-t * 6) * 1.2;
    partials.forEach((f, k) => (s += (Math.sin(TAU * f * t) * Math.exp(-t * (5 + k * 2))) / (k + 1.5)));
    out[i] = s + n[i] * Math.exp(-t * 28) * 1.3;
  }
  return normalize(reverb(fadeEdges(out, 0.001, 0.1), 0.4, 1.6), 0.95);
}

function impact() {
  const r = mulberry(122);
  const d = 3;
  const out = buf(d);
  const n = lp(noise(d, r), 600);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (30 + 50 * Math.exp(-t * 5)) / SR;
    out[i] = Math.sin(TAU * ph) * Math.exp(-t * 1.6) * 1.3 + n[i] * Math.exp(-t * 4) * 0.8;
  }
  return normalize(reverb(fadeEdges(out, 0.001, 0.3), 0.45, 2), 0.95);
}

function jumpscare() {
  const r = mulberry(133);
  const d = 2.3;
  const out = buf(d);
  const freqs = [311, 329.6, 466, 622, 659, 932, 987];
  const ph = freqs.map(() => r());
  const nz = bp(noise(d, r), 2800, 1.4);
  let sub = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    freqs.forEach((f, k) => {
      const vib = 1 + 0.025 * Math.sin(TAU * (6.5 + k * 0.7) * t);
      ph[k] = (ph[k] + (f * vib) / SR) % 1;
      s += (2 * ph[k] - 1) / freqs.length;
    });
    sub += (40 + 60 * Math.exp(-t * 6)) / SR;
    const env = Math.min(1, t / 0.004) * (t < 1 ? 1 : Math.exp(-(t - 1) * 3.2));
    out[i] = (s * 1.4 + nz[i] * 0.9) * env + Math.sin(TAU * sub) * Math.exp(-t * 2.5) * 0.9;
  }
  return normalize(reverb(lp(out, 4200), 0.25, 1.2), 0.92);
}

function riser() {
  const r = mulberry(144);
  const d = 4;
  const n = noise(d, r);
  const sweep = bp(n, 200, 2, (i) => 200 + 2800 * Math.pow(i / (d * SR), 2));
  const out = buf(d);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const k = t / d;
    ph = (ph + (60 + 220 * k * k) / SR) % 1;
    out[i] = (sweep[i] * 1.2 + (2 * ph - 1) * 0.4) * k * k;
  }
  return normalize(fadeEdges(lp(out, 5000), 0.2, 0.006), 0.85);
}

function rattle() {
  const r = mulberry(155);
  const out = buf(1.1);
  const partials = [1730, 2610, 3870, 5200];
  let t0 = 0.02;
  for (let c = 0; c < 7; c++) {
    const click = buf(0.15);
    const n = lp(noise(0.15, r), 1200);
    const heavy = c === 6 ? 1.6 : 1;
    for (let i = 0; i < click.length; i++) {
      const t = i / SR;
      let s = 0;
      partials.forEach((f, k) => (s += (Math.sin(TAU * f * (1 + (r() - 0.5) * 0.002) * t) * Math.exp(-t * (70 + k * 15))) / (k + 1)));
      click[i] = s * 0.8 + n[i] * Math.exp(-t * 60) * heavy;
    }
    mixInto(out, click, 0.7 + r() * 0.5, Math.floor(t0 * SR));
    t0 += 0.06 + r() * 0.1;
  }
  return normalize(reverb(out, 0.18, 0.6), 0.8);
}

function lightOn() {
  const r = mulberry(166);
  const out = buf(1.3);
  const n = noise(1.3, r);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let hum = 0;
    for (let k = 1; k <= 5; k++) hum += Math.sin(TAU * 100 * k * t) / (k * 1.5);
    const ramp = Math.min(1, Math.max(0, (t - 0.05) / 0.6));
    const crackle = r() < 0.004 ? n[i] * 3 : 0;
    out[i] =
      Math.sin(TAU * 70 * t) * Math.exp(-t * 30) * 1.4 +
      n[i] * Math.exp(-t * 90) * 0.9 +
      hum * 0.25 * ramp +
      crackle * (1 - ramp * 0.5);
  }
  return normalize(fadeEdges(out, 0.001, 0.3), 0.75);
}

function flicker() {
  const r = mulberry(177);
  const out = buf(0.7);
  const n = hp(noise(0.7, r), 2000);
  let t = 0;
  while (t < 0.6) {
    const len = 0.015 + r() * 0.04;
    const s = Math.floor(t * SR), e = Math.floor((t + len) * SR);
    for (let i = s; i < e && i < out.length; i++) {
      const tt = i / SR;
      out[i] += n[i] * 0.8 + Math.sin(TAU * 120 * tt) * 0.5;
    }
    t += len + 0.03 + r() * 0.1;
  }
  return normalize(out, 0.6);
}

function paper() {
  const r = mulberry(188);
  const d = 1.1;
  const n = bp(noise(d, r), 2600, 0.7);
  const out = buf(d);
  let g = 1;
  for (let i = 0; i < out.length; i++) {
    if ((i & 127) === 0) g = 0.4 + r() * 0.6;
    out[i] = n[i] * g * Math.pow(Math.sin((Math.PI * i) / out.length), 0.8);
  }
  return normalize(out, 0.5);
}

function whoosh() {
  const r = mulberry(199);
  const d = 1.6;
  const n = noise(d, r);
  const out = bp(n, 300, 1.2, (i) => {
    const k = i / (d * SR);
    return 250 + 1400 * Math.sin(Math.PI * k);
  });
  for (let i = 0; i < out.length; i++) out[i] *= Math.pow(Math.sin((Math.PI * i) / out.length), 2);
  return normalize(out, 0.6);
}

function breath() {
  const r = mulberry(211);
  const d = 2.4;
  const n = noise(d, r);
  const body = bp(n, 900, 1.3);
  const air = hp(n, 3000);
  const out = buf(d);
  const shapes = [
    [0.05, 0.9],
    [1.1, 2.2],
  ];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    for (const [s, e] of shapes) {
      if (t >= s && t < e) {
        const k = (t - s) / (e - s);
        const env = Math.pow(Math.sin(Math.PI * k), 1.5);
        out[i] = (body[i] + air[i] * 0.25) * env;
      }
    }
  }
  return normalize(reverb(out, 0.15, 0.4), 0.6);
}

/* ------------------------------------------------------------------ */

function toWav(data: Float32Array): Blob {
  const n = data.length;
  const buffer = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buffer);
  const ws = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  ws(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  ws(8, "WAVE");
  ws(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, SR, true);
  v.setUint32(28, SR * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ws(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export interface SoundDef {
  id: SoundId;
  loop: boolean;
  volume: number;
  build: () => Float32Array;
}

export const SOUND_DEFS: SoundDef[] = [
  { id: "ambience", loop: true, volume: 0.55, build: ambience },
  { id: "wind", loop: true, volume: 0.45, build: wind },
  { id: "buzz", loop: true, volume: 0.22, build: buzz },
  { id: "drone", loop: true, volume: 0.55, build: drone },
  { id: "creak", loop: false, volume: 0.8, build: creak },
  { id: "footstep", loop: false, volume: 0.6, build: footstep },
  { id: "heartbeat", loop: false, volume: 0.85, build: heartbeat },
  { id: "beep", loop: false, volume: 0.22, build: beep },
  { id: "flatline", loop: false, volume: 0.22, build: flatline },
  { id: "alarm", loop: false, volume: 0.25, build: alarm },
  { id: "whisper", loop: false, volume: 0.5, build: whisper },
  { id: "scratch", loop: false, volume: 0.5, build: scratch },
  { id: "knock", loop: false, volume: 0.75, build: knock },
  { id: "bang", loop: false, volume: 0.8, build: bang },
  { id: "impact", loop: false, volume: 0.75, build: impact },
  { id: "jumpscare", loop: false, volume: 0.62, build: jumpscare },
  { id: "riser", loop: false, volume: 0.45, build: riser },
  { id: "rattle", loop: false, volume: 0.7, build: rattle },
  { id: "lightOn", loop: false, volume: 0.6, build: lightOn },
  { id: "flicker", loop: false, volume: 0.45, build: flicker },
  { id: "paper", loop: false, volume: 0.6, build: paper },
  { id: "whoosh", loop: false, volume: 0.4, build: whoosh },
  { id: "breath", loop: false, volume: 0.55, build: breath },
];

export function renderSound(def: SoundDef): string {
  return URL.createObjectURL(toWav(def.build()));
}
