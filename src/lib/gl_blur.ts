// WebGL Gaussian blur for canvas sources.
// Draws the source (with extra margins) to a WebGL texture, applies a separable
// Gaussian blur (horizontal -> default framebuffer vertical), and then copies
// the result back to the destination 2D canvas context.

type GLBundle = {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  program: WebGLProgram;
  quad: WebGLBuffer;
  vaoExt?: OES_vertex_array_object | null;
  loc: {
    a_pos: number;
    a_uv: number;
    u_tex: WebGLUniformLocation | null;
    u_dir: WebGLUniformLocation | null;
    u_texel: WebGLUniformLocation | null;
    u_srcScale: WebGLUniformLocation | null;
    u_srcOffset: WebGLUniformLocation | null;
    u_radius: WebGLUniformLocation | null;
    u_w0: WebGLUniformLocation | null;
    u_w: WebGLUniformLocation | null;
    u_o: WebGLUniformLocation | null;
  };
  fbo: WebGLFramebuffer;
  texA: WebGLTexture; // intermediate
  texSrc: WebGLTexture;
};

const MAX_RADIUS = 96; // up to 193 taps (center + 96 pairs)

let bundle: GLBundle | null = null;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh) || "";
    gl.deleteShader(sh);
    throw new Error("Shader compile failed: " + info);
  }
  return sh;
}

function link(gl: WebGLRenderingContext, vs: WebGLShader, fs: WebGLShader) {
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || "";
    gl.deleteProgram(prog);
    throw new Error("Program link failed: " + info);
  }
  return prog;
}

function init(width: number, height: number): GLBundle | null {
  try {
    if (bundle && bundle.canvas.width === width && bundle.canvas.height === height) return bundle;
    // Create a new canvas/context if size changed or first time
    const cvs = document.createElement("canvas");
    cvs.width = width;
    cvs.height = height;
    const gl = (cvs.getContext("webgl", { premultipliedAlpha: false, alpha: true }) ||
      cvs.getContext("experimental-webgl", { premultipliedAlpha: false, alpha: true })) as WebGLRenderingContext | null;
    if (!gl) return null;

    const vsSrc = `
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      varying vec2 v_uv;
      void main(){
        v_uv = a_uv;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision mediump float;
      varying vec2 v_uv;
      uniform sampler2D u_tex;
      uniform vec2 u_dir;      // 1,0 for X, 0,1 for Y (direction in UV space)
      uniform vec2 u_texel;    // 1/width, 1/height of SOURCE texture
      uniform vec2 u_srcScale; // scale to map dest uv -> src uv
      uniform vec2 u_srcOffset;// offset to map dest uv -> src uv
      uniform int u_radius;
      uniform float u_w0;
      uniform float u_w[${MAX_RADIUS}];
      uniform float u_o[${MAX_RADIUS}];
      vec4 sampleSrc(vec2 uv){
        // Invert Y to match 2D Canvas coordinate system
        return texture2D(u_tex, vec2(uv.x, 1.0 - uv.y));
      }
      void main(){
        vec2 base = v_uv * u_srcScale + u_srcOffset;
        vec4 c = sampleSrc(base) * u_w0;
        for(int i=1;i<=${MAX_RADIUS};i++){
          if(i>u_radius) break;
          vec2 d = u_dir * u_texel * u_o[i-1];
          c += sampleSrc(base + d) * u_w[i-1];
          c += sampleSrc(base - d) * u_w[i-1];
        }
        gl_FragColor = c;
      }
    `;
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = link(gl, vs, fs);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    const a_pos = gl.getAttribLocation(prog, "a_pos");
    const a_uv = gl.getAttribLocation(prog, "a_uv");
    const loc = {
      a_pos,
      a_uv,
      u_tex: gl.getUniformLocation(prog, "u_tex"),
      u_dir: gl.getUniformLocation(prog, "u_dir"),
      u_texel: gl.getUniformLocation(prog, "u_texel"),
      u_srcScale: gl.getUniformLocation(prog, "u_srcScale"),
      u_srcOffset: gl.getUniformLocation(prog, "u_srcOffset"),
      u_radius: gl.getUniformLocation(prog, "u_radius"),
      u_w0: gl.getUniformLocation(prog, "u_w0"),
      u_w: gl.getUniformLocation(prog, "u_w"),
      u_o: gl.getUniformLocation(prog, "u_o"),
    };

    const quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    // pos(x,y), uv(u,v) for two triangles
    const verts = new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
      -1,  1, 0, 1,
       1, -1, 1, 0,
       1,  1, 1, 1,
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const vaoExt = gl.getExtension("OES_vertex_array_object");

    const fbo = gl.createFramebuffer()!;
    const texA = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const texSrc = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texSrc);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    bundle = { gl, canvas: cvs, program: prog, quad, vaoExt, loc, fbo, texA, texSrc };
    return bundle;
  } catch {
    return null;
  }
}

