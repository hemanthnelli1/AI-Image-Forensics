import { useEffect, useRef } from "react";
import { useInView, useReducedMotion } from "framer-motion";

// A full-width, pointer-responsive ribbon with no opaque canvas background.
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
      const cy = h * (0.5 + y * 0.1);
      ctx.clearRect(0, 0, w, h);
      // An open ribbon passes behind the type. Each column samples the
      // brightness histogram from shadows on the left to highlights on the right.
      const gradient = ctx.createLinearGradient(0, 0, w, 0);
      ["#ae69ff", "#db4fa0", "#fc4163", "#ff2d46", "#ff765c"].forEach(
        (color, i) => gradient.addColorStop(i / 4, color),
      );
      ctx.strokeStyle = gradient;
      ctx.fillStyle = gradient;
      ctx.globalCompositeOperation = "lighter";
      const cols = Math.min(244, Math.ceil(w / 6)),
        rows = w < 660 ? 18 : 30;
      const time = t * 0.68;
      for (let row = 0; row < rows; row++) {
        const v = row / (rows - 1);
        const near = Math.sin(v * Math.PI);
        ctx.beginPath();
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            side = Math.abs(2 * u - 1);
          const amp = 0.38 + 0.63 * side;
          const phase = u * 7.1 + time + v * 2.5;
          const depth = Math.sin(phase * 0.88 + time * 0.24);
          const px = w * u;
          const dy =
            Math.sin(phase) * 0.15 +
            Math.sin(u * 12.5 - time * 0.74 - v * 3) * 0.058 +
            (v - 0.5) * (0.25 + 0.21 * Math.cos(u * 8 + time));
          const py =
            cy + h * (dy * amp + (u - 0.5) * 0.11 + 0.05) + x * h * 0.1 * depth;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          const bin = histogram
            ? Math.sqrt(histogram[Math.min(63, Math.floor(u * 64))] / peak)
            : 0;
          const pulse = Math.max(0, Math.sin(phase * 2.3 - time * 3));
          const light = (0.18 + 0.82 * side) * (0.29 + 0.71 * near);
          ctx.globalAlpha = Math.min(
            0.94,
            light * (0.34 + bin * 0.58 + pulse * 0.5),
          );
          const size = 0.7 + 1.35 * bin + near * 0.52;
          ctx.fillRect(px, py, size, size);
          if ((row + 3 * i) % 19 === 0) {
            ctx.globalAlpha *= 0.26;
            ctx.fillRect(px - 1.4, py - 1.4, size + 2.8, size + 2.8);
          }
        }
        ctx.globalAlpha = 0.055 + near * 0.13;
        ctx.lineWidth = 0.68;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    function resize() {
      const dpr = Math.min(1.5, devicePixelRatio);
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
