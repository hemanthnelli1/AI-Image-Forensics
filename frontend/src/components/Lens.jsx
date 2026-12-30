import { useState, useRef, useEffect } from "react";
import toast from "react-hot-toast";
import { asset } from "../api";

const notes = {
  Original:
    "Inspect the original. Coordinates follow its displayed orientation.",
  ELA: "JPEG recompression at quality 90 highlights compression differences. Natural texture can also stand out. Non-JPEG originals have no JPEG baseline.",
  Noise:
    "Absolute difference from Gaussian blur, amplified tenfold. Edges and detail also contribute.",
  Texture:
    "Uniform local binary patterns describe neighboring texture. Contrast depends on the scene.",
  Edges:
    "Neighbor differences emphasize outlines, including natural boundaries.",
  Frequency:
    "Log spectrum centered on low frequencies. Its coordinates are frequencies, so image overlays are disabled.",
};

export function download(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
export default function Lens({ item, local }) {
  const [layer, set] = useState("Original"),
    [zoom, Z] = useState(1),
    [opacity, O] = useState(1),
    [split, S] = useState(0);
  const [box, B] = useState(null),
    [pixel, P] = useState(""),
    [region, R] = useState(false),
    [failed, F] = useState(false);
  const [pan, A] = useState([0, 0]),
    [meta, M] = useState(false);
  const surface = useRef(),
    drag = useRef(),
    frame = useRef(),
    base = useRef(),
    probe = useRef();
  const [w, h] = item.dna.display_size;
  const frequency = layer === "Frequency";
  const source = local || asset(item.original_image);
  const url = layer === "Original" ? source : asset(item.layers[layer]);
  function fit() {
    Z(1);
    A([0, 0]);
    B(null);
    S(0);
    O(1);
    P("");
  }
  function coords(e) {
    const r = surface.current.getBoundingClientRect();
    return [
      Math.min(
        w - 1,
        Math.max(0, Math.floor((w * (e.clientX - r.left)) / r.width)),
      ),
      Math.min(
        h - 1,
        Math.max(0, Math.floor((h * (e.clientY - r.top)) / r.height)),
      ),
    ];
  }
  function move(e) {
    const [x, y] = coords(e),
      d = drag.current;
    if (d) {
      if (region && !frequency)
        B([
          Math.min(x, d.x),
          Math.min(y, d.y),
          Math.abs(x - d.x) + 1,
          Math.abs(y - d.y) + 1,
        ]);
      else A([d.ax + e.clientX - d.cx, d.ay + e.clientY - d.cy]);
    }
    if (frequency) return;
    try {
      const ctx = probe.current.getContext("2d", { willReadFrequently: true });
      ctx.clearRect(0, 0, 1, 1);
      ctx.drawImage(base.current, x, y, 1, 1, 0, 0, 1, 1);
      P(
        x +
          ", " +
          y +
          " · original RGBA " +
          [...ctx.getImageData(0, 0, 1, 1).data].join(" "),
      );
    } catch {
      P(x + ", " + y);
    }
  }
  async function save() {
    try {
      const res = await fetch(url);
      if (!res.ok) throw Error();
      const blob = URL.createObjectURL(await res.blob());
      download(
        blob,
        layer === "Original" ? item.filename : item.id + "-" + layer + ".png",
      );
      setTimeout(() => URL.revokeObjectURL(blob), 30000);
    } catch {
      toast.error("Evidence expired or unavailable.");
    }
  }
  return (
    <section className="plate lens" id="evidence" ref={frame}>
      <div className="bar">
        <h2>Evidence Lens</h2>
        <span className="code">
          {w} × {h} PX
        </span>
      </div>
      <div className="tools">
        {Object.keys(notes).map((name) => (
          <button
            key={name}
            aria-pressed={name === layer}
            disabled={name !== "Original" && !item.layers[name]}
            onClick={() => {
              set(name);
              F(false);
              fit();
            }}
          >
            {name}
          </button>
        ))}
        <button aria-pressed={meta} onClick={() => M(!meta)}>
          Metadata
        </button>
      </div>
      {meta && <pre>{JSON.stringify(item.dna, null, 2)}</pre>}
      <div className="inspect">
        <div className="viewport">
          <div
            className="scene"
            ref={surface}
            style={{
              aspectRatio: w + "/" + h,
              width: "min(100%, " + (52 * w) / h + "vh)",
              transform:
                "translate(" +
                pan[0] +
                "px," +
                pan[1] +
                "px) scale(" +
                zoom +
                ")",
              cursor: region ? "crosshair" : "grab",
            }}
            onPointerDown={(e) => {
              const [x, y] = coords(e);
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                x,
                y,
                cx: e.clientX,
                cy: e.clientY,
                ax: pan[0],
                ay: pan[1],
              };
              move(e);
            }}
            onLostPointerCapture={() => (drag.current = null)}
            onPointerMove={move}
          >
            <img
              ref={base}
              crossOrigin="anonymous"
              src={source}
              alt="Original"
              style={{ visibility: frequency ? "hidden" : "visible" }}
              onError={() => F(true)}
            />
            {layer !== "Original" && (
              <img
                key={layer}
                src={url}
                alt={layer}
                onError={() => F(true)}
                style={{
                  opacity: frequency ? 1 : opacity,
                  clipPath: "inset(0 0 0 " + split + "%)",
                }}
              />
            )}
            {box && (
              <i
                style={{
                  left: (100 * box[0]) / w + "%",
                  top: (100 * box[1]) / h + "%",
                  width: (100 * box[2]) / w + "%",
                  height: (100 * box[3]) / h + "%",
                }}
              />
            )}
          </div>
          {failed && <strong role="alert">Layer unavailable or expired</strong>}
        </div>
        <aside>
          <span className="code">ACTIVE LAYER</span>
          <h3>{layer}</h3>
          <p>{notes[layer]}</p>
          <div className="tools">
            <button onClick={() => Z(Math.max(1, zoom / 1.5))}>−</button>
            <button onClick={fit}>Fit · {Math.round(zoom * 100)}%</button>
            <button onClick={() => Z(Math.min(12, zoom * 1.5))}>+</button>
          </div>
          {layer !== "Original" && !frequency && (
            <>
              <label>
                Compare original
                <input
                  type="range"
                  value={split}
                  onChange={(e) => S(+e.target.value)}
                />
              </label>
              <label>
                Opacity
                <input
                  type="range"
                  value={opacity * 100}
                  onChange={(e) => O(e.target.value / 100)}
                />
              </label>
            </>
          )}
          <div className="tools">
            {!frequency && (
              <button aria-pressed={region} onClick={() => R(!region)}>
                {region ? "Pan instead" : "Select region"}
              </button>
            )}
            {document.fullscreenEnabled && (
              <button
                onClick={() =>
                  document.fullscreenElement
                    ? document.exitFullscreen()
                    : frame.current.requestFullscreen()
                }
              >
                Fullscreen
              </button>
            )}
            <button onClick={save}>Save layer</button>
          </div>
          <canvas ref={probe} hidden width="1" height="1" />
          <p className="code">{pixel}</p>
          {box && <p>ROI · {box.join(" / ")} (x, y, w, h)</p>}
          <p className="fine">
            Drag to pan or mark a region. Derived layers use{" "}
            {item.dna.sample.join(" × ")} samples. Attribution and validated
            anomaly maps unavailable.
          </p>
        </aside>
      </div>
    </section>
  );
}
