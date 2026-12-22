import { clamp, mix, type Pose, type Vec, type camera } from "./layout";
import { discCentre, radius } from "./jewel";

type Camera = ReturnType<typeof camera>;
const columns = 10,
  rows = 14,
  stride = columns + 1,
  particles = stride * (rows + 1);
const step = 1 / 96;
const rest = new Float32Array(particles * 3);
const links: number[] = [];
const triangles: number[] = [];
const seam = stride * 3;
const vertexSize = 8;

function connect(a: number, b: number, k: number) {
  const u = a * 3,
    v = b * 3;
  const length = Math.hypot(rest[u]! - rest[v]!, rest[u + 1]! - rest[v + 1]!);
  const fixed = u < seam;
  if (v >= seam)
    links.push(u, v, length, fixed ? 0 : k * 0.5, fixed ? k : k * 0.5);
}
for (let j = 0; j <= rows; j++)
  for (let i = 0; i <= columns; i++) {
    const p = j * stride + i,
      u = i / columns - 0.5,
      v = j / rows;
    rest[p * 3] = u;
    // Cut the swallowtail into the geometry. The hem and its stitches bend with the mesh.
    rest[p * 3 + 1] = -v + 0.135 * (1 - Math.abs(2 * u)) * v ** 5;
    if (i) connect(p - 1, p, 1);
    if (j) connect(p - stride, p, 1);
    if (i && j) {
      connect(p - stride - 1, p, 0.58);
      connect(p - stride, p - 1, 0.58);
    }
    if (j >= 2) connect(p - 2 * stride, p, 0.32);
    if (i >= 2) connect(p - 2, p, 0.38);
    if (i < columns) {
      const a = p,
        b = p + stride;
      triangles.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
const springs = new Float32Array(links);
export const clothTriangles = new Uint16Array(triangles);
export const clothStride = vertexSize;

export function onDisc(pose: Pose, x: number, y: number, z: number): Vec {
  const { pivot: p, turn: m, size: k } = pose;
  return [
    p[0] + k * (m[0]! * x + m[3]! * y + m[6]! * z),
    p[1] + k * (m[1]! * x + m[4]! * y + m[7]! * z),
    p[2] + k * (m[2]! * x + m[5]! * y + m[8]! * z),
  ];
}

// The first strip runs from under the disc, behind the clear case lip, to the seam.
// The moving part is solved in a frame following that seam, in units of one ribbon width.
export class Ribbon {
  readonly vertices = new Float32Array((particles + stride) * vertexSize);
  private now = new Float32Array(rest);
  private previous = new Float32Array(rest);
  private drape = new Float32Array(rest);
  private anchor?: Vec;
  private carry = 0;
  private awake = 0;
  private twist = 0;
  private crease = 0;
  private clock = 0;
  opacity = 0;
  accent = 0;
  width = 0;
  height = 0;
  constructor(readonly index: number) {}
  update(
    pose: Pose,
    cam: Camera,
    dt: number,
    reduced: boolean,
    hasCover: boolean,
  ) {
    const dist = Math.abs(pose.delta);
    const emphasis = hasCover ? Math.exp(-2.78 * dist * dist) : 0;
    const pin = onDisc(pose, discCentre, -0.494, -0.009);
    const f = cam.f / -pin[2];
    const room = (cam.height * 0.965 - cam.height / 2) / f + pin[1];
    const range = cam.width < 700 ? 1.43 : 2.16;
    this.opacity =
      pose.fade * clamp((range + 0.78 - dist) / 0.78) * clamp(room / 0.13);
    if (this.opacity < 0.01) return false;
    const reset = !this.anchor || reduced || dt === 0;
    this.accent = reset
      ? emphasis
      : mix(this.accent, emphasis, 1 - Math.exp(-dt * 17));
    if (Math.abs(this.accent - emphasis) < 0.001) this.accent = emphasis;
    const w = mix(
      clamp(0.166 * pose.size, 43 / f, 91 / f),
      clamp(0.405 * pose.size, 104 / f, 224 / f),
      this.accent,
    );
    const aspect = mix(0.89, 1.095, this.accent);
    this.width = Math.max(0.06, Math.min(w, room / aspect));
    this.height = this.width * aspect;
    const old = this.anchor ?? pin;
    const dx = (pin[0] - old[0]) / this.width,
      dy = (pin[1] - old[1]) / this.height,
      dz = (pin[2] - old[2]) / this.width;
    this.anchor = pin;
    const turn = pose.turn;
    // The hem can swivel around the stitch in the edge-on shelf position.
    const twist = clamp(turn[2]! * 0.43, -0.44, 0.44),
      crease = clamp(turn[1]! * 0.66, -0.34, 0.34);
    const motion =
      Math.abs(dx) +
      Math.abs(dy) +
      Math.abs(dz) +
      Math.abs(twist - this.twist) +
      Math.abs(crease - this.crease);
    this.twist = twist;
    this.crease = crease;
    const across = Math.sqrt(1 - twist * twist - crease * crease);
    const shape = this.drape,
      x = this.now,
      last = this.previous;
    for (let i = 0; i < particles; i++) {
      const n = i * 3,
        u = rest[n]!,
        v = -rest[n + 1]!;
      const end = 1 - 0.6 * v;
      shape[n] = u * mix(1, across, end);
      shape[n + 1] = -v + u * crease * end;
      shape[n + 2] =
        twist * u * end +
        0.027 * Math.sin(10 * u + 0.97 * v + this.index * 1.73) * (0.4 + v) +
        0.05 * v * v;
    }
    if (reset || motion > 2.8) {
      x.set(shape);
      last.set(x);
      this.carry = this.clock = this.awake = 0;
    } else {
      // Move the seam immediately. Transfer only part of its impulse to the free edge.
      if (motion > 0.00045) this.awake = 1.36;
      if (this.awake > 0) {
        this.carry += Math.min(0.046, dt);
        const horizontal = clamp(dx * 0.32, -0.105, 0.105),
          vertical = clamp(dy * 0.22, -0.065, 0.065),
          depth = clamp(dz * 0.21 + dx * 0.115, -0.085, 0.085);
        for (let k = seam; k < x.length; k += 3) {
          const weight = -rest[k + 1]!;
          for (let d = 0; d < 3; d++) {
            const offset =
              weight * (d === 0 ? horizontal : d === 1 ? vertical : depth);
            x[k + d] = x[k + d]! - offset;
            last[k + d] = last[k + d]! - offset * 0.91;
          }
        }
        while (this.carry >= step) {
          this.integrate();
          this.carry -= step;
        }
        this.awake -= dt;
      }
    }
    x.set(shape.subarray(0, seam));
    this.writeMesh(pose, pin);
    return this.awake > 0 || this.accent !== emphasis;
  }

  private integrate() {
    const x = this.now,
      last = this.previous,
      shape = this.drape;
    this.clock += step;
    x.set(shape.subarray(0, seam));
    for (let k = seam; k < x.length; k += 3) {
      const curl =
        Math.sin(this.clock * 9 + rest[k + 1]! * 4 + this.index) * 0.7;
      for (let d = 0; d < 3; d++) {
        const i = k + d,
          a = x[i]!;
        const elastic = (shape[i]! - a) * (d === 2 ? 65 : 29);
        const force = d === 1 ? -15.4 : d === 2 ? curl : 0;
        x[i] = a + (a - last[i]!) * 0.935 + (force + elastic) * step * step;
        last[i] = a;
      }
    }
    // Position based dynamics. The fixed edge has zero inverse mass.
    for (let pass = 0; pass < 4; pass++)
      for (let j = 0; j < springs.length; j += 5) {
        const a = springs[j]!,
          b = springs[j + 1]!;
        const vx = x[b]! - x[a]!,
          vy = x[b + 1]! - x[a + 1]!,
          vz = x[b + 2]! - x[a + 2]!;
        const dl =
          1 - springs[j + 2]! / Math.sqrt(vx * vx + vy * vy + vz * vz + 1e-10);
        const left = dl * springs[j + 3]!,
          right = dl * springs[j + 4]!;
        x[a] = x[a]! + vx * left;
        x[a + 1] = x[a + 1]! + vy * left;
        x[a + 2] = x[a + 2]! + vz * left;
        x[b] = x[b]! - vx * right;
        x[b + 1] = x[b + 1]! - vy * right;
        x[b + 2] = x[b + 2]! - vz * right;
      }
  }

  private writeMesh(pose: Pose, origin: Vec) {
    const v = this.vertices,
      x = this.now,
      w = this.width,
      h = this.height;
    for (let i = 0; i < stride; i++) {
      const n = i * vertexSize,
        u = i / columns;
      const p = onDisc(
        pose,
        discCentre + (u - 0.5) * Math.min(0.235, w / pose.size),
        -radius + 0.015,
        -0.011,
      );
      v[n] = p[0];
      v[n + 1] = p[1];
      v[n + 2] = p[2];
      v[n + 6] = u;
      v[n + 7] = -0.12;
    }
    for (let i = 0; i < particles; i++) {
      const k = i * 3,
        n = (i + stride) * vertexSize;
      v[n] = origin[0] + x[k]! * w;
      v[n + 1] = origin[1] + x[k + 1]! * h;
      v[n + 2] = origin[2] + x[k + 2]! * w;
      v[n + 6] = rest[k]! + 0.5;
      v[n + 7] = -rest[k + 1]!;
    }
    // Smooth normals from the deformed surface, including both free edges.
    for (let i = 0; i < particles + stride; i++) {
      const k = i * vertexSize;
      const left = i % stride === 0 ? k : k - vertexSize,
        right = i % stride === columns ? k : k + vertexSize;
      const up = i < stride ? k : k - stride * vertexSize,
        down = i >= particles ? k : k + stride * vertexSize;
      const a = v[right]! - v[left]!,
        b = v[right + 1]! - v[left + 1]!,
        c = v[right + 2]! - v[left + 2]!;
      const d = v[up]! - v[down]!,
        e = v[up + 1]! - v[down + 1]!,
        f = v[up + 2]! - v[down + 2]!;
      const l = b * f - c * e,
        m = c * d - a * f,
        o = a * e - b * d;
      const mag = 1 / Math.sqrt(l * l + m * m + o * o + 1e-16);
      v[k + 3] = l * mag;
      v[k + 4] = m * mag;
      v[k + 5] = o * mag;
    }
  }

  hit(x: number, y: number, cam: Camera) {
    if (this.opacity < 0.35) return false;
    const v = this.vertices;
    const u = (x - 0.5 * cam.width) / cam.f,
      t = (0.5 * cam.height - y) / cam.f;
    // Signed edge tests in homogeneous camera space, so the notch is really empty.
    for (let k = 0; k < clothTriangles.length; k += 3) {
      let positive = 0;
      for (let j = 0; j < 3; j++) {
        const a = clothTriangles[k + j]! * vertexSize,
          b = clothTriangles[k + ((j + 1) % 3)]! * vertexSize;
        const ax = v[a]! + u * v[a + 2]!,
          ay = v[a + 1]! + t * v[a + 2]!;
        const bx = v[b]! + u * v[b + 2]!,
          by = v[b + 1]! + t * v[b + 2]!;
        if (ax * by - ay * bx > 0) positive++;
      }
      if (positive === 0 || positive === 3) return true;
    }
    return false;
  }
}
