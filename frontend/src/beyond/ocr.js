import { createWorker } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import core from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";

export async function read(file, signal) {
  const worker = await new Promise((resolve, reject) => {
    createWorker("eng", 1, {
      langPath: new URL("/beyond-ocr", location.href).href,
      workerPath,
      corePath: new URL(core, location.href).href,
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: reject,
    }).then(resolve, reject);
  });
  const stop = () => worker.terminate();
  signal.addEventListener("abort", stop);
  try {
    signal.throwIfAborted();
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const { data: result } = await worker.recognize(
      canvas,
      {},
      { blocks: true, text: true },
    );
    const lines = (result.blocks || [])
      .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
      .filter((l) => l.confidence > 55 && l.text.trim().length > 2);
    const words = lines
      .map((l) => l.text)
      .join(" ")
      .toLowerCase();
    const ui =
      new Set(
        words.match(
          /\b(inbox|settings|notifications|search|contacts|chats|reply|sign in|logout|dashboard|file|edit|view|help|send)\b/g,
        ),
      ).size >= 3;
    const caption =
      lines.length <= 5 &&
      lines.some(
        ({ bbox: b }) =>
          b.y1 - b.y0 > canvas.height * 0.045 &&
          (b.y1 < canvas.height * 0.25 || b.y0 > canvas.height * 0.75),
      );
    return { lines: lines.length, ui, caption, text: result.text.trim() };
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
