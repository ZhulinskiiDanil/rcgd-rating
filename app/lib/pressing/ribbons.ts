import type { Level } from "#shared/types/domain";
import { assemble, createTexture } from "../relief/gpu";
import type { Upload } from "./covers";
import { Ribbon, clothStride, clothTriangles } from "./cloth";
import { numerals } from "./labels";
import type { Pose, camera } from "./layout";
import vertex from "./ribbon.vert?raw";
import fragment from "./ribbon.frag?raw";

type Camera = ReturnType<typeof camera>;
export function makeRibbons(
  gl: WebGL2RenderingContext,
  levels: Level[],
  upload: Upload,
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
  gl.activeTexture(gl.TEXTURE5);
  const letters = createTexture(gl);
  const cloth = new Map<number, Ribbon>();
  let visible: Ribbon[] = [];
  return {
    numbers() {
      upload(5, letters, numerals());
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
      const moving = flag.update(pose, cam, dt, reduced);
      if (flag.opacity < 0.01) return false;
      visible.push(flag);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, flag.vertices, gl.DYNAMIC_DRAW);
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
      gl.deleteTexture(letters);
      cloth.clear();
      visible = [];
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(elements);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
