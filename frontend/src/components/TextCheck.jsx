import { useState } from "react";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import lang from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

export default function TextCheck({ src }) {
  const [output, set] = useState(""),
    [busy, B] = useState(false);
  async function read() {
    B(true);
    let worker;
    try {
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng", 1, {
        workerPath,
        corePath: new URL(corePath, location.href).href,
        langPath: new URL(".", new URL(lang, location.href)).href,
        workerBlobURL: false,
      });
      const { data } = await worker.recognize(
        src,
        {},
        { blocks: true, text: true },
      );
      const lines = (data.blocks || []).flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines),
      );
      const starts = lines.map((l) => l.bbox.x0),
        heights = lines.map((l) => l.bbox.y1 - l.bbox.y0);
      const range = (a) => Math.min(...a) + "–" + Math.max(...a);
      set(
        (lines.length
          ? "Recognized lines " +
            lines.length +
            " · left edges " +
            range(starts) +
            " px · heights " +
            range(heights) +
            " px\n"
          : "") + (data.text.trim() || "No readable English text found."),
      );
    } catch {
      set("OCR unavailable. Check the file and browser support.");
    } finally {
      worker?.terminate();
      B(false);
    }
  }
  return (
    <details className="plate">
      <summary>Text & alignment</summary>
      <p>
        English OCR runs locally. Line positions and sizes vary with formatting.
        Recognition errors are possible. This cannot verify documents.
      </p>
      <button disabled={busy} onClick={read}>
        {busy ? "Reading…" : "Inspect text"}
      </button>
      {output && <pre>{output}</pre>}
    </details>
  );
}
