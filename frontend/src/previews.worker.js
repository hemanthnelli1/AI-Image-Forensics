import FFT from "fft.js";

function canvas(w, h) {
  const c = new OffscreenCanvas(w, h);
  return c.getContext("2d", { willReadFrequently: true });
}

// Reproduce the classifier's half-pixel bilinear sampling, not a thumbnail filter.
function tensor(bitmap) {
  const { width: w, height: h } = bitmap;
  const out = new Float32Array(224 * 224 * 3);
  const row = canvas(w, 2);
  const coord = (i, n) =>
    Math.max(
      0,
      Math.min(n - 1, Math.fround((i + 0.5) * Math.fround(n / 224)) - 0.5),
    );
  let k = 0;
  for (let y = 0; y < 224; y++) {
    const sy = coord(y, h),
      top = Math.floor(sy),
      dy = sy - top;
    row.clearRect(0, 0, w, 2);
    row.drawImage(bitmap, 0, top, w, 2, 0, 0, w, 2);
    const p = row.getImageData(0, 0, w, 2).data;
    for (let x = 0; x < 224; x++) {
      const sx = coord(x, w),
        left = Math.floor(sx),
        dx = sx - left;
      for (let c = 0; c < 3; c++) {
        const a = left * 4 + c,
          b = Math.min(left + 1, w - 1) * 4 + c;
        const u = p[a] + (p[b] - p[a]) * dx;
        const v = p[a + 4 * w] + (p[b + 4 * w] - p[a + 4 * w]) * dx;
        out[k++] = u + (v - u) * dy;
      }
    }
  }
  return out;
}

const n = 512;
function spectrum(gray) {
  const fft = new FFT(n);
  const input = fft.createComplexArray(),
    output = fft.createComplexArray();
  const rows = new Float64Array(n * n * 2),
    result = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) input[2 * x] = gray[y * n + x];
    fft.transform(output, input);
    rows.set(output, y * n * 2);
  }
  let max = 0;
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      const i = (y * n + x) * 2;
      input[2 * y] = rows[i];
      input[2 * y + 1] = rows[i + 1];
    }
    fft.transform(output, input);
    for (let y = 0; y < n; y++) {
      const m = Math.log1p(Math.hypot(output[2 * y], output[2 * y + 1]));
      max = Math.max(max, m);
      result[((y + n / 2) % n) * n + ((x + n / 2) % n)] = m;
    }
  }
  return result.map((v) => (255 * v) / (max || 1));
}

function texture(gray) {
  // Uniform local binary patterns, 16 circular samples at radius 2.
  const samples = Array.from({ length: 16 }, (_, i) => {
    const x = 2 * Math.cos((i * Math.PI) / 8),
      y = 2 * Math.sin((i * Math.PI) / 8);
    return [
      Math.floor(x) + n * Math.floor(y),
      x - Math.floor(x),
      y - Math.floor(y),
    ];
  });
  const result = new Uint8ClampedArray(n * n);
  for (let y = 2; y < n - 2; y++)
    for (let x = 2; x < n - 2; x++) {
      const i = y * n + x;
      let prev,
        first,
        ones = 0,
        changes = 0;
      for (const [offset, dx, dy] of samples) {
        const j = i + offset;
        const value =
          (gray[j] * (1 - dx) + gray[j + 1] * dx) * (1 - dy) +
          (gray[j + n] * (1 - dx) + gray[j + n + 1] * dx) * dy;
        const bit = value >= gray[i] - 1e-6;
        if (prev === undefined) first = bit;
        else if (bit !== prev) changes++;
        ones += Number(bit);
        prev = bit;
      }
      result[i] = 15 * (changes + Number(first !== prev) > 2 ? 17 : ones);
    }
  return result;
}

function panel(gray, values, label, heat) {
  const ctx = canvas(1080, 580);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1080, 580);
  ctx.fillStyle = "black";
  ctx.font = "22px sans-serif";
  ctx.textAlign = "center";
  const palette = ctx.createLinearGradient(0, 0, 256, 0);
  ["#000004", "#420a68", "#932667", "#dd513a", "#fca50a", "#fcffa4"].forEach(
    (color, i) => palette.addColorStop(i / 5, color),
  );
  const strip = canvas(256, 1);
  strip.fillStyle = palette;
  strip.fillRect(0, 0, 256, 1);
  const colors = strip.getImageData(0, 0, 256, 1).data;
  [gray, values].forEach((arr, index) => {
    const pixels = ctx.createImageData(n, n);
    for (let i = 0; i < arr.length; i++) {
      const value = Math.round(arr[i]);
      for (let c = 0; c < 3; c++)
        pixels.data[4 * i + c] = index && heat ? colors[4 * value + c] : value;
      pixels.data[4 * i + 3] = 255;
    }
    ctx.fillText(index ? label : "Original", 270 + 540 * index, 32);
    ctx.putImageData(pixels, 14 + 540 * index, 50);
  });
  return ctx.canvas.convertToBlob();
}

async function maps(bitmap) {
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale)),
    h = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas(w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  const jpeg = await ctx.canvas.convertToBlob({
    type: "image/jpeg",
    quality: 0.9,
  });
  const compressed = await createImageBitmap(jpeg);
  ctx.drawImage(compressed, 0, 0);
  compressed.close();
  const p = ctx.getImageData(0, 0, w, h).data;
  let max = 1;
  for (let i = 0; i < p.length; i++) {
    if (i % 4 === 3) {
      image.data[i] = 255;
      continue;
    }
    const d = Math.abs(image.data[i] - p[i]);
    image.data[i] = d;
    max = Math.max(max, d);
  }
  for (let i = 0; i < p.length; i++)
    if (i % 4 !== 3) image.data[i] *= (255 * 15) / max;
  ctx.putImageData(image, 0, 0);
  const small = canvas(n, n);
  small.drawImage(bitmap, 0, 0, n, n);
  const rgb = small.getImageData(0, 0, n, n).data;
  const gray = new Uint8ClampedArray(n * n);
  for (let i = 0; i < gray.length; i++)
    gray[i] =
      rgb[4 * i] * 0.299 + rgb[4 * i + 1] * 0.587 + rgb[4 * i + 2] * 0.114;
  return Promise.all([
    ctx.canvas.convertToBlob(),
    panel(gray, spectrum(gray), "FFT Magnitude Spectrum", true),
    panel(gray, texture(gray), "LBP Texture", false),
  ]);
}

self.onmessage = async ({ data: file }) => {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, {
      imageOrientation: "none",
      colorSpaceConversion: "none",
    });
    if (
      file.type === "image/jpeg" &&
      Math.min(bitmap.width, bitmap.height) >= 224
    ) {
      const probe = canvas(160, 160);
      probe.drawImage(bitmap, 0, 0, 160, 160);
      const data = probe.getImageData(0, 0, 160, 160).data;
      let flat = 0;
      for (let i = 4; i < data.length; i += 4)
        if (Math.abs(data[i] - data[i - 4]) < 3) flat++;
      if (flat < 0.35 * 160 * 160) {
        const input = tensor(bitmap);
        self.postMessage({ input, photo: true }, [input.buffer]);
      }
    }
    self.postMessage({ images: await maps(bitmap) });
  } catch {
    self.postMessage({ failed: true });
  } finally {
    bitmap?.close();
  }
};
