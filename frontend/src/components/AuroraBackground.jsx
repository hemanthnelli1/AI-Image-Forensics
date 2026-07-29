import { useEffect, useRef } from "react";

// Independent speed + phase per blob so the drift never reads as synchronized.
const BLOBS = [
  { color: "255,43,61", radius: 620, sx: 0.00021, sy: 0.00027, phase: 0.0, ax: 0.28, ay: 0.22, ox: 0.22, oy: 0.3 },
  { color: "130,70,220", radius: 560, sx: 0.00017, sy: 0.00023, phase: 1.4, ax: 0.24, ay: 0.26, ox: 0.7, oy: 0.28 },
  { color: "255,150,40", radius: 480, sx: 0.00026, sy: 0.00015, phase: 2.9, ax: 0.22, ay: 0.2, ox: 0.35, oy: 0.74 },
  { color: "80,160,255", radius: 580, sx: 0.00014, sy: 0.00022, phase: 4.1, ax: 0.26, ay: 0.24, ox: 0.8, oy: 0.68 },
  { color: "255,43,61", radius: 420, sx: 0.00019, sy: 0.00018, phase: 5.6, ax: 0.3, ay: 0.28, ox: 0.5, oy: 0.46 },
];

function AuroraBackground() {
  const canvasRef = useRef(null);
  const glowRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let raf;
    let w = 0;
    let h = 0;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    function drawFrame(t) {
      ctx.fillStyle = "#0c0a0d";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      BLOBS.forEach((b) => {
        const cx = (b.ox + Math.sin(t * b.sx + b.phase) * b.ax) * w;
        const cy = (b.oy + Math.cos(t * b.sy + b.phase) * b.ay) * h;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, b.radius);
        grad.addColorStop(0, `rgba(${b.color},0.22)`);
        grad.addColorStop(1, `rgba(${b.color},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, b.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalCompositeOperation = "source-over";
    }

    if (reduceMotion) {
      drawFrame(0);
    } else {
      const loop = (t) => {
        drawFrame(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduceMotion) return;

    const mouse = { x: -9999, y: -9999 };
    const eased = { x: -9999, y: -9999 };
    let raf;

    function handleMove(e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }
    window.addEventListener("mousemove", handleMove);

    function tick() {
      eased.x += (mouse.x - eased.x) * 0.08;
      eased.y += (mouse.y - eased.y) * 0.08;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate(${eased.x - 280}px, ${
          eased.y - 280
        }px)`;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="aurora-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="aurora-canvas" />
      <div className="aurora-dotgrid" />
      <div className="aurora-linefield" />
      <svg className="aurora-grain">
        <filter id="grainFilter">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grainFilter)" />
      </svg>
      <div ref={glowRef} className="aurora-cursor-glow" />
    </div>
  );
}

export default AuroraBackground;
