import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ZoomIn,
  ZoomOut,
  Hand,
  Scan,
  RotateCcw,
  Search,
  ChevronsLeftRight,
} from "lucide-react";
import { BorderBeam } from "./Motion";

const base = (
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL ||
  "/api"
).replace(/\/api\/?$/, "");
const url = (path) => path && (/^https?:/.test(path) ? path : base + path);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const tools = [
  ["Lens", Search],
  ["Pan", Hand],
  ["Region", Scan],
];
const centre = { x: 0, y: 0 };
const layerName = { ELA: "JPEG changes", Frequency: "Patterns" };

export default function PixelLab({
  result,
  src,
  pixels: p,
  evidence: e,
  layer,
  select,
}) {
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState(centre),
    [mode, setMode] = useState("Lens");
  const [split, setSplit] = useState(48),
    [alpha, setAlpha] = useState(100);
  const [point, setPoint] = useState(null),
    [region, setRegion] = useState(null);
  const [box, setBox] = useState({ width: 1, height: 1 }),
    [broken, setBroken] = useState([]);
  const drag = useRef(),
    frame = useRef(null);
  const previews = result.previews || [];
  const layers = {
    Original: [
      src,
      "Inspect the uploaded image. Move the lens or select a region to read its size.",
    ],
    Edges: [
      p.edges,
      "Bright lines show strong changes in brightness. Sharp outlines alone are normal.",
    ],
    Noise: [
      p.noise,
      "Small differences between neighbouring pixels are amplified 12×. Texture and resizing also appear here.",
    ],
    ELA: [
      e.ela && (previews[1] || url(result.ela_image)),
      "Error Level Analysis (ELA) highlights what changes when the image is saved again as a JPEG. Bright areas alone do not prove an edit.",
      Number(e.exif.Orientation || 1) !== 1 || !previews[1],
    ],
    Frequency: [
      previews[2] || url(result.fft_image),
      "The spectrum at right shows repeated patterns. Its centre represents broad changes, its edges represent fine detail.",
      true,
    ],
    Texture: [
      previews[3] || url(result.texture_image),
      "The texture plot compares each pixel with its neighbours. Different materials naturally show different patterns.",
      true,
    ],
    "Grad-CAM": [
      url(result.gradcam_image),
      "Model attention highlights features associated with a class. It cannot establish where an edit occurred.",
      true,
    ],
  };
  const [image, caption, plot] = layers[layer];
  const usable = image && !broken.includes(image);
  const compare = !plot && layer !== "Original" && usable;
  const W = p.width || result.metadata?.width,
    H = p.height || result.metadata?.height;
  const scale = W && H ? Math.min(box.width / W, box.height / H) : 1;
  const w = (W || box.width) * scale * zoom,
    h = (H || box.height) * scale * zoom;
  function bounds(pos, z = zoom) {
    const a = Math.max(0, ((w * z) / zoom - box.width) / 2),
      b = Math.max(0, ((h * z) / zoom - box.height) / 2);
    return { x: clamp(pos.x, -a, a), y: clamp(pos.y, -b, b) };
  }
  const offset = bounds(pan),
    left = (box.width - w) / 2 + offset.x,
    top = (box.height - h) / 2 + offset.y;
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setBox(entry.contentRect));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    setPoint(null);
    setRegion(null);
    drag.current = null;
  }, [layer]);
  function reset() {
    setZoom(1);
    setPan(centre);
    setMode("Lens");
    setPoint(null);
    setRegion(null);
    setSplit(48);
    setAlpha(100);
  }
  function magnify(z) {
    setPan(bounds({ x: (offset.x * z) / zoom, y: (offset.y * z) / zoom }, z));
    setZoom(z);
    setPoint(null);
    if (z > 1) setMode("Pan");
    else setMode("Lens");
  }
  function locate(ev) {
    const rect = frame.current.getBoundingClientRect();
    const x = ev.clientX - rect.left - left,
      y = ev.clientY - rect.top - top;
    return {
      x: clamp(x / w, 0, 1),
      y: clamp(y / h, 0, 1),
      inside: x >= 0 && x <= w && y >= 0 && y <= h,
    };
  }
  function move(ev) {
    if (plot || !usable) return;
    const pos = locate(ev),
      start = drag.current;
    if (start && mode === "Pan") {
      setPan(
        bounds({
          x: start.offset.x + ev.clientX - start.x,
          y: start.offset.y + ev.clientY - start.y,
        }),
      );
      setPoint(null);
      return;
    }
    setPoint(pos.inside ? pos : null);
    if (start && mode === "Region") {
      const a = start.pos;
      setRegion({
        x: Math.min(a.x, pos.x),
        y: Math.min(a.y, pos.y),
        w: Math.abs(a.x - pos.x),
        h: Math.abs(a.y - pos.y),
      });
    }
  }
  function down(ev) {
    if (plot || !usable || !ev.isPrimary) return;
    const pos = locate(ev);
    if (!pos.inside) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    drag.current = { pos, x: ev.clientX, y: ev.clientY, offset };
    move(ev);
  }
  function key(ev) {
    const delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[ev.key];
    if (!delta || plot) return;
    ev.preventDefault();
    if (mode === "Pan")
      setPan(
        bounds({ x: offset.x - 32 * delta[0], y: offset.y - 32 * delta[1] }),
      );
    else
      setPoint({
        x: clamp((point?.x ?? 0.5) + delta[0] * 0.02, 0, 1),
        y: clamp((point?.y ?? 0.5) + delta[1] * 0.02, 0, 1),
      });
  }
  const failed = () =>
    setBroken((prev) => (prev.includes(image) ? prev : [...prev, image]));
  const stack = (
    <>
      <img src={src} alt="Uploaded original" draggable={false} />
      {compare && (
        <motion.img
          key={image}
          alt={layer}
          src={image}
          onError={failed}
          draggable={false}
          initial={{ opacity: 0 }}
          animate={{ opacity: alpha / 100 }}
          transition={{ duration: 0.16 }}
          style={{ clipPath: "inset(0 0 0 " + split + "%)" }}
        />
      )}
    </>
  );
  const px = point?.x * w,
    py = point?.y * h;
  return (
    <div className="bp-lab">
      <div className="bp-tabs">
        {Object.entries(layers).map(([name, [path]]) =>
          name === "Grad-CAM" && !path ? null : (
            <button
              key={name}
              aria-pressed={name === layer}
              disabled={!path && name !== "ELA"}
              onClick={() => select(name)}
            >
              {layerName[name] || name}
            </button>
          ),
        )}
      </div>
      {!plot && usable && (
        <p className="bp-how" aria-live="polite">
          {mode === "Region" ? (
            <Scan size={18} />
          ) : mode === "Pan" ? (
            <Hand size={18} />
          ) : compare ? (
            <ChevronsLeftRight size={18} />
          ) : (
            <Search size={18} />
          )}
          {mode === "Region"
            ? "Drag a box on the image to measure its width and height in pixels."
            : mode === "Pan"
              ? "Drag the image to look around. Select Lens for a closer view."
              : compare
                ? "Drag the white divider to compare both sides. Move or tap anywhere else to magnify."
                : "Move or tap on the image to magnify it. Use Zoom in to unlock panning."}
        </p>
      )}
      <div
        className="bp-stage"
        ref={frame}
        tabIndex={plot ? -1 : 0}
        aria-label="Image inspection. Arrow keys move the lens or pan when zoomed."
        onKeyDown={key}
        style={{
          touchAction: plot ? "auto" : mode === "Lens" ? "pan-y" : "none",
          cursor: plot ? "auto" : mode === "Pan" ? "grab" : "crosshair",
        }}
        onPointerDown={down}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerLeave={() => setPoint(null)}
      >
        {!usable ? (
          <p>
            {layer === "ELA" && e.format !== "JPEG"
              ? "Error Level Analysis is enabled only for JPEG uploads."
              : "This layer is unavailable for this image."}
          </p>
        ) : plot ? (
          <motion.img
            className="bp-plot"
            key={image}
            src={image}
            alt={layer + " output"}
            onError={failed}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        ) : (
          <div className="bp-plane" style={{ width: w, height: h, left, top }}>
            {stack}
            {region && (
              <div
                className="bp-region"
                style={{
                  left: region.x * w,
                  top: region.y * h,
                  width: region.w * w,
                  height: region.h * h,
                }}
              />
            )}
            {point && mode === "Lens" && (
              <div
                className="bp-loupe"
                style={{
                  maskImage:
                    "radial-gradient(circle 76px at " +
                    px +
                    "px " +
                    py +
                    "px,black 99%,transparent 100%)",
                }}
              >
                <div
                  style={{
                    transform: "scale(2.5)",
                    transformOrigin: px + "px " + py + "px",
                  }}
                >
                  {stack}
                </div>
                <i style={{ left: px, top: py }} />
              </div>
            )}
            {compare && (
              <div
                className="bp-handle"
                style={{ left: split + "%" }}
                onPointerDown={(ev) => {
                  ev.stopPropagation();
                  setPoint(null);
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                }}
                onPointerMove={(ev) => {
                  ev.stopPropagation();
                  if (ev.currentTarget.hasPointerCapture(ev.pointerId))
                    setSplit(Math.round(locate(ev).x * 100));
                }}
              >
                <ChevronsLeftRight size={30} />
                <input
                  aria-label="Comparison divider"
                  type="range"
                  min={0}
                  max={100}
                  value={split}
                  onChange={(ev) => setSplit(+ev.target.value)}
                  onKeyDown={(ev) => ev.stopPropagation()}
                  style={{ width: 32 }}
                />
              </div>
            )}
          </div>
        )}
        {compare && (
          <div className="bp-labels">
            <span>Original</span>
            <span>{layerName[layer] || layer}</span>
          </div>
        )}
        <BorderBeam />
      </div>
      {!plot && usable && (
        <div className="bp-tools">
          {tools.map(([tool, Icon]) => (
            <button
              key={tool}
              title={tool === "Pan" ? "Zoom in to pan" : tool}
              disabled={tool === "Pan" && zoom === 1}
              aria-pressed={mode === tool}
              onClick={() => setMode(tool)}
            >
              <Icon size={17} />
              {tool === "Region" ? "Measure" : tool}
            </button>
          ))}
          <button
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => magnify(zoom / 2)}
          >
            <ZoomOut size={18} />
          </button>
          <code>{zoom}×</code>
          <button
            aria-label="Zoom in"
            disabled={zoom >= 8}
            onClick={() => magnify(zoom * 2)}
          >
            <ZoomIn size={18} />
          </button>
          {compare && (
            <label>
              Layer opacity{" "}
              <input
                type="range"
                min={0}
                max={100}
                value={alpha}
                onChange={(ev) => setAlpha(+ev.target.value)}
              />
              {alpha}%
            </label>
          )}
          <button onClick={reset}>
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
      )}
      <div className="bp-footnote">
        <p>{usable && caption}</p>
        {!plot && usable && (
          <code>
            {point && W
              ? "X " +
                Math.min(W - 1, Math.floor(point.x * W)) +
                "　Y " +
                Math.min(H - 1, Math.floor(point.y * H))
              : e.dimensions}
            {region &&
              W &&
              "　Selection " +
                Math.round(region.w * W) +
                " × " +
                Math.round(region.h * H) +
                " px"}
          </code>
        )}
      </div>
    </div>
  );
}
