// Run with node --test. Read the original previews without writing any output.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { analyseShell, canExportShade, overhangAudit } from '../lib/checks.js';
import { checkManifold } from '../lib/mesh.js';
import { decodePreviewCache } from '../lib/preview-cache.js';
import { buildShade } from '../lib/shade.js';
import { growShell, minSheetGap } from '../lib/shell.js';
import { auditSolid } from '../lib/solid.js';

test('hinge projection restores a flat rest angle from either side and respects pins', () => {
  const restPositions = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, -1, 0];
  for (const z of [-0.25, 0.25]) {
    const positions = restPositions.slice();
    positions[8] = z;
    const seed = {
      positions, restPositions, faces: [0, 1, 2, 1, 0, 3],
      growth: [0, 0, 0, 0], pinned: [1, 1, 0, 1],
    };
    const grown = growShell(seed, {
      jitter: 0, damping: 0, stretch: 0, bend: 0.4, repulsion: 0,
      stages: 1, iterations: 1, passes: 1, splitAbove: 10,
    });
    assert.ok(Math.abs(grown.positions[8]) < Math.abs(z));
    for (const i of [0, 1, 3]) {
      assert.deepEqual([...grown.positions.slice(3 * i, 3 * i + 3)], positions.slice(3 * i, 3 * i + 3));
    }
    assert.throws(() => growShell(seed, { maxVertices: 3 }), /vertex budget/);
    assert.throws(() => growShell(seed, { collideEvery: 0 }), /interval/);
  }
});

test('the closest pair can be safe while a thicker, more distant pair fails', () => {
  const positions = [0, 0, 0, 1, 0, 0, 20, 0, 0, 21.25, 0, 0];
  const result = minSheetGap(positions, [], 4, { halfAt: [.3, .3, .6, .6] });
  assert.equal(result.gap, 1);
  assert.deepEqual(result.pair, [0, 1]);
  assert.deepEqual(result.critical.pair, [2, 3]);
  assert.ok(result.critical.margin < 0);
  assert.deepEqual(minSheetGap(positions, [], 4, { guard: 0.5 }), { pair: null, gap: Infinity });
  const square = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
  assert.equal(minSheetGap(square, [0, 1, 2, 2, 3, 0], 4).gap, Infinity);
});

test('downward area excludes the bed and upward faces and measures the peak height', () => {
  const mesh = {
    positions: [0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 0, 4, 0, 1, 4, 2, 0, 4],
    indices: [0, 1, 2, 3, 4, 5, 5, 4, 3],
  };
  assert.deepEqual(overhangAudit(mesh), { steepAreaMm2: 1, maxDeg: 90, maxZ: 4 });
  assert.equal(overhangAudit(mesh, { limitDeg: 90 }).steepAreaMm2, 0);
  assert.equal(checkManifold(mesh).watertight, false);
});

test('solid audit catches crossing, coplanar overlap and degeneracy after rounding', () => {
  const check = (other) => auditSolid({
    positions: [0, 0, 0, 2, 0, 0, 0, 2, 0, ...other], indices: [0, 1, 2, 3, 4, 5],
  });
  assert.match(check([.5, .5, -1, .5, .5, 1, 3, .5, 1]), /intersect/);
  assert.match(check([.5, .5, 0, 1, .5, 0, .5, 1, 0]), /intersect/);
  assert.equal(check([1.5, 1.5, 0, 2, 1.5, 0, 1.5, 2, 0]), null);
  assert.match(check([1, 1, 4, 1 + 1e-10, 1, 4, 1, 2, 4]), /Zero-area/);
  assert.match(check([1, 1, 4, NaN, 1, 4, 1, 2, 4]), /Non-finite/);
});

test('wall, envelope, orientation and both strain gates reject invalid builds', () => {
  const built = buildShade({
    height: 80, silhouette: [[0, 34], [1, 34]],
    surface: { rings: 8, segments: 32, stages: 1, jitter: 0, growPerStage: 0 },
  });
  const analysis = analyseShell(built);
  assert.ok(canExportShade({ ...built, analysis }), analysis.issues.join('\n'));
  assert.ok(!canExportShade({ ...built, analysis: { ...analysis, printable: false } }));
  assert.ok(!canExportShade({ ...built, analysis: { ...analysis, solidIssue: undefined } }));
  assert.ok(!canExportShade({ analysis, manifold: { watertight: false } }));
  for (const field of ['strain', 'finalStrain']) {
    const shell = { ...built.shell, [field]: 0.031 };
    assert.ok(analyseShell({ ...built, shell }).issues.some((s) => /strain/.test(s)));
  }
  const failed = analyseShell(built, { bed: [60, 60, 70], minLineWidth: 0.41 });
  for (const reason of ['too thin', 'bed', 'Z range']) assert.ok(failed.issues.some((s) => s.includes(reason)));
  built.mesh.indices.reverse();
  assert.ok(analyseShell(built).issues.some((s) => s.includes('signed volume')));
});

test('original preview solids have two known intersections despite closed edges', () => {
  const read = (file) => readFileSync(new URL('../out/preview-cache/' + file, import.meta.url));
  const failed = [];
  for (const { key, file } of JSON.parse(read('manifest.json'))) {
    const bytes = read(file);
    const { mesh } = decodePreviewCache(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    assert.ok(checkManifold(mesh).watertight);
    const issue = auditSolid(mesh);
    if (issue) {
      assert.match(issue, /intersect/);
      failed.push(key);
    }
  }
  assert.deepEqual(failed, ['camellia', 'lily']);
});
