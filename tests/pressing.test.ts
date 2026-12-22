import { describe, it, expect } from "vitest";
import {
  Ribbon,
  clothStride,
  clothTriangles,
  onDisc,
} from "../app/lib/pressing/cloth";
import {
  camera,
  layout,
  type Pose,
  type State,
} from "../app/lib/pressing/layout";
import { discCentre, radius } from "../app/lib/pressing/jewel";

const cam = camera(1440, 660);
const state: State = {
  place: 23,
  inspect: 0,
  entrance: 1,
  shelf: 0,
  opening: 0,
  orbitX: 0,
  orbitY: 0,
  hover: -1,
  lifts: new Map(),
  time: 0,
  lookX: 0,
  lookY: 0,
};
function pose(options: Partial<State> = {}) {
  const poses = layout({ ...state, ...options }, cam, 150);
  return poses.find((p) => p.index === 23)!;
}
function pin(ribbon: Ribbon, frame: Pose) {
  const v = ribbon.vertices;
  const i =
    v.findIndex((value, i) => i % clothStride === 6 && value === 0.5) - 6;
  const point = onDisc(frame, discCentre, -radius + 0.015, -0.011);
  return Math.max(...point.map((value, k) => Math.abs(value - v[i + k]!)));
}
function tip(ribbon: Ribbon) {
  const v = ribbon.vertices,
    j = v.length - clothStride;
  return [v[j]!, v[j + 1]!, v[j + 2]!] as const;
}

describe("Диски и закладки", () => {
  it("закрепляет верх ткани на диске при смене раскладки, открытии и повороте", () => {
    const r = new Ribbon(23);
    let error = 0;
    for (let j = 0; j <= 96; j++) {
      const x = j / 96;
      const current = pose({
        shelf: Math.sin(Math.PI * x),
        inspect: x,
        opening: x,
        orbitY: x,
        orbitX: x * Math.PI * 2,
      });
      r.update(current, cam, 1 / 60, false, true);
      error = Math.max(error, pin(r, current));
    }
    expect(error).toBeLessThan(1e-6);
    expect(r.vertices.every(Number.isFinite)).toBe(true);
    expect(Math.max(...clothTriangles)).toBeLessThan(
      r.vertices.length / clothStride,
    );
  });
  it("свободный край отстаёт при ускорении, гасит колебания и прекращает отрисовку", () => {
    const frame = pose(),
      r = new Ribbon(frame.index);
    r.update(frame, cam, 0, false, true);
    const a = tip(r);
    frame.pivot[0] += 0.087;
    expect(r.update(frame, cam, 1 / 60, false, true)).toBe(true);
    const b = tip(r);
    expect(pin(r, frame)).toBeLessThan(1e-6);
    expect(b[0] - a[0]).toBeLessThan(0.083);
    expect(Math.abs(a[2] - b[2])).toBeGreaterThan(0.001);
    for (let i = 0; i < 130; i++) r.update(frame, cam, 1 / 60, false, true);
    expect(r.update(frame, cam, 1 / 60, false, true)).toBe(false);
    expect(Math.abs(tip(r)[0] - a[0] - 0.087)).toBeLessThan(0.018);
    const settled = tip(r);
    r.update(frame, cam, 1 / 60, false, true);
    expect(tip(r)).toEqual(settled);
  });
  it("не оставляет инерции при отключении движения и не захватывает клики в вырезе", () => {
    const frame = pose({ inspect: 1, orbitX: -0.075, orbitY: -0.027 });
    const r = new Ribbon(frame.index);
    r.update(frame, cam, 1 / 60, false, true);
    frame.pivot[0] -= 0.12;
    expect(r.update(frame, cam, 1 / 60, true, true)).toBe(false);
    const pinPoint = onDisc(frame, discCentre, -0.494, -0.009);
    const [x, y, z] = pinPoint;
    const hit = (u: number, v: number) =>
      r.hit(
        cam.width * 0.5 + ((x + u * r.width) * cam.f) / -z,
        cam.height * 0.5 - ((y - v * r.height) * cam.f) / -z,
        cam,
      );
    expect(hit(0, 0.5)).toBe(true);
    expect(hit(0.43, 0.934)).toBe(true);
    expect(hit(0, 0.97)).toBe(false);
    expect(hit(0.8, 0.5)).toBe(false);
  });
  it("не создаёт копий одного и того же футляра при переходе через границу", () => {
    for (const count of [1, 2, 3, 150]) {
      for (const place of [-0.51, 0, 0.49, count - 0.45, 2 * count]) {
        const view = layout({ ...state, place }, cam, count);
        expect(new Set(view.map((p) => p.index)).size).toBe(view.length);
        expect(view.every((p) => p.index >= 0 && p.index < count)).toBe(true);
      }
    }
  });
});
