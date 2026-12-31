/**
 * 华丽 3D 实体曲面 × 浑天仪 WebGL2/WebGL1 引擎（启用 DEPTH_TEST）：
 * 1. 底部起伏流动的 3D 鎏金丝绸参数曲面（实时解析法线 + Blinn-Phong 高光 + 雕版等高金线）；
 * 2. 四层带厚度斜切倒角的 3D 实体金属浑天仪圆环（各向异性黄铜高光 + 菲涅尔赤陶边缘光 + 经纬刻度纹）；
 * 3. 中央旋转的 3D 切面鎏金晶核八面体（清脆镜面切面折光）；
 * 4. 360 颗景深发光星尘粒子 + 鼠标阻尼 3D 相机环绕。
 */

import {
  createShaderProgram,
  getWebGLContext,
  mountCanvasLoop,
  type RgbTuple,
} from "./engine";
import {
  appendBeveledTorus,
  appendFacetedCrystal,
  buildWavePlaneUvGrid,
  fillCameraMatrices,
} from "./mesh3d";

export type ArmillaryMode = "hero" | "observatory" | "fractured";

const SOLID_VERT = `
attribute vec3 a_pos;
attribute vec3 a_norm;
attribute vec2 a_uv;
uniform mat4 u_mvp;
uniform mat3 u_normMat;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_depth;
void main() {
  vec4 clip = u_mvp * vec4(a_pos, 1.0);
  gl_Position = clip;
  v_norm = normalize(u_normMat * a_norm);
  v_uv = a_uv;
  v_depth = clamp(1.0 - (clip.z / max(clip.w, 0.001)) * 0.42, 0.35, 1.0);
}
`;

const SOLID_FRAG = `
precision highp float;
uniform vec3 u_primary;
uniform vec3 u_highlight;
uniform vec3 u_night;
uniform float u_time;
uniform float u_glow;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_depth;

void main() {
  vec3 N = normalize(v_norm);
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L1 = normalize(vec3(0.62, 0.78, 0.75));
  vec3 L2 = normalize(vec3(-0.75, -0.35, 0.55));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 34.0);
  float spec2 = pow(max(dot(N, H2), 0.0), 18.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);

  // 环面雕刻刻度线与流光脉动
  float gradTick = smoothstep(0.86, 0.98, abs(sin(v_uv.x * 113.097)));
  float bandEdge = smoothstep(0.78, 0.98, abs(sin(v_uv.y * 6.28318)));
  float sweep = 0.5 + 0.5 * sin(v_uv.x * 12.566 - u_time * 1.45);

  vec3 baseMetal = mix(u_night * 1.45 + u_primary * 0.32, u_primary, 0.42 + 0.58 * diff1);
  baseMetal = mix(baseMetal, u_highlight, diff2 * 0.28 + gradTick * 0.22 + bandEdge * 0.26);
  vec3 col = baseMetal
    + u_highlight * (spec1 * 1.25 + fresnel * 0.72 + sweep * 0.14) * u_glow
    + u_primary * (spec2 * 0.65 + fresnel * 0.48) * u_glow;

  float alpha = clamp((0.86 + fresnel * 0.14) * v_depth, 0.0, 1.0);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const WAVE_VERT = `
attribute vec2 a_uv;
uniform mat4 u_mvp;
uniform mat3 u_normMat;
uniform float u_time;
uniform float u_speed;
uniform vec2 u_mouse;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_height;

float waveHeight(vec2 p, float t) {
  float h = sin(p.x * 2.4 + t * 1.15) * cos(p.y * 2.0 - t * 0.85) * 0.22;
  h += sin((p.x * 1.6 - p.y * 2.2) + t * 0.9) * 0.14;
  h += cos(length(p - u_mouse * 1.2) * 3.8 - t * 1.8) * 0.08 * exp(-length(p - u_mouse * 1.2) * 0.55);
  return h;
}

