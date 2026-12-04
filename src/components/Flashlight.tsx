import { useEffect, useRef } from "react";
import { checkFlashlightTargets, flashlight } from "../hooks/useFlashlight";
import { prefersReducedMotion } from "../hooks/useHorrorUtils";

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  a: number;
  p: number;
}

export default function Flashlight() {
  const lightRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const root = document.documentElement;

    const move = (x: number, y: number) => {
      flashlight.tx = x;
      flashlight.ty = y;
      flashlight.lastMove = performance.now();
    };
    const onPointer = (e: PointerEvent) => move(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) move(t.clientX, t.clientY);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });

    // Dust particles
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let W = 0, H = 0;
    const dust: Dust[] = [];
    const resize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
      const count = Math.min(260, Math.floor((W * H) / 6500));
      dust.length = 0;
      for (let i = 0; i < count; i++) {
        dust.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.15,
          vy: (Math.random() - 0.5) * 0.12 - 0.03,
          s: Math.random() * 1.6 + 0.4,
          a: Math.random() * 0.55 + 0.15,
          p: Math.random() * Math.PI * 2,
        });
      }
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const loop = (now: number) => {
      const f = flashlight;
      // smooth follow with subtle hand sway
      const ease = reduced ? 0.35 : 0.16;
      f.x += (f.tx - f.x) * ease;
      f.y += (f.ty - f.y) * ease;
      const swayX = reduced ? 0 : Math.sin(now * 0.0007) * 4 + Math.sin(now * 0.0019) * 2;
      const swayY = reduced ? 0 : Math.cos(now * 0.0009) * 3;
      const bx = f.x + swayX, by = f.y + swayY;

      f.radius += (f.targetRadius - f.radius) * 0.06;
      f.darkness += (f.targetDarkness - f.darkness) * 0.05;

      // power: blackout, flicker, tiny battery jitter
      let power = 1;
      if (f.blackout) power = 0;
      else if (now < f.flickerUntil) power = Math.random() < 0.45 ? 0.05 : 0.6 + Math.random() * 0.4;
      else if (!reduced) power = 0.975 + Math.random() * 0.025;
      f.power += (power - f.power) * (now < f.flickerUntil || f.blackout ? 0.9 : 0.3);

      const r = Math.max(0, f.radius * f.power);
      f.beam = r;
      const d = f.blackout ? 1 : f.darkness;

      // Darkness layers inside every scene read these variables, so light
      // sources (monitors, lamps) can sit above the darkness.
      root.style.setProperty("--fl-x", `${bx.toFixed(1)}px`);
      root.style.setProperty("--fl-y", `${by.toFixed(1)}px`);
      root.style.setProperty("--fl-r", `${Math.max(0.5, r).toFixed(1)}px`);
      root.style.setProperty("--fl-d", d.toFixed(3));
      if (lightRef.current) {
        lightRef.current.style.background =
          r < 4
            ? "transparent"
            : `radial-gradient(circle ${(r * 0.75).toFixed(1)}px at ${bx.toFixed(1)}px ${by.toFixed(1)}px,
              rgba(255,238,210,${(0.22 * f.power).toFixed(3)}) 0%, rgba(255,235,205,${(0.08 * f.power).toFixed(3)}) 45%, rgba(0,0,0,0) 100%)`;
      }

      // parallax vars for the 2.5D camera
      if (!reduced) {
        root.style.setProperty("--px", ((bx / window.innerWidth) * 2 - 1).toFixed(3));
        root.style.setProperty("--py", ((by / window.innerHeight) * 2 - 1).toFixed(3));
      }

      // dust inside the beam only
      ctx.clearRect(0, 0, W, H);
      if (r > 10) {
        const reach = r * 0.85;
        for (const p of dust) {
          p.p += 0.01;
          p.x += p.vx + Math.sin(p.p) * 0.08;
          p.y += p.vy + Math.cos(p.p * 0.7) * 0.05;
          if (p.x < 0) p.x += W; else if (p.x > W) p.x -= W;
          if (p.y < 0) p.y += H; else if (p.y > H) p.y -= H;
          const dx = p.x - bx, dy = p.y - by;
          if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > reach) continue;
          const k = 1 - dist / reach;
          const alpha = p.a * k * k * f.power * (0.6 + 0.4 * Math.sin(p.p * 3));
          ctx.fillStyle = `rgba(235,228,212,${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      checkFlashlightTargets(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="flashlight" aria-hidden="true">
      <div ref={lightRef} className="flashlight-tint" />
      <canvas ref={canvasRef} className="flashlight-dust" />
    </div>
  );
}
