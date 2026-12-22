/** A jewel case is modelled in units of one case height, with its hinge on the left. */
export const hinge = -0.475;
export const radius = 0.466;
export const discCentre = 0.044;
type Vector = [number, number, number];
type Vertex = [number, number, number, number, number, number, number, number];
const TAU = Math.PI * 2;
const vertex = ([x, y, z]: Vector, [a, b, c]: Vector, u = 0, v = 0): Vertex => [
  x,
  y,
  z,
  a,
  b,
  c,
  u,
  v,
];

// These surfaces have distinct optical properties in jewel.frag.
const edge = 0,
  print = 1,
  prism = 2,
  spine = 3,
  black = 4,
  notes = 5,
  window = 6,
  tray = 7;
export function buildCase() {
  const points: number[] = [],
    indices: number[] = [];
  let onLid = 0;
  const add = (surface: number, p: Vertex) => points.push(...p, surface, onLid);
  function quad(surface: number, a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
    const i = points.length / 10;
    add(surface, a);
    add(surface, b);
    add(surface, c);
    add(surface, d);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // Closed loops connect each pair of bevel cross sections without face seams.
  function lathe(
    count: number,
    profile: number[][],
    sample: (a: number, p: number[]) => Vertex,
    surface: number,
    closed = false,
  ) {
    const start = points.length / 10,
      n = profile.length;
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < n; j++) {
        add(surface, sample(i, profile[j]!));
        if (j === 0 && !closed) continue;
        const k = start + i * n,
          next = start + ((i + 1) % count) * n,
          prev = (j + n - 1) % n;
        indices.push(
          k + prev,
          k + j,
          next + j,
          k + prev,
          next + j,
          next + prev,
        );
      }
    }
  }
  function hoop(
    x: number,
    y: number,
    r: number,
    z: number,
    section: number[][],
    type = edge,
    count = 88,
  ) {
    lathe(
      count,
      section,
      (i, v) => {
        const a = (i / count) * TAU,
          c = Math.cos(a),
          s = Math.sin(a);
        const d = r + v[0]!,
          h = v[1]!,
          nx = v[2]!,
          nz = v[3]!;
        return vertex(
          [x + c * d, y + s * d, z + h],
          [nx * c, nx * s, nz],
          0.5 + (c * d) / (radius * 2),
          0.5 - (s * d) / (radius * 2),
        );
      },
      type,
    );
  }
  function loop(
    x: number,
    y: number,
    r: number,
    z: number,
    w: number,
    type = edge,
    n = 80,
  ) {
    const circle = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * TAU;
      return [w * Math.cos(a), w * Math.sin(a), Math.cos(a), Math.sin(a)];
    });
    hoop(x, y, r, z, circle, type, n);
  }
  function frame(
    cx: number,
    cy: number,
    w: number,
    h: number,
    r: number,
    z: number,
    section: number[][],
    type = edge,
  ) {
    lathe(
      28,
      section,
      (i, p) => {
        const a = ((Math.floor(i / 7) + (i % 7) / 6) * Math.PI) / 2;
        const c = Math.cos(a),
          s = Math.sin(a),
          d = r + p[0]!;
        const x = cx + (i < 7 || i >= 21 ? 1 : -1) * (w / 2 - r) + c * d;
        const y = cy + (i < 14 ? 1 : -1) * (h / 2 - r) + s * d;
        return vertex(
          [x, y, p[1]! + z],
          [p[2]! * c, p[2]! * s, p[3]!],
          (x - cx) / w + 0.5,
          0.5 - (y - cy) / h,
        );
      },
      type,
    );
  }
  function face(
    x: number,
    y: number,
    w: number,
    h: number,
    z: number,
    type: number,
    back = false,
  ) {
    const at = (u: number, v: number) =>
      vertex(
        [x + w * (u - 0.5), y + h * (0.5 - v), z],
        [0, 0, back ? -1 : 1],
        back ? 1 - u : u,
        v,
      );
    quad(type, at(0, 0), at(0, 1), at(1, 1), at(1, 0));
  }
  function strip(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    type: number,
  ) {
    const at = (u: number, v: number) =>
      vertex(
        [x + w * (v - 0.5), h * (0.5 - u), z + d * (v - 0.5)],
        [-Math.sign(d), 0, Math.sign(w)],
        u,
        1 - v,
      );
    quad(type, at(0, 0), at(0, 1), at(1, 1), at(1, 0));
  }
  // Moulded clear polycarbonate lips. Separate sharp and rounded parts catch the light independently.
  function flange(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    z: number,
    d: number,
    b: number,
    type = edge,
  ) {
    frame(
      x,
      y,
      w,
      h,
      r,
      z,
      [
        [-b, 0, 0, -1],
        [0, b, 1, -0.4],
        [0, d - b, 1, 0.05],
        [-0.3 * b, d - 0.17 * b, 0.53, 0.85],
        [-b, d, 0, 1],
        [-2.2 * b, d, 0, 1],
        [-2.75 * b, d - 0.7 * b, -0.9, 0.45],
        [-2.75 * b, 0, -1, 0],
      ],
      type,
    );
  }
  flange(0, 0, 1.14, 1, 0.027, -0.042, 0.059, 0.0046);
  flange(0.044, 0, 1.032, 0.984, 0.019, -0.034, 0.024, 0.0024);
  flange(-0.521, 0, 0.088, 0.99, 0.011, -0.038, 0.079, 0.0032);
  strip(-0.522, 0.036, 0.076, 0, 0.96, spine);
  strip(-0.571, 0, 0, 0.067, 0.962, spine);
  strip(-0.521, -0.039, -0.077, 0, 0.96, spine);
  for (const sign of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = 0.044 + sign * 0.342,
        y = sy * 0.337;
      loop(x, y, 0.093, -0.012, 0.0042, edge, 44);
      loop(x, y, 0.084, -0.014, 0.0021, edge, 40);
    }
    flange(-0.453, 0.48 * sign, 0.166, 0.035, 0.01, -0.036, 0.068, 0.004);
    flange(0.562, 0.215 * sign, 0.02, 0.094, 0.008, -0.03, 0.044, 0.0029);
    flange(0.065, 0.492 * sign, 0.175, 0.012, 0.005, -0.033, 0.05, 0.002);
  }
  const center = discCentre;
  loop(center, 0, 0.477, -0.01, 0.0038, edge, 160);
  loop(center, 0, 0.47, -0.014, 0.0018, black, 160);
  hoop(
    center,
    0,
    0,
    0.003,
    [
      [0.076, 0, 0, 1],
      [radius, 0, 0, 1],
    ],
    print,
    160,
  );
  hoop(
    center,
    0,
    0,
    -0.007,
    [
      [0.078, 0, 0, -1],
      [radius, 0, 0, -1],
    ],
    prism,
    160,
  );
  hoop(
    center,
    0,
    radius,
    0,
    [
      [0, -0.007, 1, -0.5],
      [0.001, -0.004, 1, 0],
      [0.001, 0.001, 1, 0],
      [0, 0.003, 0.5, 1],
    ],
    prism,
    160,
  );
  loop(center, 0, radius - 0.003, 0.002, 0.0016, edge, 160);
  loop(center, 0, 0.124, 0.004, 0.0018, edge, 100);
  loop(center, 0, 0.079, 0.004, 0.0034, edge);
  loop(center, 0, 0.066, 0.005, 0.004, black);
  loop(center, 0, 0.051, -0.002, 0.007, edge);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16,
      c = Math.cos(a),
      s = Math.sin(a);
    const v = (x: number, y: number, z: number, n: number) =>
      vertex([center + x * c + y * s, x * s - y * c, z], [n * c, n * s, 0.86]);
    quad(
      edge,
      v(0.026, 0.004, 0.013, 1),
      v(0.026, -0.004, 0.013, -1),
      v(0.06, -0.008, 0.012, -1),
      v(0.06, 0.008, 0.012, 1),
    );
    quad(
      black,
      v(0.06, 0.008, 0.012, 1),
      v(0.06, -0.008, 0.012, 1),
      v(0.057, -0.007, -0.009, 0.8),
      v(0.057, 0.007, -0.009, 0.8),
    );
  }
  // Hinged lid and retaining clips.
  onLid = 1;
  flange(0.048, 0, 1.044, 1, 0.024, 0.021, 0.023, 0.0038);
  flange(0.048, 0, 1.029, 0.985, 0.02, 0.035, 0.009, 0.0018);
  for (const sign of [-1, 1]) {
    flange(-0.444, 0.487 * sign, 0.193, 0.018, 0.006, -0.013, 0.051, 0.003);
    for (const dir of [-1, 1])
      flange(
        0.048 + dir * 0.294,
        sign * 0.481,
        0.095,
        0.025,
        0.009,
        0.016,
        0.02,
        0.003,
      );
  }
  face(0.048, 0, 0.994, 0.949, 0.024, notes, true);
  const solid = indices.length;
  // Transparent surfaces last. The paper inside the lid is exposed only as it opens.
  onLid = 0;
  face(0.045, 0, 1.024, 0.972, -0.031, tray, true);
  onLid = 1;
  face(0.048, 0, 1.016, 0.972, 0.042, window);
  return {
    vertices: new Float32Array(points),
    indices: new Uint16Array(indices),
    solid,
  };
}
