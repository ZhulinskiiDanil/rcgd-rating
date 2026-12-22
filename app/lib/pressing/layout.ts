export type Vec = [number, number, number];
export type Pose = {
  index: number;
  pivot: Vec;
  turn: number[];
  size: number;
  focus: number;
  fade: number;
  lift: number;
  opening: number;
  delta: number;
};
export interface State {
  place: number;
  shelf: number;
  inspect: number;
  opening: number;
  orbitX: number;
  orbitY: number;
  lookX: number;
  lookY: number;
  hover: number;
  lifts: Map<number, number>;
  entrance: number;
  time: number;
}
export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.max(lo, Math.min(n, hi));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (v: number, n: number) => ((v % n) + n) % n;
export const nearest = (index: number, place: number, n: number) =>
  place + wrap(index - place + n / 2, n) - n / 2;
const { sin, cos, abs, exp } = Math;
function matrix(pitch: number, yaw: number, roll: number) {
  const a = cos(pitch),
    b = sin(pitch),
    c = cos(yaw),
    d = sin(yaw),
    e = cos(roll),
    f = sin(roll);
  return [
    e * c - f * b * d,
    f * c + e * b * d,
    -a * d,
    -f * a,
    e * a,
    b,
    e * d + f * b * c,
    f * d - e * b * c,
    a * c,
  ];
}
export function camera(w: number, h: number) {
  const f = Math.min(h * 2.88, w * 3.48);
  return { width: w, height: h, f };
}
type Camera = ReturnType<typeof camera>;
export function layout(s: State, cam: Camera, count: number) {
  const { f, width, height } = cam;
  const span = (width * 5) / f;
  const compact = clamp(1.38 - width / height);
  const spacing = mix(0.356, 0.34, s.shelf) + compact * 0.027;
  const limit = Math.min(Math.ceil((span / 2 + 1.1) / spacing), 14);
  const middle = Math.round(s.place);
  const poses: Pose[] = [];
  for (
    let i = middle - Math.min(limit, Math.floor((count - 1) / 2));
    i <= middle + Math.min(limit, Math.floor(count / 2));
    i++
  ) {
    const j = i - s.place,
      index = wrap(i, count),
      dx = abs(j),
      main = i === middle;
    const centre = exp(-j * j * 2.9);
    const detail = s.inspect;
    const swell = sin(0.61 * j - 0.36);
    const emphasis = centre + (s.lifts.get(index) ?? 0) * 0.79 * (1 - centre);
    const depth = 1 - exp(-j * j * 0.126);
    const lift = Math.max(0, emphasis);
    const entrance = (1 - s.entrance) * (1 + 0.12 * dx);
    const open = main ? s.opening : 0;
    const fly = !main ? detail : 0;
    const angle = s.time * 0.84 + j * 0.51;
    const wave = 1 - s.shelf;
    const delta = wave * (0.185 + 0.018 * compact);
    const q = dx > 0.001 ? Math.sign(j) : 0;
    const spread = wave * (1 - centre) * q * 0.205;
    const x = j * spacing + spread + 0.026 * s.lookX * depth + entrance * 0.11;
    const y =
      -swell * delta +
      0.061 +
      0.008 * wave +
      wave * 0.015 * sin(angle) -
      depth * 0.03 +
      lift * 0.047 * (1 - detail) +
      0.036 * s.lookY * depth;
    const scale = 0.91 - 0.069 * depth + 0.056 * lift;
    const z = -5.18 + 0.28 * lift - 0.076 * dx;
    const yaw =
      mix(
        0.817 - Math.atan(x / 5.15) + sin(0.52 * j) * 0.081 - 0.32 * centre,
        Math.PI / 2,
        s.shelf,
      ) +
      s.lookX * 0.11 -
      0.065 * lift * wave;
    const roll =
      wave * (sin(0.51 * j - 0.18) * 0.54 + 0.12 + 0.05 * s.lookX) +
      0.03 * s.lookY;
    const pitch =
      wave * (0.25 + 0.176 * sin(0.62 * j - 0.09)) - 0.045 + s.lookY * 0.102;
    const turn = matrix(
      mix(pitch, 0.027 + s.orbitY + s.lookY * 0.045, detail),
      mix(yaw, s.orbitX + 0.075 + s.lookX * 0.066, detail),
      mix(roll, 0, detail) + entrance * 0.18,
    );
    const size = mix(
      scale,
      Math.min(1.2, (span * 0.81) / (1 + 0.93 * open)),
      detail,
    );
    const pivot: Vec = [
      mix(x, main ? open * size * 0.452 : q * (span * 0.65 + 1.3) + x, detail),
      mix(y, 0.024, detail) - entrance * 1.94 - fly * 0.56,
      mix(z, -4.92, detail) - entrance * 0.7,
    ];
    const focus = clamp((abs(pivot[0]) / span - 0.28) * 3.3);
    const fade =
      clamp((span / 2 + 1.05 - abs(x)) / 0.7) *
      (1 - 0.83 * focus) *
      (1 - clamp(fly * 1.6));
    if (fade > 0.005)
      poses.push({
        index,
        pivot,
        turn,
        size,
        focus,
        fade,
        lift,
        opening: open,
        delta: j,
      });
  }
  return poses.sort((a, b) => a.pivot[2] - b.pivot[2]);
}

// A ray against the oriented case. Picking stays accurate when viewing only the thin spine.
export function pick(poses: Pose[], x: number, y: number, cam: Camera) {
  const dir = [(x - cam.width / 2) / cam.f, (cam.height / 2 - y) / cam.f, -1];
  let hit = -1;
  for (const pose of poses) {
    if (pose.fade < 0.16) continue;
    const axis = (v: number[], n: number) =>
      pose.turn[n * 3]! * v[0]! +
      pose.turn[n * 3 + 1]! * v[1]! +
      pose.turn[n * 3 + 2]! * v[2]!;
    let enter = 0,
      exit = Infinity;
    for (let i = 0; i < 3; i++) {
      const origin = axis(pose.pivot, i),
        ray = axis(dir, i) || 1e-8;
      const scale = [0.57, 0.5, 0.049][i]! * pose.size;
      const a = (origin + scale) / ray,
        b = (origin - scale) / ray;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
    if (enter < exit) hit = pose.index;
  }
  return hit;
}
