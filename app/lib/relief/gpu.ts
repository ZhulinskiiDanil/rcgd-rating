// A regular grid under a height field keeps silhouettes and grazing light independent
// of the size and density of the text in front of it.
export function surface(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  const columns = 268,
    rows = 182;
  const vertices = new Float32Array((columns + 1) * (rows + 1) * 2);
  const indices = new Uint16Array(columns * rows * 6);
  let k = 0;
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const n = y * (columns + 1) + x,
        below = n + columns + 1;
      vertices[2 * n] = x / columns;
      vertices[2 * n + 1] = y / rows;
      if (x === columns || y === rows) continue;
      indices.set([n, below, n + 1, n + 1, below, below + 1], k);
      k += 6;
    }
  }
  const points = gl.createBuffer(),
    triangles = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "aPoint");
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(at);
  gl.bindVertexArray(null);
  return { mesh, points, triangles, count: k };
}

export function assemble(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (import.meta.dev && !gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      console.warn(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.dev) console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export function createTexture(gl: WebGL2RenderingContext, repeat = false) {
  const handle = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, handle);
  const wrap = repeat ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return handle;
}

export const fieldSize = 256;
export function field(gl: WebGL2RenderingContext) {
  const texture = createTexture(gl);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    fieldSize,
    fieldSize,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  gl.clearColor(128 / 255, 128 / 255, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, buffer };
}
