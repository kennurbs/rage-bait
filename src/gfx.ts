// WebGL2 pixel renderer. Draw code works in VW units (960x540) on a 480x270 canvas, so one art pixel is PX = 2 units;
// CSS scales the canvas by a whole number with black bars (resize()), never smoothed.
// One shader and one vertex format, shared with the Rust renderer (render.rs): x, y (VW units), u, v, r, g, b, a, mode.
// Multisampling softens the few off-grid edges (scaled or rotated sprites) the way canvas did; on-grid art is unaffected.
//   mode 0: flat colour   1: text texture   2: frame texture (a cutscene's 3D frame)
//   10 + n: atlas layer n (u, v in texels)   100 + rpx: dithered darkness around a light of rpx art pixels
//   (u, v = the art pixel inside the light's box, S = 2 * rpx + 2 wide)
import { VH, VW } from './constants';

export const PX = 2;
export const LW = VW / PX;
export const LH = VH / PX;
export const ATLAS = 2048;
export const STRIDE = 9;
export const FONT = '"BoldPixels", ui-monospace, monospace';

const VS = `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_uv;
layout(location = 2) in vec4 a_col;
layout(location = 3) in float a_mode;
uniform vec4 u_view;
uniform vec3 u_zoom;
out vec2 v_uv;
out vec4 v_col;
flat out int v_mode;
void main() {
  vec2 p = a_pos;
  if (u_view.x > 0.5) p.x = 960.0 - p.x;
  if (u_view.y > 0.5) p.y = 540.0 - p.y;
  p += u_view.zw;
  p = p * u_zoom.x + u_zoom.yz;
  gl_Position = vec4(p.x / 480.0 - 1.0, 1.0 - p.y / 270.0, 0.0, 1.0);
  v_uv = a_uv;
  v_col = a_col;
  v_mode = int(a_mode + 0.5);
}`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray u_atlas;
uniform sampler2D u_text;
uniform sampler2D u_frame;
in vec2 v_uv;
in vec4 v_col;
flat in int v_mode;
out vec4 o;
const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
void main() {
  vec4 c;
  if (v_mode == 0) c = v_col;
  else if (v_mode == 1) c = texture(u_text, v_uv / vec2(textureSize(u_text, 0))) * v_col;
  else if (v_mode == 2) c = texture(u_frame, v_uv / vec2(textureSize(u_frame, 0))) * v_col;
  else if (v_mode < 100) c = texture(u_atlas, vec3(v_uv / ${ATLAS}.0, float(v_mode - 10))) * v_col;
  else {
    float r = float(v_mode - 100);
    vec2 q = floor(v_uv);
    float f = (length(q - (r + 1.0)) - r * 0.55) / (r * 0.45);
    int i = (int(q.y) & 3) * 4 + (int(q.x) & 3);
    if (f <= (B[i] + 0.5) / 16.0) discard;
    c = v_col;
  }
  if (c.a <= 0.0) discard;
  o = c;
}`;

export interface AtlasEntry {
  layer: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

type RGBA = [number, number, number, number];
const COLORS = new Map<string, RGBA>();
export function rgba(col: string): RGBA {
  let c = COLORS.get(col);
  if (c) return c;
  if (col[0] === '#') {
    let s = col.slice(1);
    if (s.length === 3) s = [...s].map((ch) => ch + ch).join('');
    c = [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255, 1];
  } else {
    const m = /rgba?\(([^)]+)\)/.exec(col);
    const v = m ? m[1].split(',').map(Number) : [255, 0, 255];
    c = [v[0] / 255, v[1] / 255, v[2] / 255, v.length > 3 ? v[3] : 1];
  }
  COLORS.set(col, c);
  return c;
}

export const sn = (v: number): number => Math.round(v / PX) * PX; // snap to the art-pixel grid
const fsz = (size: number): number => (size <= 28 ? 32 : size <= 60 ? 64 : 96);

interface TextEntry {
  x: number;
  y: number;
  w: number;
  h: number;
  base: number;
  adv: number;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader compile failed');
  return sh;
}

export class Gfx {
  readonly cv: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
  alpha = 1;
  private uView: WebGLUniformLocation;
  private uZoom: WebGLUniformLocation;
  private buf = new Float32Array(STRIDE * 6 * 8192);
  private n = 0;
  private vbo: WebGLBuffer;
  private m = [1, 0, 0, 1, 0, 0]; // the transform, as ctx.setTransform(a, b, c, d, e, f)
  private stack: Array<{ m: number[]; alpha: number }> = [];
  private layers = 0;
  private frameSize = [0, 0];
  // text runs are drawn with the real font into a scratch canvas, then uploaded: same pixels as fillText on screen
  private mctx: CanvasRenderingContext2D;
  private texts = new Map<string, TextEntry>();
  private shelf = { x: 0, y: 0, h: 0 };
  private widths = new Map<string, number>();
  private scratch = document.createElement('canvas');

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    cv.width = LW;
    cv.height = LH;
    const gl = cv.getContext('webgl2', { alpha: false, antialias: true, depth: false, stencil: false, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 is required');
    this.gl = gl;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'program link failed');
    gl.useProgram(prog);
    this.uView = gl.getUniformLocation(prog, 'u_view')!;
    gl.uniform4f(this.uView, 0, 0, 0, 0);
    this.uZoom = gl.getUniformLocation(prog, 'u_zoom')!;
    gl.uniform3f(this.uZoom, 1, 0, 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_atlas'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_text'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_frame'), 2);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    const st = STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, st, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, st, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, st, 32);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, LW, LH);

    const tex = (unit: number, target: number): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, t);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    // each texture stays bound to its own unit
    tex(0, gl.TEXTURE_2D_ARRAY);
    tex(1, gl.TEXTURE_2D);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    tex(2, gl.TEXTURE_2D);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.mctx = document.createElement('canvas').getContext('2d')!;
  }

  // the atlas: a texture array of ATLAS x ATLAS layers; art is uploaded once (see art.ts)
  allocAtlas(layers: number): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, ATLAS, ATLAS, layers);
    this.layers = layers;
  }
  upload(e: AtlasEntry, src: TexImageSource): void {
    const gl = this.gl;
    if (e.layer >= this.layers) throw new Error('atlas is full');
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, e.x, e.y, e.layer, e.w, e.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }

  // whole-number CSS scale; touch screens in landscape keep a gutter each side for the on-screen buttons
  resize(touchShown: boolean): void {
    const dpr = window.devicePixelRatio || 1;
    const gutter = touchShown && innerWidth > innerHeight ? 2 * 180 : 0;
    const k = Math.max(1, Math.floor(Math.min(((innerWidth - gutter) * dpr) / LW, (innerHeight * dpr) / LH)));
    this.cv.style.width = (LW * k) / dpr + 'px';
    this.cv.style.height = (LH * k) / dpr + 'px';
  }

  begin(): void {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack.length = 0;
    this.alpha = 1;
  }

  flush(): void {
    if (!this.n) return;
    const gl = this.gl;
    const data = this.buf.subarray(0, this.n * STRIDE);
    this.upload_(data);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
    this.n = 0;
  }

  // fresh storage for every batch (bufferData, not bufferSubData): overwriting the buffer the last draw used makes
  // the driver wait for that draw, several times a frame
  private upload_(data: Float32Array): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
  }

  // vertices built elsewhere (the Rust renderer), drawn in order with everything else, under the level's view
  verts(v: Float32Array, mirror = false, flip = false, sx = 0, sy = 0): void {
    if (!v.length) return;
    this.flush();
    const gl = this.gl;
    gl.uniform4f(this.uView, mirror ? 1 : 0, flip ? 1 : 0, sx, sy);
    this.upload_(v);
    gl.drawArrays(gl.TRIANGLES, 0, v.length / STRIDE);
    gl.uniform4f(this.uView, 0, 0, 0, 0);
  }

  // a camera zoom on everything drawn from here on (TS and Rust alike): screen = p * s + (ox, oy). zoom() resets it
  zoom(s = 1, ox = 0, oy = 0): void {
    this.flush();
    this.gl.uniform3f(this.uZoom, s, ox, oy);
  }

  // ---- canvas-like state
  save(): void {
    this.stack.push({ m: this.m.slice(), alpha: this.alpha });
  }
  restore(): void {
    const s = this.stack.pop();
    if (s) {
      this.m = s.m;
      this.alpha = s.alpha;
    }
  }
  translate(x: number, y: number): void {
    const m = this.m;
    m[4] += x * m[0] + y * m[2];
    m[5] += x * m[1] + y * m[3];
  }
  scale(x: number, y: number): void {
    const m = this.m;
    m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y;
  }
  rotate(a: number): void {
    const m = this.m, c = Math.cos(a), s = Math.sin(a), [a0, b0, c0, d0] = m;
    m[0] = a0 * c + c0 * s; m[1] = b0 * c + d0 * s; m[2] = c0 * c - a0 * s; m[3] = d0 * c - b0 * s;
  }
  clip(x: number, y: number, w: number, h: number): void {
    this.flush();
    const gl = this.gl;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.round(x / PX), Math.round(LH - (y + h) / PX), Math.round(w / PX), Math.round(h / PX));
  }
  unclip(): void {
    this.flush();
    this.gl.disable(this.gl.SCISSOR_TEST);
  }

  // one quad, corners (x0, y0)-(x1, y1) in local units, uv (u0, v0)-(u1, v1)
  private quad(x0: number, y0: number, x1: number, y1: number, u0: number, v0: number, u1: number, v1: number, c: RGBA, a: number, mode: number): void {
    if (this.n + 6 > this.buf.length / STRIDE) {
      const nb = new Float32Array(this.buf.length * 2);
      nb.set(this.buf);
      this.buf = nb;
    }
    const [ma, mb, mc, md, me, mf] = this.m;
    const b = this.buf, al = c[3] * a;
    let o = this.n * STRIDE;
    const v = (x: number, y: number, u: number, w: number): void => {
      b[o] = ma * x + mc * y + me; b[o + 1] = mb * x + md * y + mf; b[o + 2] = u; b[o + 3] = w;
      b[o + 4] = c[0]; b[o + 5] = c[1]; b[o + 6] = c[2]; b[o + 7] = al; b[o + 8] = mode;
      o += STRIDE;
    };
    v(x0, y0, u0, v0); v(x1, y0, u1, v0); v(x1, y1, u1, v1);
    v(x0, y0, u0, v0); v(x1, y1, u1, v1); v(x0, y1, u0, v1);
    this.n += 6;
  }

  // ctx.fillRect
  fill(x: number, y: number, w: number, h: number, col: string): void {
    if (this.alpha <= 0) return;
    this.quad(x, y, x + w, y + h, 0, 0, 0, 0, rgba(col), this.alpha, 0);
  }
  // a rect snapped to whole art pixels, never thinner than one
  R(x: number, y: number, w: number, h: number, col: string): void {
    const x0 = sn(x), y0 = sn(y), x1 = Math.max(x0 + PX, sn(x + w)), y1 = Math.max(y0 + PX, sn(y + h));
    this.fill(x0, y0, x1 - x0, y1 - y0, col);
  }
  // a rect in art pixels, relative to the current transform (for sprites drawn around an origin)
  r(x: number, y: number, w: number, h: number, col: string): void {
    this.fill(x * PX, y * PX, w * PX, h * PX, col);
  }
  // ctx.drawImage from an atlas entry: source rect (sx, sy, sw, sh) in the entry's pixels
  image(e: AtlasEntry, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void {
    if (this.alpha <= 0) return;
    this.quad(dx, dy, dx + dw, dy + dh, e.x + sx, e.y + sy, e.x + sx + sw, e.y + sy + sh, [1, 1, 1, 1], this.alpha, 10 + e.layer);
  }
  // a repeating texture over a rect, its texels PX units wide, anchored at (ax, ay) (ctx pattern fills)
  pattern(e: AtlasEntry, x: number, y: number, w: number, h: number, ax: number, ay: number): void {
    const tw = e.w * PX, th = e.h * PX;
    const ox = x - ((((x - ax) % tw) + tw) % tw), oy = y - ((((y - ay) % th) + th) % th);
    for (let ty = oy; ty < y + h; ty += th) {
      for (let tx = ox; tx < x + w; tx += tw) {
        const x0 = Math.max(x, tx), y0 = Math.max(y, ty), x1 = Math.min(x + w, tx + tw), y1 = Math.min(y + h, ty + th);
        if (x1 <= x0 || y1 <= y0) continue;
        this.quad(x0, y0, x1, y1, e.x + (x0 - tx) / PX, e.y + (y0 - ty) / PX, e.x + (x1 - tx) / PX, e.y + (y1 - ty) / PX, [1, 1, 1, 1], this.alpha, 10 + e.layer);
      }
    }
  }
  // darkness around a light: an S x S art-pixel box at (x, y), dithered in the shader
  dark(x: number, y: number, rpx: number, col: string): void {
    const S = rpx * 2 + 2;
    this.quad(x, y, x + S * PX, y + S * PX, 0, 0, S, S, rgba(col), this.alpha, 100 + rpx);
  }
  // a full-screen frame from another canvas (a cutscene's 3D render)
  frame(src: HTMLCanvasElement): void {
    this.flush();
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    if (this.frameSize[0] !== src.width || this.frameSize[1] !== src.height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      this.frameSize = [src.width, src.height];
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    this.quad(0, 0, VW, VH, 0, 0, src.width, src.height, [1, 1, 1, 1], this.alpha, 2);
  }

  // ---- text: BoldPixels at its native 16px or whole multiples of it
  measure(str: string, s: number): number {
    const key = s + '|' + str;
    let w = this.widths.get(key);
    if (w === undefined) {
      this.mctx.font = `${s}px ${FONT}`;
      w = this.mctx.measureText(str).width;
      this.widths.set(key, w);
    }
    return w;
  }
  text(str: string, x: number, y: number, size: number, color = '#e8dcc0', align: 'left' | 'center' | 'right' = 'center', _weight?: unknown, outline?: string | null): number {
    str = String(str).replace(/✕/g, '×');
    const s = fsz(size);
    const w = this.measure(str, s);
    const lx = sn(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), by = sn(y + s / 4);
    if (this.alpha <= 0 || !str) return w;
    const run = (col: string, ol: string | null, dx: number, dy: number): void => {
      const e = this.textRun(str, s, col, ol), x = lx + dx - e.x0 * PX, y = by + dy - e.base * PX;
      this.quad(x, y, x + e.w * PX, y + e.h * PX, e.x, e.y, e.x + e.w, e.y + e.h, [1, 1, 1, 1], this.alpha, 1);
    };
    // fading outlined text: canvas blends each outline copy and then the fill on their own, so the outline shows
    // through; opaque, one cached run with both is the same picture
    if (outline && this.alpha < 1) {
      for (const [dx, dy] of [[-PX, 0], [PX, 0], [0, -PX], [0, PX]]) run(outline, null, dx, dy);
      run(color, null, 0, 0);
    } else run(color, outline || null, 0, 0);
    return w;
  }
  // forget cached text (after the font loads)
  resetText(): void {
    this.flush();
    this.texts.clear();
    this.widths.clear();
    this.shelf = { x: 0, y: 0, h: 0 };
  }
  private textRun(str: string, s: number, color: string, outline: string | null): TextEntry & { x0: number } {
    const key = `${s}|${color}|${outline}|${str}`;
    let e = this.texts.get(key);
    if (!e) {
      const px = s / PX, pad = 2;
      const w = Math.ceil(this.measure(str, s) / PX) + pad * 2, h = Math.ceil(px * 1.6) + pad * 2, base = pad + Math.ceil(px * 1.15);
      if (this.shelf.x + w > 1024) this.shelf = { x: 0, y: this.shelf.y + this.shelf.h, h: 0 };
      if (this.shelf.y + h > 1024) this.resetText();
      e = { x: this.shelf.x, y: this.shelf.y, w, h, base, adv: w };
      this.shelf.x += w;
      this.shelf.h = Math.max(this.shelf.h, h);
      const sc = this.scratch;
      sc.width = w;
      sc.height = h;
      const g = sc.getContext('2d')!;
      g.font = `${px}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      if (outline) {
        g.fillStyle = outline;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.fillText(str, pad + dx, base + dy);
      }
      g.fillStyle = color;
      g.fillText(str, pad, base);
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, e.x, e.y, gl.RGBA, gl.UNSIGNED_BYTE, sc);
      this.texts.set(key, e);
    }
    return { ...e, x0: 2 };
  }
}
