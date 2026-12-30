import { useEffect, useRef } from "react";
import { useInView, useReducedMotion } from "framer-motion";

// Project two gridded, undulating sheets towards a common vanishing point.
// Luminance bins control the glowing particles on the front sheet.
export default function Field({ histogram, progress }) {
  const ref = useRef(null),
    visible = useInView(ref),
    reduce = useReducedMotion();
  useEffect(() => {
    if (!visible) return;
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w,
      h,
      frame,
      last = -100,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0;
    const owner = canvas.parentNode;
    const peak = histogram ? Math.max(...histogram, 1) : 1;
    const track = (e) => {
      const rect = canvas.getBoundingClientRect();
      tx = (e.clientX - rect.left) / rect.width - 0.5;
      ty = (e.clientY - rect.top) / rect.height - 0.5;
      owner.style.setProperty("--mx", 100 * (tx + 0.5) + "%");
      owner.style.setProperty("--my", 100 * (ty + 0.5) + "%");
    };
    const reset = () => {
      tx = ty = 0;
      owner.style.removeProperty("--mx");
      owner.style.removeProperty("--my");
    };
    function draw(now) {
      if (!reduce) frame = requestAnimationFrame(draw);
      if (now - last < (w < 660 ? 49 : 33)) return;
      last = now;
      x += (tx - x) * 0.075;
      y += (ty - y) * 0.075;
      const t = reduce ? 0 : now * 0.00032 + progress.get() * 1.6;
      const cx = w * (0.5 + x * 0.08),
        cy = h * (0.5 + y * 0.1);
      ctx.clearRect(0, 0, w, h);
      const gradient = ctx.createLinearGradient(0, 0, w, h * 0.12);
      ["#7c35d4", "#ef236c", "#ff3347", "#ff2944", "#9433ee"].forEach((c, i) =>
        gradient.addColorStop(i / 4, c),
      );
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 0.87;
      ctx.fillStyle = "#ff5266";
      const columns = w < 660 ? 52 : 104,
        depth = w < 660 ? 21 : 34;
      for (const sign of [-1, 1]) {
        const previous = [];
        for (let j = 0; j <= depth; j++) {
          const z = (j + (t % 1)) / depth;
          const s = 0.42 + 1.2 * z * z;
          ctx.globalAlpha =
            (0.25 + 0.57 * Math.sin(z * Math.PI)) *
            Math.min(1, z * 15, (1.05 - z) * 14);
          ctx.beginPath();
          for (let i = 0; i <= columns; i++) {
            const u = i / columns - 0.5;
            const px = cx + w * s * u * 2;
            const wave =
              Math.sin(10 * u + z * 4.8 + t + sign) * 0.072 +
              Math.sin(17 * u - z * 5 + t * 0.65) * 0.026;
            const py =
              cy + sign * h * (0.145 + 0.45 * z * z + wave * (0.4 + z));
            if (j) {
              ctx.moveTo(...previous[i]);
              ctx.lineTo(px, py);
            }
            if (i) {
              ctx.lineTo(...previous[i - 1]);
              ctx.moveTo(px, py);
            }
            previous[i] = [px, py];
            if (sign > 0 && histogram && i % 2 === 0) {
              const value = Math.sqrt(
                histogram[Math.min(63, Math.floor((i / columns) * 64))] / peak,
              );
              const radius = 0.55 + 2 * value;
              ctx.fillRect(px, py - value * 12, radius, radius);
            }
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        let a = (i / 90 - 0.5) * w;
        const shift = Math.sin(i * 7.3 + t) * h * 0.085;
        ctx.moveTo(cx + a, cy - 0.33 * h + shift);
        ctx.lineTo(cx + a, cy + 0.33 * h + shift);
        if (i % 4 === 0) {
          ctx.moveTo(0, cy + shift * 3);
          ctx.lineTo(w, cy + shift * 3);
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function resize() {
      const dpr = Math.min(1.6, devicePixelRatio);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      last = -100;
      if (reduce) draw(0);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!reduce) {
      owner.addEventListener("pointermove", track);
      owner.addEventListener("pointerleave", reset);
      frame = requestAnimationFrame(draw);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      owner.removeEventListener("pointermove", track);
      owner.removeEventListener("pointerleave", reset);
    };
  }, [visible, reduce, histogram, progress]);
  return <canvas ref={ref} aria-hidden />;
}
