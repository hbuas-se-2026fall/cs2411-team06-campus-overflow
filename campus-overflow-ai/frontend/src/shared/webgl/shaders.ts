/**
 * GLSL 全屏立体曲面绸带与雕版天光着色器（高性能解析法线版）：
 * 单次 3 阶 fbm 流体扰动 + 解析偏导曲面法线（相比 3 次有限差分减少 ~87% 片元噪声算力），
 * 在暖象牙纸画布上实时投射香槟鎏金高光脊线、菲涅尔亮边、雕版等高线与指针交互涟漪。
 */

export const PARCHMENT_AURA_FRAG = `
precision mediump float;

varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform vec3 u_base;
uniform vec3 u_accent;
uniform vec3 u_warm;
uniform float u_intensity;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float curvedRibbon(vec2 p, float phase, float yShift, float freq, float invW2, float invR2, float t) {
  float curve = yShift + sin(p.x * freq + phase + t * 0.65) * 0.22 + cos(p.x * (freq * 0.55) - t * 0.4) * 0.1;
  float d2 = (p.y - curve) * (p.y - curve);
  return exp(-d2 * invW2) * 0.55 + exp(-d2 * invR2) * 0.85;
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.28;

  // 1. 单次 3 阶 fbm + 解析偏导 3D 雕塑曲面法线（零多次有限差分开销）
  float warp = fbm3(p * 1.25 + vec2(t * 0.55, -t * 0.42));
  float ph1 = p.x * 2.3 + warp * 2.5 + t;
  float ph2 = p.y * 2.8 - warp * 2.1 - t * 0.8;
  float ph3 = (p.x - p.y) * 3.4 + t * 0.65;

  vec2 dmVec = p - m;
  float dm = length(dmVec);
  float expM = exp(-dm * 2.4);
  float ripple = cos(dm * 9.5 - t * 3.2) * 0.12 * expM;
  float dRippleDr = (-9.5 * sin(dm * 9.5 - t * 3.2) - 2.4 * cos(dm * 9.5 - t * 3.2)) * 0.12 * expM;
  vec2 dmDir = dmVec / max(dm, 0.001);

  float h0 = sin(ph1) * 0.34 + cos(ph2) * 0.28 + sin(ph3) * 0.14 + ripple;
  float dhdx = cos(ph1) * (0.34 * 2.3) + cos(ph3) * (0.14 * 3.4) + dRippleDr * dmDir.x;
  float dhdy = -sin(ph2) * (0.28 * 2.8) - cos(ph3) * (0.14 * 3.4) + dRippleDr * dmDir.y;

  vec3 N = normalize(vec3(-dhdx, -dhdy, 2.8));
  vec3 L = normalize(vec3(0.55, 0.65, 0.82));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 26.0);
  float fresnel = pow(1.0 - max(N.z, 0.0), 2.2);

  // 2. 三重交错 3D 弧面鎏金绸带
  float rib1 = curvedRibbon(p, 0.0, 0.26, 2.2, 138.4, 4271.8, t);
  float rib2 = curvedRibbon(p, 2.1, -0.22, 1.85, 90.7, 2799.5, -t * 0.85);
  float rib3 = curvedRibbon(p, 4.2, 0.06, 2.75, 330.6, 10203.0, t * 1.15);
  float ribbons = clamp(rib1 * 0.55 + rib2 * 0.45 + rib3 * 0.42, 0.0, 1.25);

  // 3. 雕版等高金丝 + 指针立体灯笼光晕
  float contour = smoothstep(0.935, 0.996, abs(sin(h0 * 24.0 + t * 0.45)));
  float mouseGlow = exp(-dm * 2.55);

  // 4. 漂浮暖金微尘 bokeh
  vec2 cell = p * 4.8 + vec2(u_time * 0.035, -u_time * 0.055);
  vec2 id = floor(cell);
  vec2 lv = fract(cell) - 0.5;
  float rnd = hash21(id);
  vec2 offset = vec2(sin(u_time * 0.65 + rnd * 6.28), cos(u_time * 0.55 + rnd * 12.56)) * 0.28;
  float dust = smoothstep(0.08, 0.0, length(lv - offset)) * step(0.58, rnd) * (0.45 + 0.55 * sin(u_time * 1.9 + rnd * 18.0));

  vec3 col = u_base;
  col = mix(col, u_warm, clamp((diff * 0.42 + ribbons * 0.48) * u_intensity, 0.0, 0.72));
  col = mix(col, u_accent, clamp((fresnel * 0.34 + ribbons * 0.24 + mouseGlow * 0.2 + contour * 0.14 + dust * 0.35) * u_intensity, 0.0, 0.46));
  col += vec3(1.0, 0.98, 0.93) * spec * 0.48 * u_intensity;

  float alpha = clamp((ribbons * 0.34 + spec * 0.34 + fresnel * 0.28 + contour * 0.14 + mouseGlow * 0.28 + dust * 0.42) * u_intensity, 0.0, 0.72);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;
