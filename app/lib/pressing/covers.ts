import type { Level } from "#shared/types/domain";
import { createTexture } from "../relief/gpu";
import { levelThumbnail } from "../levelThumbnail";
import { printCover } from "./labels";
import { wrap, type Pose } from "./layout";

export type Upload = (
  unit: number,
  texture: WebGLTexture | null,
  data: TexImageSource,
) => void;

export async function decodeImage(
  url: string,
  signal: AbortSignal,
  priority: "high" | "low" = "high",
) {
  if (signal.aborted) throw signal.reason;
  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = priority;
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  const cancel = () => {
    image.removeAttribute("src");
  };
  signal.addEventListener("abort", cancel, { once: true });
  image.src = url;
  try {
    await image.decode();
    if (image.naturalWidth < 16 || signal.aborted)
      throw new Error("Missing texture");
    return image;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}

// Wait for actual GPU completion. Poll without forcing a synchronous readback on every frame.
export async function flushed(gl: WebGL2RenderingContext, signal: AbortSignal) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) {
    gl.finish();
    return;
  }
  gl.flush();
  try {
    while (!signal.aborted && !gl.isContextLost()) {
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status !== gl.TIMEOUT_EXPIRED) break;
      await new Promise((resolve) => window.setTimeout(resolve, 7));
    }
  } finally {
    gl.deleteSync(fence);
  }
}

export function makeCovers(
  gl: WebGL2RenderingContext,
  levels: Level[],
  upload: Upload,
  signal: AbortSignal,
) {
  const pending = new Map<number, Promise<void>>();
  const prints = new Map<number, WebGLTexture>();
  let visible = new Set<number>();
  let timer = 0;
  async function load(index: number, priority: "high" | "low") {
    const level = levels[index]!;
    const src = levelThumbnail(level);
    let image: HTMLImageElement | undefined;
    if (src) {
      const abort = new AbortController();
      const stop = () => abort.abort();
      signal.addEventListener("abort", stop, { once: true });
      const limit = window.setTimeout(stop, 6500);
      try {
        image = await decodeImage(src, abort.signal, priority);
      } catch {
        /* Missing or private showcase. Print the title instead. */
      } finally {
        clearTimeout(limit);
        signal.removeEventListener("abort", stop);
      }
    }
    if (signal.aborted) return;
    const label = printCover(level, image);
    gl.activeTexture(gl.TEXTURE6);
    const texture = createTexture(gl);
    if (!texture) throw new Error("Cover texture unavailable");
    upload(6, texture, label);
    await flushed(gl, signal);
    if (signal.aborted) {
      gl.deleteTexture(texture);
      return;
    }
    prints.set(index, texture);

    // Cache across small swipes, pin the whole destination while a new frame is pending.
    if (prints.size > 36) {
      for (const [i, old] of prints) {
        if (visible.has(i) || i === index) continue;
        gl.deleteTexture(old);
        prints.delete(i);
        break;
      }
    }
  }
  function ensure(
    index: number,
    priority: "high" | "low" = "high",
  ): Promise<void> {
    if (signal.aborted || prints.has(index)) return Promise.resolve();
    let promise = pending.get(index);
    if (!promise) {
      promise = load(index, priority).finally(() => pending.delete(index));
      pending.set(index, promise);
    }
    return promise;
  }
  return {
    texture(i: number) {
      return prints.get(i);
    },
    async prepare(poses: Pose[], index: number) {
      clearTimeout(timer);
      visible = new Set([index, ...poses.map((p) => p.index)]);
      const order = [...poses].sort(
        (a, b) => Math.abs(a.delta) - Math.abs(b.delta),
      );
      const queued = order.map((p) =>
        ensure(p.index, Math.abs(p.delta) <= 1 ? "high" : "low"),
      );
      await Promise.all(queued);
    },
    nearby(poses: Pose[]) {
      clearTimeout(timer);
      visible = new Set(poses.map((p) => p.index));
      const outer = Math.max(...poses.map((p) => Math.abs(p.delta)));
      const edge = poses.filter((p) => Math.abs(p.delta) === outer);
      timer = window.setTimeout(async () => {
        for (const step of [1, 2]) {
          for (const p of edge) {
            if (signal.aborted || !visible.has(p.index)) return;
            await ensure(
              wrap(p.index + Math.sign(p.delta) * step, levels.length),
              "low",
            ).catch(() => {});
          }
        }
      }, 1100);
    },
    destroy() {
      clearTimeout(timer);
      for (const texture of prints.values()) gl.deleteTexture(texture);
      prints.clear();
      pending.clear();
    },
  };
}