void main() {
  float t = u_time * u_speed;
  vec2 plane = (a_uv - 0.5) * vec2(4.2, 2.8);
  float eps = 0.04;
  float h = waveHeight(plane, t);
  float hx = waveHeight(plane + vec2(eps, 0.0), t);
  float hz = waveHeight(plane + vec2(0.0, eps), t);

  vec3 pos = vec3(plane.x, -0.78 + h, plane.y - 0.15);
  vec3 rawNorm = normalize(vec3(h - hx, eps * 1.4, h - hz));
  gl_Position = u_mvp * vec4(pos, 1.0);
  v_norm = normalize(u_normMat * rawNorm);
  v_uv = a_uv;
  v_height = h;
}
`;

const WAVE_FRAG = `
precision highp float;
uniform vec3 u_primary;
uniform vec3 u_highlight;
uniform vec3 u_night;
uniform float u_time;
uniform float u_glow;
varying vec3 v_norm;
varying vec2 v_uv;
varying float v_height;

void main() {
  vec3 N = normalize(v_norm);
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(0.45, 0.85, 0.65));
  vec3 H = normalize(L + V);

  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 28.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);

  // 曲面雕刻鎏金经纬流线 + 等高金丝
  float contour = smoothstep(0.92, 0.995, abs(sin(v_height * 34.0 + u_time * 0.7)));
  float silkLine = smoothstep(0.94, 0.995, abs(sin(v_uv.y * 52.0 + v_height * 6.0)));

  vec2 edge = abs(v_uv - 0.5) * 2.0;
  float vignette = smoothstep(1.0, 0.25, max(edge.x, edge.y));

  vec3 col = mix(u_night * 1.2, u_primary * 0.88, diff * 0.78 + 0.18);
  col = mix(col, u_highlight, clamp(spec * 0.92 + fresnel * 0.45 + contour * 0.42 + silkLine * 0.22, 0.0, 1.0));
  col *= (0.72 + 0.45 * u_glow);

  float alpha = vignette * clamp(0.24 + spec * 0.52 + fresnel * 0.34 + contour * 0.38 + silkLine * 0.2, 0.0, 0.78);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const PARTICLE_VERT = `
attribute vec3 a_pos;
attribute float a_seed;
uniform mat4 u_mvp;
uniform float u_time;
uniform float u_dpr;
uniform float u_speed;
varying float v_seed;
varying float v_twinkle;
void main() {
  float ang = u_time * (0.16 + a_seed * 0.24) * u_speed;
  float c = cos(ang);
  float s = sin(ang);
  vec3 p = vec3(
    a_pos.x * c - a_pos.z * s,
    a_pos.y + sin(u_time * 1.05 + a_seed * 16.0) * 0.08,
    a_pos.x * s + a_pos.z * c
  );
  vec4 clip = u_mvp * vec4(p, 1.0);
  gl_Position = clip;
  float dist = max(clip.w, 0.6);
  v_seed = a_seed;
  v_twinkle = 0.52 + 0.48 * sin(u_time * (2.4 + a_seed * 3.2) + a_seed * 25.0);
  gl_PointSize = clamp((3.8 + a_seed * 7.2) * u_dpr / dist, 1.8, 16.0);
}
`;

const PARTICLE_FRAG = `
precision mediump float;
uniform vec3 u_primary;
uniform vec3 u_highlight;
uniform float u_alpha;
varying float v_seed;
varying float v_twinkle;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float r = length(uv);
  if (r > 0.5) discard;
  float core = smoothstep(0.5, 0.02, r);
  float halo = core * core;
  float star = exp(-r * 8.0);
  vec3 col = mix(u_primary, u_highlight, v_seed) + u_highlight * star * 0.6;
  float a = (halo * 0.85 + star * 0.45) * v_twinkle * u_alpha;
  gl_FragColor = vec4(col * a, a);
}
`;

