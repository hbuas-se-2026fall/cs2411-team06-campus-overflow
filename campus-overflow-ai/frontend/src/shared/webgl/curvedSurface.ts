/**
 * 3D 流动鎏金绸缎曲面 WebGL 引擎（高性能版，用于 AI 回答卡、游客邀请展卡与三甲冠军领奖台）：
 * 使用 36×20 实体三角形曲面网格在 GPU 中实时计算多谐波 3D 起伏与解析法线，
 * 配合离屏停帧、零每帧堆分配与 DPR=1.0 软光渲染，呈现顺滑丝绸波纹。
 */

import {
  createShaderProgram,
  getWebGLContext,
  mountCanvasLoop,
  type RgbTuple,
} from "./engine";
import { buildWavePlaneUvGrid, fillCameraMatrices } from "./mesh3d";

const SILK_VERT = `
attribute vec2 a_uv;
uniform mat4 u_mvp;
uniform mat3 u_normMat;
uniform mediump float u_time;
uniform vec2 u_mouse;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_crest;

float silkZ(vec2 p, float t) {
  float w1 = sin(p.x * 2.1 + p.y * 1.4 - t * 0.95) * 0.24;
  float w2 = cos(p.x * 1.5 - p.y * 2.3 + t * 0.75) * 0.16;
  float w3 = sin((p.x + p.y) * 3.1 + t * 0.6) * 0.06;
  float d = length(p - u_mouse * 1.6);
  float ripple = cos(d * 4.4 - t * 2.2) * 0.11 * exp(-d * 0.65);
  return w1 + w2 + w3 + ripple;
}

void main() {
  vec2 p = (a_uv - 0.5) * vec2(4.4, 2.4);
  float eps = 0.04;
  float h = silkZ(p, u_time);
  float hx = silkZ(p + vec2(eps, 0.0), u_time);
  float hy = silkZ(p + vec2(0.0, eps), u_time);

  vec3 pos = vec3(p.x, p.y, h);
  vec3 rawNorm = normalize(vec3(h - hx, h - hy, eps * 1.35));
  gl_Position = u_mvp * vec4(pos, 1.0);
  v_norm = normalize(u_normMat * rawNorm);
  v_uv = a_uv;
  v_crest = h;
}
`;

const SILK_FRAG = `
precision mediump float;
uniform vec3 u_base;
uniform vec3 u_warm;
uniform vec3 u_accent;
uniform mediump float u_time;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_crest;

void main() {
  vec3 N = normalize(v_norm);
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L1 = normalize(vec3(0.65, 0.72, 0.85));
  vec3 L2 = normalize(vec3(-0.7, -0.45, 0.6));
  vec3 H1 = normalize(L1 + V);

  float diff = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float spec = pow(max(dot(N, H1), 0.0), 22.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.0);

  float isoline = smoothstep(0.92, 0.995, abs(sin(v_crest * 26.0 + u_time * 0.55)));
  float filament = smoothstep(0.95, 0.998, abs(sin((v_uv.x * 16.0 + v_uv.y * 10.0) + v_crest * 4.5)));

  vec3 col = mix(u_base, u_warm, 0.45 + 0.55 * diff);
  col = mix(col, u_accent, clamp(fresnel * 0.46 + diff2 * 0.22 + isoline * 0.28 + filament * 0.16, 0.0, 0.72));
  col += vec3(1.0, 0.97, 0.92) * spec * 0.55;

  float alpha = clamp(0.18 + spec * 0.36 + fresnel * 0.34 + isoline * 0.24 + filament * 0.12, 0.0, 0.58);
  // 宽卡片会露出投影网格的边缘，让曲面平滑过渡到卡片底色。
  vec2 edge = min(v_uv, 1.0 - v_uv);
  alpha *= smoothstep(0.0, 0.16, min(edge.x, edge.y));
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export function mountCurvedSilkSurface(
  canvas: HTMLCanvasElement,
  options: {
    baseColor: RgbTuple;
    warmColor: RgbTuple;
    accentColor: RgbTuple;
  },
): () => void {
  const gl = getWebGLContext(canvas, false);
  if (!gl) return () => {};

  const prog = createShaderProgram(gl, SILK_VERT, SILK_FRAG);
  if (!prog) return () => {};

  const grid = buildWavePlaneUvGrid(36, 20);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
  const count = grid.length / 2;

  const locUv = gl.getAttribLocation(prog, "a_uv");
  const uMvp = gl.getUniformLocation(prog, "u_mvp");
  const uNormMat = gl.getUniformLocation(prog, "u_normMat");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uMouse = gl.getUniformLocation(prog, "u_mouse");
  const uBase = gl.getUniformLocation(prog, "u_base");
  const uWarm = gl.getUniformLocation(prog, "u_warm");
  const uAccent = gl.getUniformLocation(prog, "u_accent");

  // 静态色彩与顶点布局仅绑定一次
  gl.useProgram(prog);
  gl.uniform3fv(uBase, options.baseColor);
  gl.uniform3fv(uWarm, options.warmColor);
  gl.uniform3fv(uAccent, options.accentColor);
  gl.enableVertexAttribArray(locUv);
  gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const mvp = new Float32Array(16);
  const normalMat = new Float32Array(9);

  let targetX = 0.25;
  let targetY = 0.1;
  let curX = targetX;
  let curY = targetY;
  let width = 1;
  let height = 1;
  let rectLeft = 0;
  let rectTop = 0;
  let rectWidth = 1;
  let rectHeight = 1;
  const start = performance.now();

  const updateRect = () => {
    const rect = canvas.getBoundingClientRect();
    rectLeft = rect.left;
    rectTop = rect.top;
    rectWidth = Math.max(1, rect.width);
    rectHeight = Math.max(1, rect.height);
  };

  const resize = () => {
    updateRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.0);
    width = Math.max(1, Math.round(rectWidth * dpr));
    height = Math.max(1, Math.round(rectHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  };

  const onPointerEnter = () => {
    updateRect();
  };

  const onPointerMove = (event: PointerEvent) => {
    targetX = Math.max(-1, Math.min(1, ((event.clientX - rectLeft) / rectWidth - 0.5) * 2));
    targetY = Math.max(-1, Math.min(1, (0.5 - (event.clientY - rectTop) / rectHeight) * 2));
  };

  const draw = (now: number, reduced: boolean) => {
    curX += (targetX - curX) * 0.07;
    curY += (targetY - curY) * 0.07;
    const t = reduced ? 5.6 : (now - start) * 0.001;
    const aspect = width / Math.max(height, 1);
    fillCameraMatrices({
      aspect,
      rotX: -0.28 + curY * 0.12,
      rotY: curX * 0.14,
      rotZ: 0.04 * Math.sin(t * 0.2),
      offsetX: 0,
      offsetY: 0,
      camZ: 2.35,
    }, mvp, normalMat);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(uMvp, false, mvp);
    gl.uniformMatrix3fv(uNormMat, false, normalMat);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, curX, curY);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  };

  const stopDrawing = mountCanvasLoop(canvas, 36, resize, draw);
  const host = canvas.parentElement ?? canvas;
  host.addEventListener("pointerenter", onPointerEnter, { passive: true });
  host.addEventListener("pointermove", onPointerMove, { passive: true });

  return () => {
    stopDrawing();
    host.removeEventListener("pointerenter", onPointerEnter);
    host.removeEventListener("pointermove", onPointerMove);
    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
  };
}
