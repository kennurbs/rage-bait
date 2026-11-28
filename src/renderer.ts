import { C, FONT, P, SKINS, TILE, VH, VW } from './constants';
import { buildBgVerts, buildGameplayVerts } from './sim/bridge';
import type { Bubble, LevelRenderState, LevelRuntime, PlayerRenderInput } from './types';

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_uv;
layout(location = 2) in vec4 a_color;
layout(location = 3) in float a_mode;

uniform vec2 u_res;
uniform vec4 u_view;

out vec2 v_uv;
out vec4 v_color;
out float v_mode;

void main() {
  vec2 p = a_pos;
  if (u_view.x > 0.5) p.x = u_res.x - p.x;
  if (u_view.y > 0.5) p.y = u_res.y - p.y;
  p += u_view.zw;
  vec2 clip = (p / u_res) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
  v_color = a_color;
  v_mode = a_mode;
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec4 v_color;
in float v_mode;
out vec4 fragColor;

void main() {
  if (v_mode < 0.5) {
    fragColor = v_color;
  } else if (v_mode < 1.5) {
    float d = length(v_uv);
    float g = exp(-d * d * 3.8) * smoothstep(1.0, 0.0, d);
    fragColor = vec4(v_color.rgb, v_color.a * g);
  } else if (v_mode < 2.5) {
    float d = length(v_uv);
    float mask = smoothstep(0.55, 1.0, d);
    fragColor = vec4(v_color.rgb, v_color.a * mask);
  } else if (v_mode < 3.5) {
    float d = length(v_uv);
    float edge = max(fwidth(d), 0.01);
    float alpha = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
    if (alpha <= 0.001) discard;
    fragColor = vec4(v_color.rgb, v_color.a * alpha);
  } else {
    float d = length(v_uv);
    float edge = max(fwidth(d), 0.02);
    float band = smoothstep(0.74 - edge, 0.78 + edge, d) * (1.0 - smoothstep(0.98 - edge, 1.0 + edge, d));
    if (v_mode >= 9.5) {
      float phase = v_mode - 10.0;
      float ang = atan(v_uv.y, v_uv.x) / 6.2831853 + 0.5;
      band *= step(0.46, fract(ang * 10.0 + phase));
    }
    if (band <= 0.001) discard;
    fragColor = vec4(v_color.rgb, v_color.a * band);
  }
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || 'shader compile failed');
  }
  return sh;
}

export class GameRenderer {
  readonly kind: 'webgl2' | 'unavailable';
  readonly hud: CanvasRenderingContext2D;
  private readonly stage: HTMLElement;
  private readonly glCv: HTMLCanvasElement;
  private readonly hudCv: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext | null;
  private readonly vao: WebGLVertexArrayObject | null = null;
  private readonly vbo: WebGLBuffer | null = null;
  private readonly uRes: WebGLUniformLocation | null = null;
  private readonly uView: WebGLUniformLocation | null = null;
  private vboBytes = 0;
  private scale = 1;
  private lastFont = '';