function buildSolidArmillaryGeometry(mode: ArmillaryMode): {
  solid: Float32Array;
  wave: Float32Array;
  particles: Float32Array;
} {
  const solidVerts: number[] = [];
  const gap = mode === "fractured" ? 6 : 0;

  // 4 层厚壁斜切 3D 鎏金浑天仪实体圆环（均衡细分密度，保持平滑金属倒角同时减少 ~35% 顶点数）
  appendBeveledTorus(solidVerts, {
    majorR: 1.08, tubeW: 0.036, tubeH: 0.015, segU: 64, segV: 10,
    tiltX: 0.36, tiltZ: 0.2, gapMod: gap,
  });
  appendBeveledTorus(solidVerts, {
    majorR: 0.88, tubeW: 0.032, tubeH: 0.013, segU: 56, segV: 10,
    tiltX: 1.16, tiltZ: -0.46, gapMod: mode === "fractured" ? 5 : 0,
  });
  appendBeveledTorus(solidVerts, {
    majorR: 0.68, tubeW: 0.026, tubeH: 0.012, segU: 48, segV: 8,
    tiltX: -0.82, tiltZ: 0.72, gapMod: gap,
  });
  appendBeveledTorus(solidVerts, {
    majorR: 0.48, tubeW: 0.02, tubeH: 0.01, segU: 40, segV: 8,
    tiltX: 0.54, tiltZ: -1.06, gapMod: 0,
  });

  // 中央 3D 切面鎏金晶核
  appendFacetedCrystal(
    solidVerts,
    mode === "observatory" ? 0.24 : mode === "fractured" ? 0.19 : 0.22,
  );

  // 底部 3D 流动鎏金丝绸参数曲面（34x22 网格，丝滑且降低顶点着色器负载）
  const wave = buildWavePlaneUvGrid(34, 22);

  // 280 颗 3D 螺旋星尘粒子
  const count = mode === "fractured" ? 200 : 280;
  const particles = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const u = ((i * 0.61803398875) % 1) * Math.PI * 2;
    const v = ((i * 1.32471795724) % 1) * 2 - 1;
    const band = i % 3 === 0 ? 1.22 : i % 3 === 1 ? 0.86 : 1.56;
    const r = band * (0.72 + 0.34 * ((i * 0.381966) % 1));
    const lat = Math.asin(Math.max(-0.92, Math.min(0.92, v * 0.72)));
    particles[i * 4] = Math.cos(lat) * Math.cos(u) * r;
    particles[i * 4 + 1] = Math.sin(lat) * r * (mode === "fractured" ? 0.58 : 0.82);
    particles[i * 4 + 2] = Math.cos(lat) * Math.sin(u) * r;
    particles[i * 4 + 3] = (i * 0.27182818) % 1;
  }

  return { solid: new Float32Array(solidVerts), wave, particles };
}

export interface ArmillaryOptions {
  mode: ArmillaryMode;
  primaryColor: RgbTuple;
  highlightColor: RgbTuple;
  nightColor: RgbTuple;
  active?: boolean;
  offsetX?: number;
}

