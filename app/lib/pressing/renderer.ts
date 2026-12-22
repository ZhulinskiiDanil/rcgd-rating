import type { Level } from "#shared/types/domain";
import type { Victor } from "#shared/utils/victors";
import { assemble, createTexture } from "../relief/gpu";
import { buildCase, hinge } from "./jewel";
import { ticket, booklet, patina, edition } from "./labels";
import { camera, type Pose } from "./layout";
import { makeRibbons } from "./ribbons";
import { decodeImage, flushed, makeCovers } from "./covers";
import vertex from "./jewel.vert?raw";
import fragment from "./jewel.frag?raw";

export function createStudio(
  canvas: HTMLCanvasElement,
  levels: Level[],
  victors: (level: Level) => Victor[],
) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const gl = context;
  const program = assemble(gl, vertex, fragment);
  if (!program) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );
  gl.clearColor(0, 0, 0, 0);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const { vertices, indices, solid } = buildCase();
  const attrs = gl.createBuffer(),
    elements = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, attrs);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  let offset = 0;
  [3, 3, 2, 1, 1].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, offset);
    offset += size * 4;
  });
  const at = (key: string) => gl.getUniformLocation(program, key);
  const u = {
    projection: at("projection"),
    pivot: at("pivot"),
    turn: at("turn"),
    joint: at("joint"),
    size: at("size"),
    tile: at("tile"),
    ink: at("ink"),
    run: at("run"),
    night: at("night"),
    lid: at("lidAngle"),
    focus: at("focus"),
    fade: at("fade"),
    printed: at("printed"),
  };
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const maxSamples = aniso
    ? Math.min(
        gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number,
        4,
      )
    : 1;
  const art = levels.map(edition);
  const bind = (location: number, texture: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + location);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };
  const upload = (
    location: number,
    texture: WebGLTexture | null,
    data: TexImageSource,
  ) => {
    bind(location, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    if (aniso)
      gl.texParameterf(
        gl.TEXTURE_2D,
        aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        maxSamples,
      );
  };
  const textures = ["plates", "others", "ticket", "insert", "wear"].map(
    (name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.uniform1i(at(name), i);
      const texture = createTexture(gl);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([219, 212, 190, 255]),
      );
      return texture;
    },
  );
  upload(4, textures[4]!, patina());

  const controller = new AbortController();
  const { signal } = controller;
  gl.uniform1i(at("preview"), 6);
  gl.uniform1i(at("dryBrush"), 7);
  gl.activeTexture(gl.TEXTURE7);
  const brush = createTexture(gl);
  const covers = makeCovers(gl, levels, upload, signal);
  const ribbons = makeRibbons(gl, levels, upload);
  gl.bindVertexArray(vao);
  gl.useProgram(program);
  let cam = camera(1, 1);
  const spines = new Map<number, WebGLTexture | null>();
  let leaf = -1;
  function title(i: number) {
    const t = spines.get(i);
    if (t) {
      bind(2, t);
      return;
    }
    gl.activeTexture(gl.TEXTURE0 + 2);
    const tex = createTexture(gl);
    spines.set(i, tex);
    upload(2, tex, ticket(levels[i]!));
  }
  async function materials() {
    const type = document.fonts
      .load('720 42px "Wix Madefor Display"', "АаEvery End")
      .then(() => document.fonts.ready);
    const plates = [0, 1].map(async (i) => {
      const image = await decodeImage(
        "/press/plates-0" + (i + 1) + ".webp",
        signal,
      );
      if (!signal.aborted) upload(i, textures[i]!, image);
    });
    // Brush stroke by liftarn, CC0. https://freesvg.org/brush-stroke
    const ink = decodeImage("/press/dry-brush.png", signal).then(
      (image) => {
        if (!signal.aborted) upload(7, brush, image);
      },
      () => {
        // A missing texture should only remove the fibres, not the collection.
        if (signal.aborted) return;
        bind(7, brush);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
      },
    );
    await Promise.all([type, ink, ...plates]);
    if (!signal.aborted) ribbons.numbers();
  }
  let atlas: Promise<void> | undefined;
  function printInsert(i: number) {
    if (i === leaf) return;
    const level = levels[i]!;
    upload(3, textures[3]!, booklet(level, victors(level)));
    leaf = i;
  }
  function discardDistantSpines(poses: Pose[]) {
    if (spines.size <= 44) return;
    const visible = new Set(poses.map((p) => p.index));
    for (const [index, texture] of spines) {
      if (visible.has(index)) continue;
      gl.deleteTexture(texture);
      spines.delete(index);
      if (spines.size <= 34) break;
    }
  }
  function draw(poses: Pose[], night: boolean, dt: number, reduced: boolean) {
    let active = false;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.night, +night);
    ribbons.begin();
    for (const pose of poses) {
      const { index, pivot, turn, size, fade, focus, opening } = pose;
      // Depth is local to each translucent assembly. A neighbouring lid must never cut through the selected disc.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const { run, ink, tile } = art[index]!;
      title(index);
      const preview = covers.texture(index);
      bind(6, preview ?? textures[0]!);
      gl.uniform1f(u.printed, preview ? 1 : 0);
      if (opening > 0.001) printInsert(index);
      const angle = opening * 2.94;
      gl.uniform3f(u.joint, Math.cos(angle), Math.sin(angle), hinge);
      gl.uniform1f(u.lid, opening);
      gl.uniform3fv(u.pivot, pivot);
      gl.uniformMatrix3fv(u.turn, false, turn);
      gl.uniform1f(u.size, size);
      gl.uniform1f(u.run, run);
      gl.uniform2f(u.tile, tile % 3, Math.floor(tile / 3));
      gl.uniform3fv(u.ink, ink);
      gl.uniform1f(u.focus, focus);
      gl.uniform1f(u.fade, fade);
      gl.drawElements(gl.TRIANGLES, solid, gl.UNSIGNED_SHORT, 0);
      if (Math.abs(pose.delta) <= 3) {
        if (ribbons.draw(pose, cam, dt, reduced)) active = true;
        gl.useProgram(program);
        gl.bindVertexArray(vao);
      }
      gl.depthMask(false);
      gl.drawElements(
        gl.TRIANGLES,
        indices.length - solid,
        gl.UNSIGNED_SHORT,
        solid * 2,
      );
      gl.depthMask(true);
    }
    ribbons.end();
    discardDistantSpines(poses);
    return active;
  }
  return {
    resize(next: ReturnType<typeof camera>) {
      cam = next;
      const dpr = Math.min(
        devicePixelRatio,
        2,
        Math.sqrt(2950000 / (cam.width * cam.height)),
      );
      canvas.width = Math.round(cam.width * dpr);
      canvas.height = Math.round(cam.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(
        u.projection,
        (cam.f * 2) / cam.width,
        (cam.f * 2) / cam.height,
      );
    },
    // All visible spines and previews, both plates and the selected booklet are final before starting the clock.
    async prime(
      poses: Pose[],
      index: number,
      night: boolean,
      current: () => boolean,
    ) {
      atlas ??= materials();
      await Promise.all([atlas, covers.prepare(poses, index)]);
      if (signal.aborted || !current()) return;
      printInsert(index);
      draw(poses, night, 0, true);
      await flushed(gl, signal);
    },
    has(poses: Pose[], index: number, inspect: boolean) {
      return (
        (!inspect || leaf === index) &&
        poses.every(
          (pose) => spines.has(pose.index) && covers.texture(pose.index),
        )
      );
    },
    async prepare(
      poses: Pose[],
      index: number,
      inspect: boolean,
      current: () => boolean,
    ) {
      await covers.prepare(poses, index);
      if (signal.aborted || !current()) return;
      for (const pose of poses) if (!spines.has(pose.index)) title(pose.index);
      if (inspect) printInsert(index);
      await flushed(gl, signal);
    },
    nearby: covers.nearby,
    pick: ribbons.pick,
    draw,
    destroy() {
      controller.abort();
      gl.deleteTexture(brush);
      covers.destroy();
      ribbons.destroy();
      for (const t of [...textures, ...spines.values()]) gl.deleteTexture(t);
      spines.clear();
      gl.deleteBuffer(attrs);
      gl.deleteBuffer(elements);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
