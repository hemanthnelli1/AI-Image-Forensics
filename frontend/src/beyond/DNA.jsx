import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { BorderBeam } from "./Motion";

function Fingerprint({ hash }) {
  const canvas = useRef(null),
    visible = useInView(canvas, { once: true }),
    reduce = useReducedMotion();
  useEffect(() => {
    if (!hash || !visible) return;
    const digits = Array.from(hash, (c) => parseInt(c, 16));
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 400, 400);
    ctx.clearRect(-200, -200, 400, 400);
    const gradient = ctx.createLinearGradient(-100, -70, 90, 100);
    ["#973af0", "#ff253c", "#ffc1aa", "#ff2646", "#871539"].forEach((c, i) =>
      gradient.addColorStop(i / 4, c),
    );
    ctx.strokeStyle = gradient;
    const tau = Math.PI * 2;
    function draw(fraction) {
      ctx.clearRect(-200, -200, 400, 400);
      ctx.lineCap = "butt";
      for (let i = 0; i < 256 * fraction; i++) {
        const a = (i * tau) / 256,
          v = digits[i >> 2];
        const lit = (v >> (3 - (i % 4))) & 1;
        const end = lit ? 161 + v * 0.8 : 155;
        ctx.globalAlpha = lit ? 0.94 : 0.48;
        ctx.lineWidth = lit ? 2.3 : 1;
        ctx.beginPath();
        ctx.moveTo(151 * Math.cos(a), 151 * Math.sin(a));
        ctx.lineTo(end * Math.cos(a), end * Math.sin(a));
        ctx.stroke();
      }
      ctx.save();
      ctx.rotate((digits[0] - 7) * 0.029);
      ctx.lineCap = "round";
      for (let i = 0; i < 23 * fraction; i++) {
        const r = 5 + i * 4.25,
          start = digits[i + 1] * 0.39;
        ctx.beginPath();
        for (let j = 0; j <= 135; j++) {
          const a = start + (j / 135) * (tau - 0.1 - 0.049 * digits[i + 25]);
          const f =
            r * (1 + 0.047 * Math.sin(3 * a + digits[51] * 0.2 + i * 0.063));
          const y = f * 1.24 * Math.sin(a);
          const x =
            f * 0.92 * Math.cos(a) +
            Math.sin(y * 0.035 + digits[52] * 0.16) * 13;
          ctx[j ? "lineTo" : "moveTo"](x, y + Math.sin(x * 0.029) * 9);
        }
        ctx.globalAlpha = 0.74 + (0.26 * digits[i + 31]) / 15;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    }
    let frame;
    const start = performance.now();
    function reveal(now) {
      const fraction = reduce ? 1 : Math.min(1, (now - start) / 1000);
      draw(fraction);
      if (fraction < 1) frame = requestAnimationFrame(reveal);
    }
    reveal(start);
    return () => cancelAnimationFrame(frame);
  }, [hash, visible, reduce]);
  return (
    <div className="bp-print">
      <canvas
        ref={canvas}
        width={800}
        height={800}
        role="img"
        aria-label="Ridges shaped by the file hash. Outer ticks encode all 256 bits."
      />
      {hash && (
        <>
          <div className="bp-dial" />
          <div className="bp-sweep" />
        </>
      )}
    </div>
  );
}

export default function DNA({ file, evidence: e, pixels: p, result }) {
  const [status, set] = useState("");
  const { stats } = p;
  const credentials = p.marker
    ? "Possible C2PA marker · signature unverified"
    : "No verified credentials available";
  const mismatch =
    p.hash && result.metadata?.sha256 && p.hash !== result.metadata.sha256;
  async function copy() {
    try {
      await navigator.clipboard.writeText(e.hash);
      set("Copied");
    } catch {
      set("Select the hash to copy manually");
    }
  }
  return (
    <div className="bp-split bp-identity">
      <Fingerprint hash={e.hash} />
      <div>
        <small>File identity　/　SHA-256</small>
        <div className="bp-hash">
          <BorderBeam />
          <code>{e.hash || (p.done ? "Unavailable" : "Reading file…")}</code>
          {e.hash && (
            <button
              aria-label="Copy SHA-256"
              title="Copy SHA-256"
              onClick={copy}
            >
              {status === "Copied" ? <Check /> : <Copy />}
            </button>
          )}
        </div>
        <small aria-live="polite">{status}</small>
        {mismatch && (
          <p>
            The server and local hashes differ. This display uses the local
            file.
          </p>
        )}
        <h3>
          {e.format}　{e.dimensions}
        </h3>
        <p>
          {file.size.toLocaleString()} bytes　·　
          {result.metadata?.mode || "Browser colour"}　·　{e.tags}
        </p>
        {stats?.colors.length > 0 && (
          <div className="bp-colors" aria-label="Frequent colour bins">
            {stats.colors.map((c) => (
              <span key={c} style={{ background: c }} title={c} />
            ))}
          </div>
        )}
        <p>
          This fingerprint identifies the uploaded file. It does not
          independently prove that the image is authentic.
        </p>
        <details>
          <summary>File details and credentials</summary>
          <p>Visual similarity hash (dHash)　{p.perceptual || "Unavailable"}</p>
          <p>
            {e.compression} · {credentials}
          </p>
          <p>
            Transparency　
            {stats
              ? stats.transparent
                ? "Detected"
                : "None detected in sample"
              : "Unavailable"}
          </p>
          {["Make", "Model", "Software", "DateTime", "Orientation"]
            .filter((k) => e.exif[k])
            .map((k) => (
              <p key={k}>
                {k}　{e.exif[k]}
              </p>
            ))}
          <p>
            The outer ticks encode the file hash. Similar-looking images can
            share a visual hash. Colours and transparency use a browser sample.
          </p>
        </details>
      </div>
    </div>
  );
}
