// The edge audit cannot see a folded offset crossing another part of the
// wall. Inspect the triangle coordinates at the precision written to STL.
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function separated(a, b, axis) {
  const p = dot(a[0], axis), q = dot(a[1], axis), r = dot(a[2], axis);
  const s = dot(b[0], axis), t = dot(b[1], axis), u = dot(b[2], axis);
  return Math.max(p, q, r) < Math.min(s, t, u) || Math.max(s, t, u) < Math.min(p, q, r);
}

// Separating axes for two triangles. Face normals and edge cross products
// suffice in 3D. In-plane edge normals also cover coplanar triangles.
function intersects(a, b) {
  if (separated(a.points, b.points, a.normal) || separated(a.points, b.points, b.normal)) return false;
  for (const edge of a.edges) {
    if (separated(a.points, b.points, cross(a.normal, edge))) return false;
    for (const other of b.edges) {
      if (separated(a.points, b.points, cross(edge, other))) return false;
    }
  }
  for (const edge of b.edges) {
    if (separated(a.points, b.points, cross(b.normal, edge))) return false;
  }
  return true;
}

// Sweep along Z, keeping only faces whose bounding boxes can overlap.
// Adjacent triangles intentionally meet. This tests non-adjacent contact,
// not the minimum distance everywhere between continuous surfaces.
export function auditSolid(mesh) {
  const vertices = [];
  const { positions, indices } = mesh;
  if (!positions.length || !indices.length || positions.length % 3 || indices.length % 3) {
    return 'Incomplete solid.';
  }
  for (let i = 0; i < positions.length; i += 3) {
    const point = [Math.fround(positions[i]), Math.fround(positions[i + 1]), Math.fround(positions[i + 2])];
    if (!point.every(Number.isFinite)) return 'Non-finite solid coordinates.';
    vertices.push(point);
  }
  const faces = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = vertices[indices[t]], b = vertices[indices[t + 1]], c = vertices[indices[t + 2]];
    if (!a || !b || !c) return 'Invalid triangle index.';
    const edges = [subtract(b, a), subtract(c, b), subtract(a, c)];
    const normal = cross(edges[0], edges[1]);
    if (!(dot(normal, normal) > 0)) return 'Zero-area triangle at STL precision.';
    faces.push({
      points: [a, b, c], normal, edges, index: t / 3,
      x0: Math.min(a[0], b[0], c[0]), x1: Math.max(a[0], b[0], c[0]),
      y0: Math.min(a[1], b[1], c[1]), y1: Math.max(a[1], b[1], c[1]),
      z0: Math.min(a[2], b[2], c[2]), z1: Math.max(a[2], b[2], c[2]),
    });
  }
  faces.sort((a, b) => a.z0 - b.z0);
  const active = [];
  for (const face of faces) {
    let keep = 0;
    for (const other of active) {
      if (other.z1 < face.z0) continue;
      active[keep++] = other;
      if (other.x1 < face.x0 || other.x0 > face.x1 || other.y1 < face.y0 || other.y0 > face.y1) continue;
      if (face.points.some((v) => other.points.includes(v))) continue;
      if (intersects(face, other)) {
        return `Non-adjacent triangles ${face.index} and ${other.index} intersect at STL precision.`;
      }
    }
    active.length = keep;
    active.push(face);
  }
  return null;
}
