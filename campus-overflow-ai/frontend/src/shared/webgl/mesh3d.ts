/**
 * 纯数学 3D 参数化实体曲面网格生成器（零外部依赖）：
 * 顶点格式统一为 interleaved Float32Array [px, py, pz, nx, ny, nz, u, v]（每顶点 8 float = 32 bytes），
 * 用于带真实法线光照、菲涅尔金属边缘与雕版纹样的 WebGL 三角形网格渲染。
 */

function rotateVec3(
  x: number,
  y: number,
  z: number,
  tiltX: number,
  tiltZ: number,
): [number, number, number] {
  const cx = Math.cos(tiltX);
  const sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ);
  const sz = Math.sin(tiltZ);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
}

function pushTri(
  out: number[],
  a: number[],
  b: number[],
  c: number[],
) {
  out.push(...a, ...b, ...c);
}

/**
 * 构建带斜切厚度的 3D 实体鎏金浑天仪圆环带（椭圆截面参数曲面 Torus Ribbon）。
 * `gapMod > 0` 时产生优雅的断裂残环（用于异常 / 404 舞台）。
 */
export function appendBeveledTorus(
  out: number[],
  params: {
    majorR: number;
    tubeW: number;
    tubeH: number;
    segU: number;
    segV: number;
    tiltX: number;
    tiltZ: number;
    gapMod?: number;
  },
): void {
  const { majorR, tubeW, tubeH, segU, segV, tiltX, tiltZ, gapMod = 0 } = params;

  const sample = (iu: number, iv: number): number[] => {
    const u = (iu / segU) * Math.PI * 2;
    const v = (iv / segV) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);

    const r = majorR + tubeW * cv;
    const px = r * cu;
    const py = r * su;
    const pz = tubeH * sv;

    // 椭圆截面法线
    const nr = cv / Math.max(tubeW, 0.001);
    const nz = sv / Math.max(tubeH, 0.001);
    const len = Math.hypot(nr, nz) || 1;
    const nrx = (nr / len) * cu;
    const nry = (nr / len) * su;
    const nrz = nz / len;

    const p = rotateVec3(px, py, pz, tiltX, tiltZ);
    const n = rotateVec3(nrx, nry, nrz, tiltX, tiltZ);
    return [p[0], p[1], p[2], n[0], n[1], n[2], iu / segU, iv / segV];
  };

  for (let iu = 0; iu < segU; iu += 1) {
    if (gapMod > 0 && iu % gapMod === 0) continue;
    for (let iv = 0; iv < segV; iv += 1) {
      const p00 = sample(iu, iv);
      const p10 = sample(iu + 1, iv);
      const p11 = sample(iu + 1, iv + 1);
      const p01 = sample(iu, iv + 1);
      pushTri(out, p00, p10, p11);
      pushTri(out, p00, p11, p01);
    }
  }
}

/** 构建带硬边切面法线的 3D 实体鎏金八面体晶核（产生清脆的宝石折光闪耀）。 */
export function appendFacetedCrystal(out: number[], radius: number): void {
  const top: [number, number, number] = [0, radius * 1.28, 0];
  const bot: [number, number, number] = [0, -radius * 1.28, 0];
  const ring: [number, number, number][] = [
    [radius, 0, 0],
    [0, 0, radius],
    [-radius, 0, 0],
    [0, 0, -radius],
  ];

  const emitFace = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    pushTri(
      out,
      [a[0], a[1], a[2], nx, ny, nz, 0.5, 0],
      [b[0], b[1], b[2], nx, ny, nz, 0, 1],
      [c[0], c[1], c[2], nx, ny, nz, 1, 1],
    );
  };

  for (let i = 0; i < 4; i += 1) {
    const curr = ring[i];
    const next = ring[(i + 1) % 4];
    emitFace(top, next, curr);
    emitFace(bot, curr, next);
  }
}

