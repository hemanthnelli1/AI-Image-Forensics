// All measurements here use decoded pixels. No classifier inputs or predictions.
export function dHash(values) {
  let bits = 0n;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const i = y * 9 + x;
      bits = (bits << 1n) | BigInt(values[i] > values[i + 1]);
    }
  return bits.toString(16).padStart(16, "0");
}

export function luminance(rgba) {
  return Float32Array.from(
    { length: rgba.length / 4 },
    (_, i) =>
      0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2],
  );
}

export function inspect(rgba, w, h) {
  const gray = luminance(rgba),
    palette = new Map(),
    histogram = new Uint32Array(64);
  const edges = new Uint8ClampedArray(w * h),
    noise = new Uint8ClampedArray(w * h);
  let flat = 0,
    lines = 0,
    previous = false,
    axis = 0,
    strong = 0,
    white = 0,
    black = 0,
    vivid = 0,
    count = 0,
    transparent = false,
    total = 0,
    detail = 0;
  for (let y = 0; y < h; y++) {
    let flips = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        g = gray[i],
        j = i * 4;
      if (rgba[j + 3] < 255) transparent = true;
      if (!rgba[j + 3]) continue;
      const r = rgba[j],
        green = rgba[j + 1],
        b = rgba[j + 2];
      const bin = (r >> 4) * 256 + (green >> 4) * 16 + (b >> 4);
      palette.set(bin, (palette.get(bin) || 0) + 1);
      histogram[Math.min(63, g >> 2)]++;
      total++;
      if (g > 235) white++;
      if (g < 45) black++;
      if (Math.max(r, green, b) - Math.min(r, green, b) > 80) vivid++;
      if (!x || !y || x >= w - 1 || y >= h - 1) continue;
      const a = gray[i - w - 1],
        c = gray[i - w + 1],
        d = gray[i + w - 1],
        f = gray[i + w + 1];
      const left = gray[i - 1],
        right = gray[i + 1],
        up = gray[i - w],
        down = gray[i + w];
      const gx = c - a + 2 * (right - left) + f - d,
        gy = d - a + 2 * (down - up) + f - c;
      const magnitude = Math.hypot(gx, gy);
      const delta = Math.abs(g - (left + right + up + down) / 4);
      edges[i] = magnitude * 0.65;
      noise[i] = delta * 12;
      count++;
      detail += delta;
      if (Math.abs(g - left) < 1.5 && Math.abs(g - up) < 1.5) flat++;
      if (Math.abs(g - left) > 48) flips++;
      if (magnitude > 140) {
        strong++;
        if (Math.min(Math.abs(gx), Math.abs(gy)) < magnitude * 0.08) axis++;
      }
    }
    const active = flips > Math.max(8, w * 0.035);
    if (active && !previous) lines++;
    previous = active;
  }
  const colors = [...palette]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(
      ([bin]) =>
        "#" + bin.toString(16).padStart(3, "0").split("").join("8") + "8",
    );
  const stats = {
    colors,
    transparent,
    histogram,
    lines,
    total,
    flat: flat / (count || 1),
    axis: axis / (strong || 1),
    white: white / (total || 1),
    black: black / (total || 1),
    vivid: vivid / (total || 1),
    bins: palette.size,
    detail: count ? detail / count : null,
  };
  return { stats, edges, noise };
}