  constructor() {
    this.stage = document.getElementById('stage') as HTMLElement;
    this.glCv = document.getElementById('game') as HTMLCanvasElement;
    this.hudCv = document.getElementById('hud') as HTMLCanvasElement;
    this.hud = this.hudCv.getContext('2d') as CanvasRenderingContext2D;

    const gl = this.glCv.getContext('webgl2', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.gl = gl;

    if (gl) {
      this.kind = 'webgl2';
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram()!;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || 'program link failed');
      }
      gl.useProgram(prog);
      this.uRes = gl.getUniformLocation(prog, 'u_res');
      this.uView = gl.getUniformLocation(prog, 'u_view');
      gl.uniform2f(this.uRes, VW, VH);

      this.vao = gl.createVertexArray();
      this.vbo = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      const stride = 9 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 32);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
    } else {
      this.kind = 'unavailable';
    }

    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.scale = Math.min(innerWidth / VW, innerHeight / VH) * 0.98;
    const cssW = Math.floor(VW * this.scale);
    const cssH = Math.floor(VH * this.scale);
    const pxW = Math.floor(cssW * dpr);
    const pxH = Math.floor(cssH * dpr);
    if (this.stage && this.stage.style) {
      this.stage.style.width = cssW + 'px';
      this.stage.style.height = cssH + 'px';
    }
    this.glCv.width = pxW;
    this.glCv.height = pxH;
    this.hudCv.width = pxW;
    this.hudCv.height = pxH;
    if (this.gl) this.gl.viewport(0, 0, pxW, pxH);
    this.hud.setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0);
  }

  beginFrame(): void {
    const dpr = window.devicePixelRatio || 1;
    this.hud.setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0);
    this.hud.clearRect(0, 0, VW, VH);
    this.lastFont = '';
  }

  private uploadAndDraw(verts: Float32Array, mirror: boolean, flip: boolean, shakeX: number, shakeY: number): void {
    const gl = this.gl;
    if (!gl) return;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (verts.byteLength > this.vboBytes) {
      this.vboBytes = Math.max(verts.byteLength, 65536 * 4);
      gl.bufferData(gl.ARRAY_BUFFER, this.vboBytes, gl.STREAM_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
    gl.uniform4f(this.uView, mirror ? 1 : 0, flip ? 1 : 0, shakeX, shakeY);
    gl.drawArrays(gl.TRIANGLES, 0, (verts.length / 9) | 0);
  }

  private drawUnavailable(): void {
    this.hud.fillStyle = C.bg1;
    this.hud.fillRect(0, 0, VW, VH);
    this.text('WebGL2 is required to play Master Baiter', VW / 2, VH / 2, 22, C.danger);
  }

  drawBgOnly(): void {
    if (this.gl) this.uploadAndDraw(buildBgVerts(), false, false, 0, 0);
    else this.drawUnavailable();
  }

  drawGameplayWorld(L: LevelRuntime): { sx: number; sy: number } {
    const sx = L.shakeT > 0 ? (Math.random() - 0.5) * L.shakeMag * TILE : 0;
    const sy = L.shakeT > 0 ? (Math.random() - 0.5) * L.shakeMag * TILE : 0;
    if (this.gl) this.uploadAndDraw(buildGameplayVerts(L), L.view.mirror, L.view.flip, sx, sy);
    else this.drawUnavailable();
    return { sx, sy };
  }

  text(
    str: string,
    x: number,
    y: number,
    size: number,
    color: string = C.text,
    align: CanvasTextAlign = 'center',
    weight = 'bold'
  ): void {
    const font = `${weight} ${size}px ${FONT}`;
    if (this.lastFont !== font) {
      this.hud.font = font;
      this.lastFont = font;
    }
    this.hud.fillStyle = color;
    this.hud.textAlign = align;
    this.hud.textBaseline = 'middle';
    this.hud.fillText(str, x, y);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const ctx = this.hud;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawPlayer2D(ctx: CanvasRenderingContext2D, p: PlayerRenderInput, L: LevelRenderState): void {
    if (p.dead || p.done) return;
    const cx = (p.x + p.w / 2) * TILE;
    const base = L.g > 0 ? (p.y + p.h) * TILE : p.y * TILE;
    const w = P.w * TILE * p.sx;
    const h = P.h * TILE * p.sy;
    const k = p.w / P.w;
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(k, L.g < 0 ? -k : k);
    const skin = SKINS[p.idx || 0];
    ctx.fillStyle = skin.dark;
    this.roundRect(-w / 2, -h, w, h, 5);
    ctx.fill();
    ctx.fillStyle = skin.main;
    this.roundRect(-w / 2 + 1.5, -h + 1.5, w - 3, h - 5, 4);
    ctx.fill();
    const look = p.face * 2.5;
    const ey = -h * 0.62;
    for (const ex of [-5, 5]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(ex + look * 0.6, ey, 3.6, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.eye;
      ctx.beginPath();
      ctx.arc(ex + look, ey + (L.invert ? -1 : 0.8), 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBubble(b: Bubble, L: LevelRuntime): void {
    const p = b.p || L.players[0];
    if (p.dead) return;
    const ctx = this.hud;
    const x = (p.x + p.w / 2) * TILE;
    const y = (L.g > 0 ? p.y - 0.9 : p.y + p.h + 0.9) * TILE - Math.min(b.t, 0.3) * 20 * L.g;
    const a = b.t > 1.1 ? Math.max(0, (1.4 - b.t) / 0.3) : 1;
    ctx.globalAlpha = a;
    const font = `bold 14px ${FONT}`;
    if (this.lastFont !== font) {
      ctx.font = font;
      this.lastFont = font;
    }
    if (b.w === undefined) b.w = ctx.measureText(b.str).width + 14;
    ctx.fillStyle = 'rgba(232,230,240,0.95)';
    this.roundRect(x - b.w / 2, y - 12, b.w, 24, 6);
    ctx.fill();
    this.text(b.str, x, y + 1, 14, C.bg1);
    ctx.globalAlpha = 1;
  }
}