/**
 * 构建 3D 动态丝绸波浪曲面网格（每顶点 [u, v]，共 segX * segZ * 2 个三角形）。
 * 高度位移与解析法线在顶点着色器中按实时波形动态求导，呈现丝滑流动的 3D 立体曲面。
 */
export function buildWavePlaneUvGrid(segX: number, segZ: number): Float32Array {
  const out = new Float32Array(segX * segZ * 6 * 2);
  let ptr = 0;
  for (let ix = 0; ix < segX; ix += 1) {
    const u0 = ix / segX;
    const u1 = (ix + 1) / segX;
    for (let iz = 0; iz < segZ; iz += 1) {
      const v0 = iz / segZ;
      const v1 = (iz + 1) / segZ;
      // Tri 1
      out[ptr++] = u0; out[ptr++] = v0;
      out[ptr++] = u1; out[ptr++] = v0;
      out[ptr++] = u1; out[ptr++] = v1;
      // Tri 2
      out[ptr++] = u0; out[ptr++] = v0;
      out[ptr++] = u1; out[ptr++] = v1;
      out[ptr++] = u0; out[ptr++] = v1;
    }
  }
  return out;
}

/** 原地填充 3D 透视投影 × 旋转 × 平移 MVP 矩阵与 3x3 法线矩阵（零每帧堆分配）。 */
export function fillCameraMatrices(
  params: {
    aspect: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    offsetX: number;
    offsetY: number;
    camZ: number;
  },
  mvp: Float32Array,
  normalMat: Float32Array,
): void {
  const { aspect, rotX, rotY, rotZ, offsetX, offsetY, camZ } = params;
  const fov = (42 * Math.PI) / 180;
  const f = 1 / Math.tan(fov / 2);
  const near = 0.1;
  const far = 24;
  const nf = 1 / (near - far);

  const cx = Math.cos(rotX);
  const sx = Math.sin(rotX);
  const cy = Math.cos(rotY);
  const sy = Math.sin(rotY);
  const cz = Math.cos(rotZ);
  const sz = Math.sin(rotZ);

  const r00 = cz * cy;
  const r01 = cz * sy * sx - sz * cx;
  const r02 = cz * sy * cx + sz * sx;
  const r10 = sz * cy;
  const r11 = sz * sy * sx + cz * cx;
  const r12 = sz * sy * cx - cz * sx;
  const r20 = -sy;
  const r21 = cy * sx;
  const r22 = cy * cx;

  const p00 = f / Math.max(aspect, 0.35);
  const p11 = f;
  const p22 = (far + near) * nf;
  const p23 = 2 * far * near * nf;

  mvp[0] = p00 * r00; mvp[1] = p11 * r10; mvp[2] = p22 * r20; mvp[3] = -r20;
  mvp[4] = p00 * r01; mvp[5] = p11 * r11; mvp[6] = p22 * r21; mvp[7] = -r21;
  mvp[8] = p00 * r02; mvp[9] = p11 * r12; mvp[10] = p22 * r22; mvp[11] = -r22;
  mvp[12] = p00 * offsetX; mvp[13] = p11 * offsetY; mvp[14] = p22 * -camZ + p23; mvp[15] = camZ;

  normalMat[0] = r00; normalMat[1] = r10; normalMat[2] = r20;
  normalMat[3] = r01; normalMat[4] = r11; normalMat[5] = r21;
  normalMat[6] = r02; normalMat[7] = r12; normalMat[8] = r22;
}

/** 构建 3D 透视投影 × 旋转 × 平移 MVP 矩阵与纯旋转法线矩阵（3x3）。 */
export function buildCameraMatrices(params: {
  aspect: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  offsetX: number;
  offsetY: number;
  camZ: number;
}): { mvp: Float32Array; normalMat: Float32Array } {
  const mvp = new Float32Array(16);
  const normalMat = new Float32Array(9);
  fillCameraMatrices(params, mvp, normalMat);
  return { mvp, normalMat };
}
