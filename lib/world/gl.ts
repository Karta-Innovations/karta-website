/** A thin layer over WebGL 2: programs, meshes, textures. Nothing here knows what it draws. */

export type GL = WebGL2RenderingContext;
type Uniform = number | boolean | readonly number[] | Float32Array;

export type Program = {
  /** Whether the driver has finished compiling it. Using it sooner makes the page wait. */
  ready(): boolean;
  use(): void;
  set(values: Record<string, Uniform>): void;
  texture(name: string, unit: number, texture: WebGLTexture, target?: number): void;
};

export type Mesh = { draw(instances?: number): void; count: number };

export type Attributes = Record<string, { data: Float32Array; size: number; perInstance?: boolean }>;

const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n";

export function program(gl: GL, vertex: string, fragment: string, attributes: readonly string[]): Program {
  const handle = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("The graphics context is gone.");
    gl.shaderSource(shader, HEAD + source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
  }
  attributes.forEach((name, at) => gl.bindAttribLocation(handle, at, name));
  gl.linkProgram(handle);

  // Asking how it went makes the browser finish compiling, so it is put off until the program is first used.
  const places = new Map<string, { at: WebGLUniformLocation; type: number }>();
  let checked = false;
  const check = () => {
    checked = true;
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      const notes = gl.getAttachedShaders(handle)?.map((shader) => gl.getShaderInfoLog(shader));
      throw new Error([gl.getProgramInfoLog(handle), ...(notes ?? [])].filter(Boolean).join("\n"));
    }
    for (let n = 0; n < (gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) ?? 0); n++) {
      const info = gl.getActiveUniform(handle, n);
      const at = info && gl.getUniformLocation(handle, info.name);
      if (info && at) places.set(info.name.replace("[0]", ""), { at, type: info.type });
    }
  };

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  return {
    ready: () => !parallel || gl.isContextLost() || gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR),
    use() {
      if (!checked) check();
      gl.useProgram(handle);
    },
    set(values) {
      for (const [name, value] of Object.entries(values)) {
        const place = places.get(name);
        if (!place) continue;
        const { at, type } = place;
        const list = typeof value === "object" ? (value as Float32Array) : [Number(value)];
        if (type === gl.FLOAT) gl.uniform1fv(at, list);
        else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, list);
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, list);
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, list);
        else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, list);
        else gl.uniform1i(at, list[0]);
      }
    },
    texture(name, unit, texture, target = gl.TEXTURE_2D) {
      const place = places.get(name);
      if (!place) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, texture);
      gl.uniform1i(place.at, unit);
    },
  };
}

export const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/** Waits until the graphics card has done everything it was given so far, without holding up the page. */
export async function caughtUp(gl: GL) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  do await nextFrame();
  while (mark && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED);
  gl.deleteSync(mark);
}

/** Waits for programs to finish compiling. Asked any sooner, the page would stand still until the card had time to answer. */
export async function compiled(gl: GL, ...programs: Program[]) {
  do await caughtUp(gl);
  while (!programs.every((one) => one.ready()));
}

/** `order` is the order the shaders expect the attributes in, the same as given to `program`. */
export function mesh(gl: GL, order: readonly string[], attributes: Attributes, indices?: Uint16Array | Uint32Array, mode: number = gl.TRIANGLES): Mesh {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  let vertices = 0;
  order.forEach((name, at) => {
    const attribute = attributes[name];
    if (!attribute) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, attribute.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, attribute.size, gl.FLOAT, false, 0, 0);
    if (attribute.perInstance) gl.vertexAttribDivisor(at, 1);
    else vertices = attribute.data.length / attribute.size;
  });
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  const type = indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  const count = indices ? indices.length : vertices;
  return {
    count,
    draw(instances) {
      gl.bindVertexArray(array);
      if (indices && instances !== undefined) gl.drawElementsInstanced(mode, count, type, 0, instances);
      else if (indices) gl.drawElements(mode, count, type, 0);
      else if (instances !== undefined) gl.drawArraysInstanced(mode, 0, count, instances);
      else gl.drawArrays(mode, 0, count);
      gl.bindVertexArray(null);
    },
  };
}

/** One triangle that covers the whole canvas. */
export const screen = (gl: GL) => mesh(gl, ["corner"], { corner: { data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 } });

/** A picture as a texture, repeating or not, with its smaller copies made for distance. */
export function picture(gl: GL, source: TexImageSource, { repeat = false, format = gl.RGBA as number } = {}): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, format === gl.RED ? gl.R8 : gl.RGBA8, format, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  const edge = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}

export type ShadowMap = { texture: WebGLTexture; size: number; draw(paint: () => void): void };

/** Depth as the sun sees it, read back with the comparison done by the hardware. */
export function shadowMap(gl: GL, size: number): ShadowMap {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return {
    texture,
    size,
    draw(paint) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, size, size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      paint();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
}

export type Mirror = { texture(): WebGLTexture; draw(canvas: [number, number], paint: () => void): void };

/** A picture half the size of the canvas, for what water gives back. Clear where nothing was drawn. */
export function mirror(gl: GL): Mirror {
  const [buffer, depth] = [gl.createFramebuffer(), gl.createRenderbuffer()];
  const texture = gl.createTexture();
  let [width, height] = [0, 0];
  return {
    texture: () => texture,
    draw(canvas, paint) {
      const [w, h] = canvas.map((pixels) => Math.max(1, pixels >> 1));
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      if (w !== width || h !== height) {
        [width, height] = [w, h];
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      paint();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
}
