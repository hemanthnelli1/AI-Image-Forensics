import { test } from "node:test";
import assert from "node:assert/strict";
import { dHash, inspect } from "./pixels.js";
import { describe, answerFor, contextFor } from "./evidence.js";

const plane = (w, h, fn) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) data.set([...fn(x, y), 255], 4 * (y * w + x));
  return { width: w, height: h, ...inspect(data, w, h) };
};
test("horizontal difference hash uses 64 adjacent pairs", () => {
  assert.equal(
    dHash(Array.from({ length: 72 }, (_, i) => 72 - i)),
    "ffffffffffffffff",
  );
  assert.equal(dHash(new Uint8Array(72)), "0000000000000000");
});
test("constant image, transparent image and single vertical step", () => {
  const blank = plane(100, 100, () => [40, 40, 40]);
  assert.equal(blank.stats.detail, 0);
  assert.equal(contextFor(blank).key, "unknown");
  assert.equal(inspect(new Uint8Array(64), 4, 4).stats.transparent, true);
  const step = plane(30, 30, (x) => (x < 10 ? [255, 255, 255] : [0, 0, 0]));
  assert.ok(step.edges[100] > 0 && step.noise[100] > 0);
  assert.equal(step.edges[105], 0);
});
test("raster page, interface, illustration, and ambiguous scene", () => {
  const rows = (x, y) =>
    y % 20 < 7 && x % 8 < 4 && x > 20 && x < 170 ? [0, 0, 0] : [255, 255, 255];
  assert.equal(contextFor(plane(192, 288, rows)).key, "document");
  assert.equal(contextFor(plane(256, 144, rows)).key, "screen");
  const art = plane(250, 250, (x, y) => [
    40 + Math.floor(Math.hypot(x - 120, y - 120) / 12) * 14,
    75,
    221,
  ]);
  assert.equal(contextFor(art).key, "drawing");
  assert.equal(contextFor({}).key, "unknown");
});
test("supplementary evidence does not modify verdict or make authorship claims", () => {
  const result = Object.freeze({
    prediction: "Real Image",
    confidence: 0.7567,
    analysis: { "Texture Score": "87%" },
  });
  const e = describe(result, { type: "image/png" }, {});
  assert.equal(e.prediction, "Real Image");
  assert.equal(e.confidence, "75.67%");
  assert.equal(e.ela, false);
  assert.equal(e.nodes.length, 7);
  assert.equal(e.nodes[2][1], "Not measured");
  assert.match(answerFor("What does confidence mean?", e), /75.67%/);
  assert.match(answerFor("Could this be edited?", e), /remain possible/);
  assert.match(answerFor("Who made this?", e), /No verified/);
  assert.match(answerFor("unrelated query", e), /can’t establish/);
});
