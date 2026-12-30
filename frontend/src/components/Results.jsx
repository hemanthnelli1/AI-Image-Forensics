import { useState } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import Lens from "./Lens";
import Compare from "./Compare";
import TextCheck from "./TextCheck";
import { ReportLinks } from "./Report";
import { asset } from "../api";

const descriptions = {
  Validation: "Check file type, byte size and dimensions",
  Decode: "Read still pixels and orientation",
  Context: "Inspect flat areas, edges, colors and tags",
  Fingerprint: "Hash bytes and compare adjacent luminance samples",
  Inference: "Run EfficientNetB0 only for eligible photographic inputs",
  Original: "Prepare an oriented sample",
  Noise: "Subtract Gaussian smoothing",
  Edges: "Extract neighboring intensity differences",
  ELA: "Recompress with JPEG quality 90",
  Frequency: "Compute centered log spectrum",
  Texture: "Uniform LBP and co-occurrence matrix",
  Interpretation: "Summarize signals with uncertainty",
  Report: "Write a PDF with measurements and plates",
};
export function Flow({ stages }) {
  return (
    <div className="flow">
      {Object.entries(descriptions).map(([name, text]) => {
        const s = stages.find((v) => v.name === name);
        return (
          <details key={name} className={s?.state}>
            <summary>
              {name}
              <small>
                {s?.state || "waiting"}{" "}
                {s?.ms != null && s.state !== "skipped" ? s.ms + " ms" : ""}
              </small>
            </summary>
            <p>{text}</p>
          </details>
        );
      })}
    </div>
  );
}
function DNA({ dna }) {
  const bits = dna.sha256
    .split("")
    .flatMap((c) => [8, 4, 2, 1].map((mask) => parseInt(c, 16) & mask));
  return (
    <details className="plate" id="dna">
      <summary>Image DNA</summary>
      <div className="identity">
        <svg viewBox="0 0 16 16" aria-label="SHA-256 pattern">
          {bits.map((bit, i) =>
            bit ? (
              <rect
                x={i % 16}
                y={i >> 4}
                width=".86"
                height=".86"
                fill={i % 3 ? "#ff4355" : "#b89aff"}
                key={i}
              />
            ) : null,
          )}
        </svg>
        <div>
          {["sha256", "dhash"].map((k) => (
            <div key={k}>
              <b>{k === "sha256" ? "SHA-256" : "Perceptual dHash"}</b>
              <p className="code">{dna[k]}</p>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(dna[k]).then(
                    () => toast.success("Copied"),
                    () => toast.error("Copy unavailable"),
                  )
                }
              >
                Copy
              </button>
            </div>
          ))}
        </div>
      </div>
      <p>
        {dna.credentials}. The pattern encodes file hash bits. It carries no
        authenticity rating.
      </p>
      <pre>{JSON.stringify(dna, null, 2)}</pre>
    </details>
  );
}
export default function Results({ result: r, local }) {
  const [expert, E] = useState(false);
  const f = r.findings;
  return (
    <motion.div
      className="lab"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <section id="overview" className="plate">
        <div className="bar">
          <span className="code">
            {r.status} · {(r.duration_ms / 1000).toFixed(2)} s
          </span>
          <div className="tools">
            {["Simple", "Expert"].map((m, i) => (
              <button
                key={m}
                aria-pressed={expert === !!i}
                onClick={() => E(!!i)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="brief">
          <img
            alt="Case thumbnail"
            src={asset(r.layers.Original || r.original_image)}
          />
          <div>
            <span className="code">{r.context.labels.join(" · ")}</span>
            <h2>{f.main}</h2>
            <p>
              {r.model.raw_score != null
                ? "Model preference only. Authenticity remains unverified."
                : "This photo model cannot resolve the image under these conditions."}
            </p>
          </div>
        </div>
        <div className="signals">
          {Object.entries({
            "AI indicators": f.ai,
            Manipulation: f.manipulation,
            "Evidence quality": r.quality,
            Provenance: f.source,
          }).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              {v}
            </div>
          ))}
        </div>
        {r.warnings.map((s) => (
          <p role="alert" key={s}>
            {s}
          </p>
        ))}
        <ReportLinks item={r} />
      </section>
      <nav className="jump">
        {["Overview", "Evidence", "DNA", "Technical"].map((s) => (
          <a
            key={s}
            href={"#" + s.toLowerCase()}
            onClick={() => {
              const el = document.getElementById(s.toLowerCase());
              if (el) el.open = true;
            }}
          >
            {s === "DNA" ? "Image DNA" : s}
          </a>
        ))}
      </nav>
      <Lens item={r} local={local} />
      <section className="plate">
        <h2>Evidence intelligence</h2>
        {[
          "supporting",
          "conflicting",
          "neutral",
          "unavailable",
          "limitations",
        ].map((k) => (
          <div className="finding" key={k}>
            <span className="code">{k}</span>
            <div>
              {f[k].length ? (
                f[k].map((v) => <p key={v}>{v}</p>)
              ) : (
                <p>No observation recorded.</p>
              )}
            </div>
          </div>
        ))}
      </section>
      <DNA dna={r.dna} />
      <Compare item={r} local={local} />
      <TextCheck src={local || asset(r.original_image)} />
      <details
        className="plate"
        id="technical"
        key={String(expert)}
        open={expert}
      >
        <summary>Technical details</summary>
        <Flow stages={r.stages} />
        <p>
          EfficientNetB0 · 224 × 224 RGB · raw sigmoid, uncalibrated. JPEG Q90 ·
          ELA ×15 after normalization · Gaussian radius 1 · uniform LBP 16,2 ·
          horizontal GLCM distance 1 · centered log FFT.
        </p>
        <pre>
          {JSON.stringify(
            {
              id: r.id,
              date: r.date,
              model: r.model,
              context: r.context,
              measurements: r.measurements,
              layers: r.layers,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </motion.div>
  );
}
