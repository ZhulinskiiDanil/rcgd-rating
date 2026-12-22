import type { Level } from "#shared/types/domain";
import type { Victor } from "#shared/utils/victors";
import { createStudio } from "./renderer";
import {
  camera,
  clamp,
  layout,
  nearest,
  pick,
  wrap,
  type State,
  type Pose,
} from "./layout";
interface RackPrefs {
  index: number;
  shelf: boolean;
  inspect: boolean;
  open: boolean;
  night: boolean;
}
interface Events {
  select: (index: number) => void;
  view: (index: number) => void;
  toggle: () => void;
  close: () => void;
  ready: () => void;
  busy: (value: boolean) => void;
  follow: (index: number) => void;
  lost: () => void;
}

export function mountRack(
  canvas: HTMLCanvasElement,
  levels: Level[],
  victors: (level: Level) => Victor[],
  prefs: RackPrefs,
  events: Events,
) {
  const count = levels.length;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const s: State = {
    place: prefs.index,
    shelf: +prefs.shelf,
    inspect: +prefs.inspect,
    opening: +prefs.open,
    orbitX: 0,
    orbitY: 0,
    lookX: 0,
    lookY: 0,
    hover: -1,
    lifts: new Map(),
    entrance: reduce.matches ? 1 : 0,
    time: 0,
  };
  let cam = camera(1, 1),
    poses: Pose[] = [];
  let tracking: {
    x: number;
    y: number;
    id: number;
    start: number;
    turnX: number;
    turnY: number;
    moved: boolean;
  } | null = null;
  let yaw = 0,
    pitch = 0,
    aimX = 0,
    aimY = 0,
    last = 0,
    raf = 0,
    dead = false,
    visible = true,
    dirty = true;
  let target = s.place;
  let speed = 0,
    wheel = 0,
    wheelTime = 0;
  let first = true,
    prepared = false,
    generation = 0,
    debounce = 0;
  let lastChoice = -Infinity;
  function schedule() {
    if (prepared && !raf && !dead && !document.hidden && visible)
      raf = requestAnimationFrame(frame);
  }
  function wakeup() {
    dirty = true;
    schedule();
  }
  const gpu = createStudio(canvas, levels, victors);
  if (!gpu) return;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || (cam.width === w && cam.height === h)) return;
    cam = camera(w, h);
    gpu!.resize(cam);
    wakeup();
  }
  function nextLayout() {
    return layout(
      {
        ...s,
        place: prefs.index,
        entrance: 1,
        inspect: +prefs.inspect,
        shelf: +prefs.shelf,
        opening: +prefs.open,
      },
      cam,
      count,
    );
  }
  // Ignore stale completions if the user moved the ruler again during a slow request.
  function prepare(returning = false) {
    const token = ++generation;
    const { index, inspect, night } = prefs;
    clearTimeout(debounce);
    const rapid =
      performance.now() - lastChoice < 102 && !inspect && !returning;
    lastChoice = performance.now();
    const dest = nextLayout();
    const hot = !first && !returning && gpu!.has(dest, index, inspect);
    const finish = () => {
      if (dead || token !== generation) return;
      if (!prepared) last = 0;
      prepared = true;
      events.busy(false);
      if (!prefs.inspect) gpu!.nearby(index);
      wakeup();
    };
    if (hot) {
      finish();
      return;
    }
    // Keep the ruler live while scrubbing. Intermediate positions use the numbered seam only.
    prepared = !first && rapid;
    events.busy(true);
    const start = async () => {
      try {
        if (first)
          await gpu!.prime(dest, index, night, () => generation === token);
        else
          await gpu!.prepare(
            dest,
            index,
            inspect,
            returning,
            () => generation === token,
          );
        finish();
      } catch (error) {
        if (!dead && token === generation) {
          if (import.meta.dev) console.warn(error);
          events.lost();
        }
      }
    };
    if (prepared) {
      debounce = window.setTimeout(start, 75);
      wakeup();
    } else void start();
  }
  function hitRibbon(x: number, y: number, cover: number) {
    const tag = gpu!.pick(x, y, cam);
    if (tag < 0 || cover < 0 || cover === tag) return tag;
    return poses.findIndex((p) => p.index === tag) >
      poses.findIndex((p) => p.index === cover)
      ? tag
      : -1;
  }
  function frame(now: number) {
    raf = 0;
    if (dead || !prepared || document.hidden || !visible) return;
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.04) : 0;
    last = now;
    const reduced = reduce.matches;
    let moving = false;
    const approach = (v: number, to: number, power: number) => {
      const delta = to - v;
      if (reduced || Math.abs(delta) < 0.00034) return to;
      moving = true;
      return v + delta * (1 - Math.exp(-dt * power));
    };
    const offset = target - s.place;
    if (Math.abs(offset) > 8) s.place = target - Math.sign(offset) * 8;
    s.place = approach(s.place, target, tracking || prefs.inspect ? 25 : 12);
    s.shelf = approach(s.shelf, +prefs.shelf, 7.8);
    s.entrance = approach(s.entrance, 1, 7.2);
    s.inspect = approach(s.inspect, +prefs.inspect, prefs.inspect ? 9.4 : 7.8);
    s.opening = approach(
      s.opening,
      prefs.open && s.inspect > 0.75 ? 1 : 0,
      7.5,
    );
    s.lookX = approach(s.lookX, reduced ? 0 : aimX, 5.7);
    s.lookY = approach(s.lookY, reduced ? 0 : aimY, 5.7);
    s.orbitX = approach(s.orbitX, yaw, tracking ? 33 : 10);
    s.orbitY = approach(s.orbitY, pitch, tracking ? 33 : 10);
    if (!reduced && moving) s.time += dt;
    if (s.hover !== -1 && !prefs.inspect && !s.lifts.has(s.hover))
      s.lifts.set(s.hover, 0);
    for (const [key, value] of s.lifts) {
      const lift = approach(
        value,
        key === s.hover && !prefs.inspect ? 1 : 0,
        14,
      );
      if (lift === 0) s.lifts.delete(key);
      else s.lifts.set(key, lift);
    }
    poses = layout(s, cam, count);
    if (gpu!.draw(poses, prefs.night, dt, reduced)) moving = true;
    if (first) {
      first = false;
      // Let the browser composite the revealed canvas before counting entrance time.
      last = 0;
      events.ready();
    }
    // No endless render loop. Idle objects keep their last reflections.
    if (moving || dirty) {
      dirty = false;
      schedule();
    }
  }
  function point(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || tracking || first || !prepared)
      return;
    const { x, y } = point(e);
    tracking = {
      x,
      y,
      id: e.pointerId,
      start: s.place,
      turnX: yaw,
      turnY: pitch,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    speed = 0;
    s.hover = -1;
    wakeup();
  };
  let previous = 0;
  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    const { x, y } = point(e);
    if (tracking && e.pointerId === tracking.id) {
      const dx = x - tracking.x,
        dy = y - tracking.y;
      if (!tracking.moved && Math.hypot(dx, dy) < 5) return;
      tracking.moved = true;
      if (prefs.inspect) {
        yaw =
          tracking.turnX + (dx * 6.28) / Math.min(cam.height * 1.26, cam.width);
        pitch = clamp(tracking.turnY + (dy * 4) / cam.height, -1.47, 1.47);
      } else {
        const step = clamp(cam.f * 0.067, 78, 180);
        const value = tracking.start - (dx - 0.2 * dy) / step;
        const elapsed = clamp(e.timeStamp - previous, 12, 100);
        speed = clamp((value - target) / elapsed, -0.028, 0.028);
        previous = e.timeStamp;
        target = value;
        const next = wrap(Math.round(target), count);
        if (next !== prefs.index) events.select(next);
      }
    } else if (e.pointerType !== "touch") {
      aimX = (2 * x) / cam.width - 1;
      aimY = (2 * y) / cam.height - 1;
      const cover = pick(poses, x, y, cam);
      const ribbon = hitRibbon(x, y, cover);
      const hit = ribbon < 0 ? cover : ribbon;
      s.hover = hit;
      canvas.style.cursor =
        ribbon >= 0 || (!prefs.inspect && hit >= 0) ? "pointer" : "grab";
    }
    wakeup();
  };
  const away = () => {
    aimX = aimY = 0;
    s.hover = -1;
    wakeup();
  };
  const up = (e: PointerEvent) => {
    if (!tracking || e.pointerId !== tracking.id) return;
    const { x, y } = point(e);
    const moved = tracking.moved;
    tracking = null;
    if (canvas.hasPointerCapture(e.pointerId))
      canvas.releasePointerCapture(e.pointerId);
    canvas.style.cursor = "grab";
    if (moved || e.type !== "pointerup") {
      if (!prefs.inspect) {
        const fling =
          e.type === "pointerup" &&
          e.timeStamp - previous < 80 &&
          !reduce.matches
            ? speed * 96
            : 0;
        target = Math.round(target + fling);
        events.select(wrap(target, count));
      }
    } else if (prefs.inspect) {
      const cover = pick(poses, x, y, cam);
      if (hitRibbon(x, y, cover) >= 0) events.follow(prefs.index);
      else if (cover < 0 && !prefs.open) events.close();
      else {
        yaw = pitch = 0;
        events.toggle();
      }
    } else {
      const index = pick(poses, x, y, cam);
      const ribbon = hitRibbon(x, y, index);
      if (ribbon >= 0) events.follow(ribbon);
      else if (index >= 0) events.view(index);
    }
    if (e.pointerType === "touch") away();
    wakeup();
  };
  function scroll(e: WheelEvent) {
    if (e.ctrlKey || e.metaKey || prefs.inspect || tracking) return;
    const change =
      (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) *
      (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? 120 : 1);
    if (!change) return;
    e.preventDefault();
    if (e.timeStamp - wheelTime > 155 || change * wheel < 0) wheel = 0;
    wheelTime = e.timeStamp;
    wheel += change;
    if (Math.abs(wheel) >= 55) {
      const dir = Math.sign(wheel);
      wheel = 0;
      target = Math.round(target) + dir;
      events.select(wrap(target, count));
      s.hover = -1;
      wakeup();
    }
  }
  const observer = new ResizeObserver(resize);
  const inView = new IntersectionObserver((entries) => {
    visible = !!entries[0]?.isIntersecting;
    if (visible) wakeup();
  });
  observer.observe(canvas);
  inView.observe(canvas);
  const controller = new AbortController();
  const { signal } = controller;
  canvas.addEventListener("pointerdown", down, { signal });
  canvas.addEventListener("pointermove", move, { signal });
  canvas.addEventListener("pointerleave", away, { signal });
  canvas.addEventListener("pointerup", up, { signal });
  canvas.addEventListener("pointercancel", up, { signal });
  canvas.addEventListener("lostpointercapture", up, { signal });
  canvas.addEventListener("wheel", scroll, { passive: false, signal });
  canvas.addEventListener("webglcontextlost", events.lost, { signal });
  document.addEventListener("visibilitychange", wakeup, { signal });
  reduce.addEventListener("change", wakeup, { signal });
  resize();
  prepare();
  return {
    update(next: RackPrefs) {
      if (!tracking) target = nearest(next.index, Math.round(target), count);
      if (
        next.index !== prefs.index ||
        next.inspect !== prefs.inspect ||
        next.open !== prefs.open
      ) {
        s.hover = -1;
        yaw = pitch = aimX = aimY = 0;
      }
      const change =
        next.index !== prefs.index ||
        next.inspect !== prefs.inspect ||
        next.shelf !== prefs.shelf;
      const returning = prefs.inspect && !next.inspect;
      prefs = next;
      if (change) prepare(returning);
      wakeup();
    },
    reset() {
      pitch = yaw = 0;
      wakeup();
    },
    destroy() {
      dead = true;
      generation++;
      clearTimeout(debounce);
      cancelAnimationFrame(raf);
      observer.disconnect();
      inView.disconnect();
      controller.abort();
      gpu.destroy();
    },
  };
}
