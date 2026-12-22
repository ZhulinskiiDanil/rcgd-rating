import vertex from "./height.vert?raw";
import fragment from "./stone.frag?raw";
import brushVertex from "./brush.vert?raw";
import brushFragment from "./brush.frag?raw";
import { assemble, surface, field, fieldSize, createTexture } from "./gpu";
import { breeze } from "./breeze";

export function startRelief(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    depth: true,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const draw = assemble(gl, vertex, fragment);
  const paint = assemble(gl, brushVertex, brushFragment);
  if (!draw || !paint) {
    gl.deleteProgram(draw);
    gl.deleteProgram(paint);
    return;
  }
  const grid = surface(gl, draw);
  let last = field(gl),
    next = field(gl);
  const at = (name: string) => gl.getUniformLocation(draw, name);
  const input = (name: string) => gl.getUniformLocation(paint, name);
  const toWall = {
    view: at("uView"),
    intro: at("uIntro"),
    gallery: at("uGallery"),
    scroll: at("uScroll"),
    festival: at("uFestival"),
    dark: at("uDark"),
    time: at("uTime"),
    surge: at("uSurge"),
    still: at("uStatic"),
    rect: at("uRect"),
    unfold: at("uUnfold"),
  };
  const toFlow = {
    step: input("uStep"),
    time: input("uTime"),
    aspect: input("uAspect"),
    stroke: input("uStroke"),
    pressure: input("uPressure"),
    wind: input("uWind[0]"),
    scroll: input("uScroll"),
  };
  gl.useProgram(paint);
  gl.uniform1i(input("uLast"), 0);
  gl.useProgram(draw);
  gl.uniform1i(at("uFlow"), 0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const maps = [
    "uLow",
    "uHigh",
    "uStudy",
    "uStudyHigh",
    "uPaper",
    "uMonument",
    "uMonumentHigh",
    "uPaint",
  ].map((name, i) => {
    gl.activeTexture(gl.TEXTURE1 + i);
    gl.uniform1i(at(name), 1 + i);
    const map = createTexture(gl, i === 4);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    return map;
  });
  gl.activeTexture(gl.TEXTURE0);
  const air = breeze();
  let city: HTMLElement | null = null,
    arrival = 0;
  let mounted = false;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 1,
    height = 1;
  let x = 0.5,
    y = 0.5,
    targetX = 0.5,
    targetY = 0.5,
    life = 0;
  let frame = 0,
    elapsed = 0,
    previous = 0,
    lastMove = -5000,
    previousScroll = 0,
    surge = 0,
    windTime = 0;
  let loaded = false,
    disposed = false,
    sails = false,
    inIntro = false,
    dark = false,
    visit = false,
    reset = true;
  function schedule() {
    if (!frame && loaded && !disposed && !document.hidden)
      frame = requestAnimationFrame(render);
  }
  function size() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(
      1.7,
      window.devicePixelRatio || 1,
      Math.sqrt(2190000 / Math.max(1, width * height)),
    );
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    reset = true;
    schedule();
  }
  function track(e: PointerEvent) {
    if (motion.matches || !width || !height) return;
    targetX = e.clientX / width;
    targetY = e.clientY / height;
    const now = performance.now();
    if (now - lastMove > 1200 || e.type === "pointerdown") {
      x = targetX;
      y = targetY;
    }
    life = e.pointerType === "touch" ? 240 : 1950;
    lastMove = now;
    schedule();
  }
  function leave() {
    life = 0;
    lastMove = Math.min(lastMove, performance.now() - 1750);
  }
  function wake() {
    reset = true;
    previous = 0;
    schedule();
  }
  function unmount() {
    city?.removeAttribute("data-lit");
    city = null;
    mounted = false;
  }
  function position(now: number) {
    const ctx = gl!;
    if (mounted && inIntro && !city?.isConnected) {
      city = document.querySelector<HTMLElement>("[data-emboss]");
      arrival = now;
    }
    if (!inIntro || !mounted || !city) {
      ctx.uniform4f(toWall.rect, -2, -2, 1, 1);
      return;
    }
    const rect = city.getBoundingClientRect();
    ctx.uniform4f(
      toWall.rect,
      rect.left / width,
      rect.top / height,
      Math.max(rect.width / width, 0.01),
      Math.max(rect.height / height, 0.01),
    );
    ctx.uniform1f(
      toWall.unfold,
      motion.matches ? 1 : Math.min(1, 0.23 + (now - arrival) / 1090),
    );
    if (!city.hasAttribute("data-lit")) city.setAttribute("data-lit", "");
  }
  function render(now: number) {
    frame = 0;
    if (!loaded || disposed || document.hidden || !width || !height) return;
    const still = motion.matches;
    const atRest = now - lastMove > life + 1300;
    const scroll = still ? 0 : Math.max(0, window.scrollY / height) * 0.25;
    const drift = scroll - previousScroll;
    // The wall can pause completely between impressions. The input field is
    // advanced using actual time even on low refresh or overloaded devices.
    if (
      !reset &&
      !still &&
      !drift &&
      Math.abs(surge) < 0.002 &&
      now - previous < (atRest ? (elapsed - windTime > 1.3 ? 72 : 31) : 14)
    ) {
      schedule();
      return;
    }
    const seconds = previous
      ? Math.min(0.15, Math.max(0.001, (now - previous) / 1000))
      : 1 / 60;
    elapsed += seconds;
    previous = now;
    previousScroll = scroll;
    const wind = air.sample(
      elapsed,
      width / height,
      sails,
      inIntro && scroll < 0.1,
      atRest && !still,
    );
    const idle = wind[2] || wind[5] || wind[8];
    if (idle) windTime = elapsed;
    const kick = Math.min(1, (Math.abs(drift) / seconds) * 1.35);
    if (
      !reset &&
      atRest &&
      !idle &&
      elapsed - windTime > 1.75 &&
      surge < 0.002 &&
      !drift
    ) {
      schedule();
      return;
    }
    surge = reset
      ? 0
      : surge +
        (kick - surge) * (1 - Math.exp(-seconds * (kick > surge ? 14 : 4)));
    const step = seconds * 60;
    const oldX = x,
      oldY = y;
    x += (targetX - x) * (1 - 0.6 ** step);
    y += (targetY - y) * (1 - 0.6 ** step);
    const force =
      still || !life
        ? 0
        : Math.min(1, Math.max(0, (life - now + lastMove) / 240));
    const ctx = gl!;

    // First pass: move the previous stroke with the plaster and accumulate
    // velocity, speed and pressure into the opposite offscreen framebuffer.
    ctx.useProgram(paint);
    ctx.disable(ctx.DEPTH_TEST);
    ctx.bindVertexArray(null);
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, next.buffer);
    ctx.bindTexture(ctx.TEXTURE_2D, last.texture);
    ctx.viewport(0, 0, fieldSize, fieldSize);
    ctx.uniform1f(toFlow.aspect, width / height);
    ctx.uniform1f(toFlow.step, step);
    ctx.uniform1f(toFlow.time, elapsed);
    ctx.uniform1f(toFlow.scroll, reset ? 2 : drift);
    ctx.uniform4f(toFlow.stroke, oldX, oldY, x, y);
    ctx.uniform1f(toFlow.pressure, force);
    ctx.uniform3fv(toFlow.wind, wind);
    ctx.drawArrays(ctx.TRIANGLES, 0, 3);
    [next, last] = [last, next];

    // Second pass: project the displaced surface and blend the light bakes.
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, null);
    ctx.useProgram(draw);
    ctx.bindTexture(ctx.TEXTURE_2D, last.texture);
    ctx.bindVertexArray(grid.mesh);
    ctx.viewport(0, 0, canvas.width, canvas.height);
    ctx.enable(ctx.DEPTH_TEST);
    ctx.clearDepth(1);
    ctx.clearColor(0, 0, 0, 0);
    ctx.clear(ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT);
    ctx.uniform2f(toWall.view, width, height);
    position(now);
    ctx.uniform1f(toWall.scroll, scroll);
    ctx.uniform1f(toWall.time, elapsed);
    ctx.uniform1f(toWall.festival, Number(sails));
    ctx.uniform1f(toWall.dark, Number(dark));
    ctx.uniform1f(toWall.gallery, Number(visit));
    ctx.uniform1f(toWall.still, Number(still));
    ctx.uniform1f(toWall.intro, inIntro ? Math.max(0, 1 - scroll * 4) : 0);
    ctx.uniform1f(toWall.surge, surge);
    ctx.drawElements(ctx.TRIANGLES, grid.count, ctx.UNSIGNED_SHORT, 0);
    reset = false;
    if (!still) schedule();
  }
  const observer = new ResizeObserver(size);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("pointermove", track, { passive: true });
  window.addEventListener("pointerdown", track, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
  motion.addEventListener("change", wake);
  size();
  return {
    use(images: HTMLImageElement[], festival: boolean) {
      if (disposed || images.length < 5) return;
      // Bind a complete one-pixel sampler even off the front page.
      unmount();
      mounted = images.length === maps.length;
      maps.forEach((handle, i) => {
        const image = images[i];
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.bindTexture(gl.TEXTURE_2D, handle);
        if (image)
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA8,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            image,
          );
        else
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA8,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
          );
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      gl.activeTexture(gl.TEXTURE0);
      sails = festival;
      loaded = true;
      air.reset();
      wake();
    },
    theme(night: boolean, home: boolean, gallery: boolean) {
      dark = night;
      inIntro = home;
      visit = gallery;
      if (!home) unmount();
      air.reset();
      wake();
    },
    dispose() {
      disposed = true;
      unmount();
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
      window.removeEventListener("blur", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
      gl.deleteVertexArray(grid.mesh);
      gl.deleteBuffer(grid.points);
      gl.deleteBuffer(grid.triangles);
      for (const map of maps) gl.deleteTexture(map);
      for (const pass of [last, next]) {
        gl.deleteFramebuffer(pass.buffer);
        gl.deleteTexture(pass.texture);
      }
      gl.deleteProgram(draw);
      gl.deleteProgram(paint);
    },
  };
}
