// The fourth coordinate measures distance along the original, ungrown sheet.
// Draw lines of constant material coordinate with a depth test so folds occlude
// one another. Only the alpha channel is needed, CSS supplies the ink colour.
export const initial = { turn: -0.36, tilt: 0.53 };
export function render(vertices, faces, size, { turn, tilt }, buffers = {}) {
  const count = 74;
  const centre = size * 0.5;
  const scale = centre * 0.97 / 32767;
  const xy = buffers.xy ??= new Float32Array(vertices.length);
  const c = Math.cos(turn), s = Math.sin(turn);
  const u = Math.cos(tilt), v = Math.sin(tilt);
  const roll = 13 * Math.PI / 180;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  for (let i = 0; i < vertices.length; i += 4) {
    const x = vertices[i], y = vertices[i+1], z = vertices[i+2];
    const side = x * s + y * c;
    const across = x * c - y * s, up = side * u + z * v;
    xy[i] = centre + scale * (across * cos - up * sin);
    xy[i+1] = centre - scale * (up * cos + across * sin);
    xy[i+2] = z * u - side * v;
    xy[i+3] = vertices[i+3] * count / 32767;
  }

  const depth = buffers.depth ??= new Float32Array(size * size);
  const alpha = buffers.alpha ??= new Uint8ClampedArray(size * size);
  depth.fill(-Infinity);
  alpha.fill(0);
  const halfWidth = size / 820;
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i] * 4, b = faces[i+1] * 4, d = faces[i+2] * 4;
    const x = xy[a], y = xy[a+1];
    const bx = xy[b] - x, by = xy[b+1] - y, dx = xy[d] - x, dy = xy[d+1] - y;
    const det = bx * dy - by * dx;
    if (Math.abs(det) < 1e-6) continue;
    const start = Math.ceil(x + Math.min(0,bx,dx));
    const end = Math.floor(x + Math.max(0,bx,dx));
    const bottom = Math.floor(y + Math.max(0,by,dy));
    const bt = xy[b+3] - xy[a+3], dt = xy[d+3] - xy[a+3];
    // Screen-space spacing of the contour lines, in pixels.
    const spacing = Math.abs(det) / Math.max(1e-8, Math.hypot(dy * bt - by * dt, bx * dt - dx * bt));
    for (let row = Math.ceil(y + Math.min(0,by,dy)); row <= bottom; row++) {
      for (let col = start; col <= end; col++) {
        const f = ((col-x)*dy - (row-y)*dx) / det;
        const g = ((row-y)*bx - (col-x)*by) / det;
        if (f < 0 || g < 0 || f + g > 1) continue;
        const z = xy[a+2]*(1-f-g) + xy[b+2]*f + xy[d+2]*g;
        const pixel = row * size + col;
        if (depth[pixel] > z) continue;
        depth[pixel] = z;
        const t = xy[a+3] + f*bt + g*dt;
        const dist = Math.abs(t - Math.round(t)) * spacing;
        alpha[pixel] = spacing <= halfWidth * 2 ? 255 : 255 * (halfWidth + 0.5 - dist);
      }
    }
  }
  return alpha;
}
