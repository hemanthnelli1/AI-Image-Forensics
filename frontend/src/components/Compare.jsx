import { useState } from "react";
import { validate } from "../pages/Dashboard";
import { asset } from "../api";
import toast from "react-hot-toast";

function raster(im, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0, w, h);
  return { c, g, p: g.getImageData(0, 0, w, h) };
}
function hash(im) {
  const { p } = raster(im, 9, 8),
    bits = [];
  for (let i = 0; i < 72; i++)
    if (i % 9) bits.push(gray(p.data, 4 * i) > gray(p.data, 4 * i - 4));
  return bits;
}
const gray = (p, i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
function compare(a, b) {
  const scale = Math.min(1, 768 / Math.max(a.width, a.height));
  const w = Math.max(1, Math.round(a.width * scale)),
    h = Math.max(1, Math.round(a.height * scale));
  const first = raster(a, w, h),
    second = raster(b, w, h);
  const x = first.p.data,
    y = second.p.data,
    d = first.g.createImageData(w, h);
  let total = 0,
    ssim = 0,
    blocks = 0;
  for (let j = 0; j < h; j += 8)
    for (let i = 0; i < w; i += 8) {
      let u = 0,
        v = 0,
        uu = 0,
        vv = 0,
        uv = 0,
        n = 0;
      for (let r = j; r < Math.min(j + 8, h); r++)
        for (let c = i; c < Math.min(i + 8, w); c++) {
          const k = 4 * (r * w + c),
            l = gray(x, k),
            m = gray(y, k);
          u += l;
          v += m;
          uu += l * l;
          vv += m * m;
          uv += l * m;
          n++;
          for (let channel = 0; channel < 3; channel++) {
            const delta = Math.abs(x[k + channel] - y[k + channel]);
            total += delta;
            d.data[k + channel] = delta * 4;
          }
          d.data[k + 3] = 255;
        }
      u /= n;
      v /= n;
      ssim +=
        ((2 * u * v + 6.5025) * (2 * (uv / n - u * v) + 58.5225)) /
        ((u * u + v * v + 6.5025) *
          (uu / n - u * u + vv / n - v * v + 58.5225));
      blocks++;
    }
  const before = first.c.toDataURL();
  first.g.putImageData(d, 0, 0);
  const other = hash(b);
  return {
    before,
    after: second.c.toDataURL(),
    diff: first.c.toDataURL(),
    ssim: (ssim / blocks).toFixed(4),
    mae: (total / (3 * w * h)).toFixed(2),
    distance: hash(a).filter((bit, i) => bit !== other[i]).length,
    shape: b.width + " × " + b.height,
    grid: w + " × " + h,
    note:
      a.width * b.height !== a.height * b.width
        ? "Aspect ratios differ. Cropping or distortion may dominate the differences."
        : a.width !== b.width
          ? "Dimensions differ. Resizing can change pixels."
          : "Equal dimensions do not guarantee registration.",
  };
}
export default function Compare({ item, local }) {
  const [data, D] = useState(null),
    [mode, M] = useState("Wipe"),
    [zoom, Z] = useState(1),
    [split, S] = useState(50);
  async function run(file) {
    if (!file) return;
    D(null);
    let a, b;
    try {
      await validate(file);
      const blob = await (
        await fetch(local || asset(item.original_image))
      ).blob();
      a = await createImageBitmap(blob);
      b = await createImageBitmap(file);
      D({
        ...compare(a, b),
        jpeg: file.type === "image/jpeg" || item.dna.format === "JPEG",
      });
    } catch (e) {
      toast.error(e.message || "Comparison unavailable");
    } finally {
      a?.close();
      b?.close();
    }
  }
  return (
    <details className="plate">
      <summary>Image Compare Lab</summary>
      <p>Choose a second version. Comparison stays in this browser.</p>
      <input
        aria-label="Second image"
        type="file"
        accept="image/*"
        onChange={(e) => run(e.target.files[0])}
      />
      {data && (
        <>
          <div className="tools">
            {["Wipe", "Side by side", "Difference"].map((m) => (
              <button aria-pressed={mode === m} key={m} onClick={() => M(m)}>
                {m}
              </button>
            ))}
          </div>
          <div className={"pair " + (mode === "Side by side" ? "twins" : "")}>
            <div>
              <img
                src={mode === "Difference" ? data.diff : data.before}
                style={{ transform: "scale(" + zoom + ")" }}
              />
              {mode === "Wipe" && (
                <div style={{ clipPath: "inset(0 0 0 " + split + "%)" }}>
                  <img
                    src={data.after}
                    style={{ transform: "scale(" + zoom + ")" }}
                  />
                </div>
              )}
            </div>
            {mode === "Side by side" && (
              <div>
                <img
                  src={data.after}
                  style={{ transform: "scale(" + zoom + ")" }}
                />
              </div>
            )}
          </div>
          {mode === "Wipe" && (
            <label>
              Before / after
              <input
                type="range"
                value={split}
                onChange={(e) => S(+e.target.value)}
              />
            </label>
          )}
          <label>
            Linked zoom
            <input
              type="range"
              min="1"
              max="5"
              step=".1"
              value={zoom}
              onChange={(e) => Z(+e.target.value)}
            />
          </label>
          <p className="code">
            Block SSIM {data.ssim} · Mean RGB difference {data.mae} / 255 ·
            dHash distance {data.distance} / 64
          </p>
          <p>
            Second image {data.shape}. Both fit to {data.grid} without feature
            registration. {data.note}{" "}
            {data.jpeg && "JPEG recompression can introduce differences."} RGB
            differences shown at 4×. These cannot establish intent.
          </p>
        </>
      )}
    </details>
  );
}