function gaussianWeights(radiusPx: number) {
  // Allow very large blur radii by spreading taps across the target radius
  const target = Math.max(0, radiusPx);
  if (target < 0.5) {
    return { r: 0, w0: 1, w: [] as number[], o: [] as number[] };
  }
  const r = Math.max(1, Math.min(MAX_RADIUS, Math.ceil(target)));
  const sigma = Math.max(0.5, target / 3); // radius ≈ 3*sigma
  const step = Math.max(1, target / r); // distance in px between neighbor taps
  const w: number[] = [];
  const o: number[] = [];
  let sum = 1.0; // center
  for (let i = 1; i <= r; i++) {
    const d = i * step;
    const wi = Math.exp(-(d * d) / (2 * sigma * sigma));
    w.push(wi);
    o.push(d);
    sum += 2 * wi;
  }
  const w0 = 1 / sum;
  const norm = 1 / sum;
  return { r, w0, w: w.map((v) => v * norm), o };
}

export function gpuBlurToCanvas(
  destCtx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  blurPx: number,
  srcToDestScale: number,
  srcOffset: number,
): boolean {
  if (blurPx <= 0.5) {
    destCtx.drawImage(src, -srcOffset, -srcOffset, src.width, src.height);
    return true;
  }
  const width = destCtx.canvas.width;
  const height = destCtx.canvas.height;
  const b = init(width, height);
  if (!b) return false;
  const { gl, canvas, program, quad, loc, fbo, texA, texSrc } = b;
  gl.viewport(0, 0, width, height);
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(loc.a_pos);
  gl.vertexAttribPointer(loc.a_pos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(loc.a_uv);
  gl.vertexAttribPointer(loc.a_uv, 2, gl.FLOAT, false, 16, 8);

  // Upload source canvas as texture
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texSrc);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  } catch {
    return false;
  }
  gl.uniform1i(loc.u_tex, 0);

  // Uniforms common to both passes
  const texel = 1 / src.width; // offSize is src.width==src.height
  gl.uniform2f(loc.u_texel, texel, texel);
  // Map dest UV -> src UV
  const scale = srcToDestScale; // resolution/offSize
  const offset = srcOffset / src.width; // extra/offSize
  gl.uniform2f(loc.u_srcScale, scale, scale);
  gl.uniform2f(loc.u_srcOffset, offset, offset);

  // Build weights
  const { r, w0, w, o } = gaussianWeights(blurPx);
  gl.uniform1i(loc.u_radius, r);
  gl.uniform1f(loc.u_w0, w0);
  // pad arrays to MAX_RADIUS length
  const wPad = new Float32Array(MAX_RADIUS);
  const oPad = new Float32Array(MAX_RADIUS);
  for (let i = 0; i < r; i++) { wPad[i] = w[i]; oPad[i] = o[i]; }
  gl.uniform1fv(loc.u_w, wPad);
  gl.uniform1fv(loc.u_o, oPad);

  // Pass 1: horizontal -> FBO(texA)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texA, 0);
  gl.uniform2f(loc.u_dir, 1, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  // Pass 2: vertical -> default framebuffer
  gl.bindTexture(gl.TEXTURE_2D, texA);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.uniform2f(loc.u_dir, 0, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  // Copy result back to 2D canvas
  destCtx.drawImage(canvas, 0, 0, width, height);
  return true;
}
