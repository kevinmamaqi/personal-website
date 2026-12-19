// Run from website/ with bun scripts/grow-bloom.js (requires ImageMagick).
// This is an illustration, separate from the printable shade specifications.
import { growShell, seedTrumpet } from "../public/labs/flower-lampshades/gen-v2/lib/shell.js";
import { initial, render } from "../public/bloom/contours.js";

const surface = {
  rings: 24, segments: 96, seed: 3, stages: 22,
  growthOnset: 0.55, growPerStage: 0.087, bend: 0.4,
  lift: 0.36, petals: 6, petalContrast: 0.53,
  curl: 0.032, petalTwist: 1.2, noise: 0.17,
};
const seed = seedTrumpet({
  ...surface, height: 66,
  silhouette: [[0, 21], [1/3, 33], [2/3, 45], [1, 56]],
});
const { positions, growth, faces, vertexCount: n } = growShell(seed, surface);
if (n > 65535) throw new Error("Too many vertices for 16-bit indices");

// Fair the captured surface and material lines together. Boundary vertices
// smooth along their own ring so that the lip and throat stay intact.
const neighbors = Array.from({ length: n }, () => new Set());
for (let i = 0; i < faces.length; i += 3) {
  for (let k = 0; k < 3; k++) {
    const a = faces[i+k], b = faces[i+(k+1)%3];
    if (growth[a] === 0 || growth[a] === 1) {
      if (growth[b] === growth[a]) {
        neighbors[a].add(b);
        neighbors[b].add(a);
      }
    } else neighbors[a].add(b);
  }
}
for (let step = 0; step < 14; step++) {
  const prev = positions.slice(), last = growth.slice();
  neighbors.forEach((list, i) => {
    const weight = 0.52 / list.size;
    for (const j of list) {
      for (let k = 0; k < 3; k++) positions[3*i+k] += weight * (prev[3*j+k] - prev[3*i+k]);
      growth[i] += weight * (last[j] - last[i]);
    }
  });
}

// Unit bounding sphere keeps the entire form in frame at any rotation.
const centre = [0, 1, 2].map(axis => {
  let min = Infinity, max = -Infinity;
  for (let i = axis; i < n*3; i += 3) {
    min = Math.min(min, positions[i]);
    max = Math.max(max, positions[i]);
  }
  return (min + max) / 2;
});
const point = i => centre.map((c, j) => positions[3*i+j] - c);
let radius = 0;
for (let i = 0; i < n; i++) radius = Math.max(radius, Math.hypot(...point(i)));

// Binary layout: vertex count, signed XYZT tuples, unsigned triangle indices.
const packed = new ArrayBuffer(4 + n * 8 + faces.length * 2);
new Uint32Array(packed, 0, 1)[0] = n;
const vertices = new Int16Array(packed, 4, n * 4);
const indices = new Uint16Array(packed, 4 + n * 8);
indices.set(faces);
for (let i = 0; i < n; i++) {
  vertices.set(point(i).map(x => Math.round(x / radius * 32767)), i * 4);
  // Place more contours near the rim, where growth stretched the sheet.
  vertices[i*4+3] = Math.round((0.32*growth[i] + 0.68*growth[i]**2.9) * 32767);
}

const size = 1024;
const poster = Bun.spawnSync([
  "magick", "-size", `${size}x${size}`, "-depth", "8", "gray:-",
  "-alpha", "copy", "-channel", "RGB", "-evaluate", "set", "0", "+channel", "-strip", "png:-",
], { stdin: render(vertices, indices, size, initial) });
if (!poster.success) throw new Error(poster.stderr.toString());
await Bun.write("public/bloom/shell.bin", packed);
await Bun.write("public/bloom/poster.png", poster.stdout);
console.log(`Bloom: ${n} vertices, ${faces.length / 3} faces.`);
