import type { Level } from "#shared/types/domain";
import { assemble, createTexture } from "../relief/gpu";
import { levelThumbnail } from "../levelThumbnail";
import { Ribbon, clothStride, clothTriangles } from "./cloth";
import { numerals, printCover } from "./labels";
import { wrap, type Pose, type camera } from "./layout";
import vertex from "./ribbon.vert?raw";
import fragment from "./ribbon.frag?raw";

type Camera = ReturnType<typeof camera>;
type Upload = (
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

export function makeRibbons(
  gl: WebGL2RenderingContext,
  levels: Level[],
  upload: Upload,
  signal: AbortSignal,
) {
  const program = assemble(gl, vertex, fragment);
  if (!program) throw new Error("Ribbon shader failed");
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer(),
    elements = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, clothTriangles, gl.STATIC_DRAW);
  for (const [attribute, size, offset] of [
    [0, 3, 0],
    [1, 3, 3],
    [2, 2, 6],
  ] as const) {
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(
      attribute,
      size,
      gl.FLOAT,
      false,
      clothStride * 4,
      offset * 4,
    );
  }
  gl.useProgram(program);
  const at = (key: string) => gl.getUniformLocation(program, key);
  const u = {
    projection: at("projection"),
    accent: at("accent"),
    rank: at("rank"),
    opacity: at("opacity"),
  };
  gl.uniform1i(at("numerals"), 5);
  gl.uniform1i(at("cover"), 6);
  gl.activeTexture(gl.TEXTURE5);
  const letters = createTexture(gl);
  const cloth = new Map<number, Ribbon>();
  const pending = new Map<number, Promise<void>>();
  const prints = new Map<number, WebGLTexture>();
  let visible: Ribbon[] = [];
  let active = -1;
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
    if (prints.size > 18) {
      const victim = Array.from(prints.keys()).find(
        (i) => i !== active && i !== index && !cloth.has(i),
      );
      if (victim !== undefined) {
        gl.deleteTexture(prints.get(victim)!);
        prints.delete(victim);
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
    numbers() {
      upload(5, letters, numerals());
    },
    has(index: number) {
      return prints.has(index);
    },
    prepare(index: number) {
      active = index;
      clearTimeout(timer);
      return ensure(index);
    },
    async sides(index: number) {
      await Promise.all(
        [1, -1, 2, -2].map((n) =>
          ensure(wrap(index + n, levels.length), "low"),
        ),
      );
    },
    nearby(index: number) {
      active = index;
      clearTimeout(timer);
      timer = window.setTimeout(async () => {
        for (const offset of [1, -1, 2, -2]) {
          if (active !== index || signal.aborted) return;
          await ensure(wrap(index + offset, levels.length), "low").catch(
            () => {},
          );
        }
      }, 1050);
    },
    begin() {
      visible = [];
    },
    draw(pose: Pose, cam: Camera, dt: number, reduced: boolean) {
      const { index } = pose;
      if (Math.abs(pose.delta) > 3) return false;
      let flag = cloth.get(index);
      if (!flag) {
        flag = new Ribbon(index);
        cloth.set(index, flag);
      }
      const texture = prints.get(index);
      const moving = flag.update(pose, cam, dt, reduced, !!texture);
      if (flag.opacity < 0.01) return false;
      visible.push(flag);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, flag.vertices, gl.DYNAMIC_DRAW);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, texture ?? letters);
      gl.uniform2f(
        u.projection,
        (cam.f * 2) / cam.width,
        (cam.f * 2) / cam.height,
      );
      gl.uniform1f(u.accent, flag.accent);
      gl.uniform1f(u.opacity, flag.opacity);
      gl.uniform1f(u.rank, levels[index]!.localRank!);
      gl.drawElements(
        gl.TRIANGLES,
        clothTriangles.length,
        gl.UNSIGNED_SHORT,
        0,
      );
      return moving;
    },
    end() {
      for (const [index, flag] of cloth)
        if (!visible.includes(flag)) cloth.delete(index);
    },
    pick(x: number, y: number, cam: Camera) {
      for (let j = visible.length - 1; j >= 0; j--) {
        const flag = visible[j]!;
        if (flag.hit(x, y, cam)) return flag.index;
      }
      return -1;
    },
    destroy() {
      clearTimeout(timer);
      gl.deleteTexture(letters);
      for (const t of prints.values()) gl.deleteTexture(t);
      cloth.clear();
      prints.clear();
      pending.clear();
      visible = [];
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(elements);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
