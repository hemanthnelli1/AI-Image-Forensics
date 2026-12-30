import { dHash, inspect, luminance } from "./pixels";

function sample(source, w, h) {
  const ctx = new OffscreenCanvas(w, h).getContext("2d", {
    willReadFrequently: true,
  });
  ctx.drawImage(source, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

async function layer(values, w, h) {
  const ctx = new OffscreenCanvas(w, h).getContext("2d");
  const image = ctx.createImageData(w, h);
  for (let i = 0; i < values.length; i++) {
    image.data[i * 4] =
      image.data[i * 4 + 1] =
      image.data[i * 4 + 2] =
        values[i];
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return ctx.canvas.convertToBlob();
}

self.onmessage = async ({ data: file }) => {
  let bitmap;
  try {
    const bytes = await file.arrayBuffer();
    const hash = crypto.subtle
      ? Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("")
      : null;
    // A container marker is only a hint. We do not authenticate the manifest.
    const header = new Uint8Array(bytes);
    const format =
      header[0] === 0xff && header[1] === 0xd8
        ? "JPEG"
        : header[0] === 137 && header[1] === 80
          ? "PNG"
          : String.fromCharCode(...header.slice(8, 12)) === "WEBP"
            ? "WEBP"
            : null;
    const marker = new TextDecoder("latin1").decode(bytes).includes("c2pa");
    self.postMessage({ hash, marker, format });
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, 1024 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale));
    const perceptual = dHash(luminance(sample(bitmap, 9, 8)));
    const { stats, edges, noise } = inspect(sample(bitmap, w, h), w, h);
    const [edgeBlob, noiseBlob] = await Promise.all([
      layer(edges, w, h),
      layer(noise, w, h),
    ]);
    self.postMessage({
      width,
      height,
      w,
      h,
      perceptual,
      stats,
      edgeBlob,
      noiseBlob,
      done: true,
    });
  } catch {
    self.postMessage({ done: true, failed: true });
  } finally {
    bitmap?.close();
  }
};