/** 挂载 3D 实体曲面 × 浑天仪 × 鎏金丝绸波浪 WebGL 引擎。 */
export function mountArmillaryScene(
  canvas: HTMLCanvasElement,
  options: ArmillaryOptions,
): () => void {
  const gl = getWebGLContext(canvas, true);
  if (!gl) return () => {};

  const solidProg = createShaderProgram(gl, SOLID_VERT, SOLID_FRAG);
  const waveProg = createShaderProgram(gl, WAVE_VERT, WAVE_FRAG);
  const partProg = createShaderProgram(gl, PARTICLE_VERT, PARTICLE_FRAG);
  if (!solidProg || !waveProg || !partProg) {
    if (solidProg) gl.deleteProgram(solidProg);
    if (waveProg) gl.deleteProgram(waveProg);
    if (partProg) gl.deleteProgram(partProg);
    return () => {};
  }

  const { solid, wave, particles } = buildSolidArmillaryGeometry(options.mode);
  const solidBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, solidBuf);
  gl.bufferData(gl.ARRAY_BUFFER, solid, gl.STATIC_DRAW);

  const waveBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, waveBuf);
  gl.bufferData(gl.ARRAY_BUFFER, wave, gl.STATIC_DRAW);

  const partBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
  gl.bufferData(gl.ARRAY_BUFFER, particles, gl.STATIC_DRAW);

  const solidCount = solid.length / 8;
  const waveCount = wave.length / 2;
  const partCount = particles.length / 4;

  const sLoc = {
    pos: gl.getAttribLocation(solidProg, "a_pos"),
    norm: gl.getAttribLocation(solidProg, "a_norm"),
    uv: gl.getAttribLocation(solidProg, "a_uv"),
    mvp: gl.getUniformLocation(solidProg, "u_mvp"),
    normMat: gl.getUniformLocation(solidProg, "u_normMat"),
    primary: gl.getUniformLocation(solidProg, "u_primary"),
    highlight: gl.getUniformLocation(solidProg, "u_highlight"),
    night: gl.getUniformLocation(solidProg, "u_night"),
    time: gl.getUniformLocation(solidProg, "u_time"),
    glow: gl.getUniformLocation(solidProg, "u_glow"),
  };

  const wLoc = {
    uv: gl.getAttribLocation(waveProg, "a_uv"),
    mvp: gl.getUniformLocation(waveProg, "u_mvp"),
    normMat: gl.getUniformLocation(waveProg, "u_normMat"),
    time: gl.getUniformLocation(waveProg, "u_time"),
    speed: gl.getUniformLocation(waveProg, "u_speed"),
    mouse: gl.getUniformLocation(waveProg, "u_mouse"),
    primary: gl.getUniformLocation(waveProg, "u_primary"),
    highlight: gl.getUniformLocation(waveProg, "u_highlight"),
    night: gl.getUniformLocation(waveProg, "u_night"),
    glow: gl.getUniformLocation(waveProg, "u_glow"),
  };

  const pLoc = {
    pos: gl.getAttribLocation(partProg, "a_pos"),
    seed: gl.getAttribLocation(partProg, "a_seed"),
    mvp: gl.getUniformLocation(partProg, "u_mvp"),
    time: gl.getUniformLocation(partProg, "u_time"),
    dpr: gl.getUniformLocation(partProg, "u_dpr"),
    speed: gl.getUniformLocation(partProg, "u_speed"),
    primary: gl.getUniformLocation(partProg, "u_primary"),
    highlight: gl.getUniformLocation(partProg, "u_highlight"),
    alpha: gl.getUniformLocation(partProg, "u_alpha"),
  };

  // 静态色彩与恒定参数仅挂载上传一次，避免 60fps 重复设置
  const speed = options.active ? 1.85 : options.mode === "fractured" ? 0.65 : 1.0;
  const glow = options.active ? 1.35 : 1.08;
  const camZ = options.mode === "observatory" ? 2.95 : 3.1;
  gl.useProgram(waveProg);
  gl.uniform1f(wLoc.speed, speed);
  gl.uniform3fv(wLoc.primary, options.primaryColor);
  gl.uniform3fv(wLoc.highlight, options.highlightColor);
  gl.uniform3fv(wLoc.night, options.nightColor);
  gl.uniform1f(wLoc.glow, glow);
  gl.useProgram(solidProg);
  gl.uniform3fv(sLoc.primary, options.primaryColor);
  gl.uniform3fv(sLoc.highlight, options.highlightColor);
  gl.uniform3fv(sLoc.night, options.nightColor);
  gl.uniform1f(sLoc.glow, glow);
  gl.useProgram(partProg);
  gl.uniform1f(pLoc.speed, speed);
  gl.uniform3fv(pLoc.primary, options.primaryColor);
  gl.uniform3fv(pLoc.highlight, options.highlightColor);
  gl.uniform1f(pLoc.alpha, options.active ? 1.0 : 0.9);

  // 预分配复用矩阵缓冲，消除每帧 Float32Array GC 抖动
  const waveMvp = new Float32Array(16);
  const waveNorm = new Float32Array(9);
  const solidMvp = new Float32Array(16);
  const solidNorm = new Float32Array(9);

  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let dpr = 1;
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
    dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    width = Math.max(1, Math.round(rectWidth * dpr));
    height = Math.max(1, Math.round(rectHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(partProg);
    gl.uniform1f(pLoc.dpr, dpr);
  };

  const onPointerMove = (event: PointerEvent) => {
    targetX = Math.max(-1, Math.min(1, ((event.clientX - rectLeft) / rectWidth - 0.5) * 2));
    targetY = Math.max(-1, Math.min(1, ((event.clientY - rectTop) / rectHeight - 0.5) * 2));
  };

  const onPointerEnter = () => {
    updateRect();
  };

  const onPointerLeave = () => {
    targetX = 0;
    targetY = 0;
  };

  const draw = (now: number, reduced: boolean) => {
    curX += (targetX - curX) * 0.07;
    curY += (targetY - curY) * 0.07;
    const t = reduced ? 4.2 : (now - start) * 0.001;
    const aspect = width / Math.max(height, 1);

    fillCameraMatrices({
      aspect,
      rotX: 0.42 + curY * 0.14,
      rotY: curX * 0.22,
      rotZ: 0.04 * Math.sin(t * 0.25),
      offsetX: (options.offsetX ?? 0) * 0.5,
      offsetY: -0.05,
      camZ: camZ + 0.3,
    }, waveMvp, waveNorm);

    fillCameraMatrices({
      aspect,
      rotX: 0.32 + curY * 0.36 + Math.sin(t * 0.34 * speed) * 0.14,
      rotY: t * 0.28 * speed + curX * 0.48,
      rotZ: t * 0.08 * speed,
      offsetX: options.offsetX ?? 0,
      offsetY: 0.06,
      camZ,
    }, solidMvp, solidNorm);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);

    // 1. 底层 3D 起伏鎏金丝绸曲面
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(waveProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, waveBuf);
    gl.enableVertexAttribArray(wLoc.uv);
    gl.vertexAttribPointer(wLoc.uv, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(wLoc.mvp, false, waveMvp);
    gl.uniformMatrix3fv(wLoc.normMat, false, waveNorm);
    gl.uniform1f(wLoc.time, t);
    gl.uniform2f(wLoc.mouse, curX, curY);
    gl.drawArrays(gl.TRIANGLES, 0, waveCount);

    // 2. 主体 3D 实体金属浑天仪与切面晶核（真实深度遮挡）
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(solidProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, solidBuf);
    gl.enableVertexAttribArray(sLoc.pos);
    gl.vertexAttribPointer(sLoc.pos, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(sLoc.norm);
    gl.vertexAttribPointer(sLoc.norm, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(sLoc.uv);
    gl.vertexAttribPointer(sLoc.uv, 2, gl.FLOAT, false, 32, 24);
    gl.uniformMatrix4fv(sLoc.mvp, false, solidMvp);
    gl.uniformMatrix3fv(sLoc.normMat, false, solidNorm);
    gl.uniform1f(sLoc.time, t);
    gl.drawArrays(gl.TRIANGLES, 0, solidCount);

    // 3. 3D 叠加星尘 bokeh
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(partProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
    gl.enableVertexAttribArray(pLoc.pos);
    gl.vertexAttribPointer(pLoc.pos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(pLoc.seed);
    gl.vertexAttribPointer(pLoc.seed, 1, gl.FLOAT, false, 16, 12);
    gl.uniformMatrix4fv(pLoc.mvp, false, solidMvp);
    gl.uniform1f(pLoc.time, t);
    gl.drawArrays(gl.POINTS, 0, partCount);
    gl.depthMask(true);
  };

  const stopDrawing = mountCanvasLoop(canvas, 45, resize, draw);
  const host = canvas.parentElement ?? canvas;
  host.addEventListener("pointerenter", onPointerEnter, { passive: true });
  host.addEventListener("pointermove", onPointerMove, { passive: true });
  host.addEventListener("pointerleave", onPointerLeave, { passive: true });

  return () => {
    stopDrawing();
    host.removeEventListener("pointerenter", onPointerEnter);
    host.removeEventListener("pointermove", onPointerMove);
    host.removeEventListener("pointerleave", onPointerLeave);
    gl.deleteBuffer(solidBuf);
    gl.deleteBuffer(waveBuf);
    gl.deleteBuffer(partBuf);
    gl.deleteProgram(solidProg);
    gl.deleteProgram(waveProg);
    gl.deleteProgram(partProg);
  };
}
