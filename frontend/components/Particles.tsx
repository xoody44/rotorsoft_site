"use client";
import { useEffect, useRef } from "react";

type P = {
  x: number; y: number; r: number;
  a: number; orbit: number; speed: number; drift: number;
  color: string; alpha: number;
};

export function Particles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0;
    let parts: P[] = [];

    const resize = () => {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
      const count = Math.min(400, Math.floor((w * h) / 5000));
      parts = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.5,
        a: Math.random() * Math.PI * 2,
        orbit: 10 + Math.random() * 30,
        speed: 0.005 + Math.random() * 0.006,
        drift: 0.15 + Math.random() * 0.35,
        color: Math.random() < 0.55 ? "11,11,96" : "20,184,189",
        alpha: 0.15 + Math.random() * 0.30,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(p.a) * p.orbit * 0.25, p.y + Math.sin(p.a) * p.orbit * 0.25,
                p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
        ctx.fill();
      }
    };

    const tick = () => {
      for (const p of parts) {
        p.a += p.speed;                       // вращение по орбите — «ротор»
        p.y -= p.drift * 0.4;                 // медленный полёт вверх
        p.x += p.drift * 0.15 * Math.cos(p.a);
        if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  return <canvas ref={ref} className="h-full w-full" aria-hidden="true" />;
}