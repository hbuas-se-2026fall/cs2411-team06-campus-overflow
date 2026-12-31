/**
 * 轻量级 WebGL2/WebGL1 着色器运行时（零外部依赖，高性能优化版）：
 * - 运行时从 document.documentElement 的 CSS 语义变量读色（零硬编码色值，严守 DESIGN.md 与 C-04）；
 * - 统一提供 IntersectionObserver + visibilitychange 真停帧控制（离屏/切后台时 0 RAF 回调）；
 * - 缓存节点包围盒避免 pointermove 触发布局回流，静态 uniform 仅挂载上传一次，并按场景限制 DPR 与帧率。
 */

export type RgbTuple = [number, number, number];

const FULLSCREEN_VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export function parseCssColorToRgb(varName: string, fallback: RgbTuple): RgbTuple {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  if (raw.startsWith("#")) {
    const hex = raw.slice(1);
    if (hex.length === 6) {
      const n = Number.parseInt(hex, 16);
      if (!Number.isNaN(n)) {
        return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
      }
    } else if (hex.length === 3) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      if (!Number.isNaN(r + g + b)) return [r / 255, g / 255, b / 255];
    }
  }
  const rgbMatch = raw.match(/rgba?\(\s*(\d+)\s*[,\s]\s*(\d+)\s*[,\s]\s*(\d+)/);
  if (rgbMatch) {
    return [Number(rgbMatch[1]) / 255, Number(rgbMatch[2]) / 255, Number(rgbMatch[3]) / 255];
  }
  return fallback;
}

export function getWebGLContext(
  canvas: HTMLCanvasElement,
  depth = false,
): WebGLRenderingContext | null {
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return null;
  }
  try {
    const opts: WebGLContextAttributes = {
      alpha: true,
      antialias: depth,
      depth,
      premultipliedAlpha: true,
      powerPreference: "default",
      preserveDrawingBuffer: false,
    };
    return (
      (canvas.getContext("webgl2", opts) as WebGLRenderingContext | null) ??
      canvas.getContext("webgl", opts)
    );
  } catch {
    return null;
  }
}

export function createShaderProgram(
  gl: WebGLRenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram | null {
  const compile = (type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vert = compile(gl.VERTEX_SHADER, vertexSource);
  const frag = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/** 离屏 + 切后台真停帧调度器：仅当画布位于视口且页面可见时才调度 RAF。 */
export function createVisibilityController(
  target: Element,
  onVisibilityChange: (active: boolean) => void,
): { isActive: () => boolean; dispose: () => void } {
  let intersecting = true;
  let visible = typeof document === "undefined" ? true : !document.hidden;
  let active = intersecting && visible;

  const sync = () => {
    const next = intersecting && visible;
    if (next !== active) {
      active = next;
      onVisibilityChange(active);
    }
  };

  const onDocVisibility = () => {
    visible = !document.hidden;
    sync();
  };

  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        intersecting = entry.isIntersecting;
        sync();
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(target);
  }
  document.addEventListener("visibilitychange", onDocVisibility);

  return {
    isActive: () => active,
    dispose: () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", onDocVisibility);
    },
  };
}

/** 动画按帧率上限运行。静态画布只在首次显示、尺寸或系统偏好变化时补绘。 */
export function mountCanvasLoop(
  canvas: HTMLCanvasElement,
  fps: number,
  resize: () => void,
  draw: (now: number, reduced: boolean) => void,
): () => void {
  const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const interval = 1000 / Math.max(fps, 1);
  let reduced = motion?.matches ?? false;
  let pending: number | null = null;
  let lastDraw = -Infinity;
  let dirty = true;
  let disposed = false;

  function schedule() {
    if (disposed || pending !== null || !visibility.isActive() || (reduced && !dirty)) return;
    pending = window.requestAnimationFrame(frame);
  }

  function frame(now: number) {
    pending = null;
    if (disposed || !visibility.isActive()) return;
    if (dirty || now - lastDraw >= interval) {
      dirty = false;
      lastDraw = now;
      draw(now, reduced);
    }
    if (!reduced) schedule();
  }

  function cancel() {
    if (pending !== null) window.cancelAnimationFrame(pending);
    pending = null;
  }

  function onMotionChange() {
    reduced = motion?.matches ?? false;
    dirty = true;
    schedule();
  }

  function onResize() {
    if (disposed) return;
    const { width, height } = canvas;
    resize();
    // 修改绘图缓冲区尺寸会清空画布，离屏时保留补绘请求。
    if (width !== canvas.width || height !== canvas.height) dirty = true;
    schedule();
  }

  const visibility = createVisibilityController(canvas, (active) => {
    if (active) schedule();
    else cancel();
  });
  motion?.addEventListener?.("change", onMotionChange);
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
  observer?.observe(canvas);
  onResize();

  return () => {
    disposed = true;
    cancel();
    visibility.dispose();
    observer?.disconnect();
    motion?.removeEventListener?.("change", onMotionChange);
  };
}

export interface FullscreenShaderOptions {
  baseColor: RgbTuple;
  accentColor: RgbTuple;
  warmColor: RgbTuple;
  intensity?: number;
  listenWindowPointer?: boolean;
  /** 氛围背景最大渲染缩放比（默认 0.75，大幅降低片元数量且经双线性放大更柔和） */
  dprCap?: number;
  /** 目标帧率上限（默认 30fps，释放主线程与合成器预算） */
  targetFps?: number;
}

/** 挂载全画布 GLSL 片元着色器，返回卸载清理函数。 */
export function mountFullscreenShader(
  canvas: HTMLCanvasElement,
  fragmentSource: string,
  options: FullscreenShaderOptions,
): () => void {
  const gl = getWebGLContext(canvas, false);
  if (!gl) return () => {};

  const program = createShaderProgram(gl, FULLSCREEN_VERT, fragmentSource);
  if (!program) return () => {};

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const locPos = gl.getAttribLocation(program, "a_pos");
  const uTime = gl.getUniformLocation(program, "u_time");
  const uRes = gl.getUniformLocation(program, "u_res");
  const uMouse = gl.getUniformLocation(program, "u_mouse");
  const uBase = gl.getUniformLocation(program, "u_base");
  const uAccent = gl.getUniformLocation(program, "u_accent");
  const uWarm = gl.getUniformLocation(program, "u_warm");
  const uIntensity = gl.getUniformLocation(program, "u_intensity");

  // 静态色彩与强度 uniform 仅上传一次，避免每帧重复设置
  gl.useProgram(program);
  gl.uniform3fv(uBase, options.baseColor);
  gl.uniform3fv(uAccent, options.accentColor);
  gl.uniform3fv(uWarm, options.warmColor);
  gl.uniform1f(uIntensity, options.intensity ?? 1.0);
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

  let targetX = 0.68;
  let targetY = 0.34;
  let curX = targetX;
  let curY = targetY;
  let width = 1;
  let height = 1;
  let rectLeft = 0;
  let rectTop = 0;
  let rectWidth = 1;
  let rectHeight = 1;
  const dprCap = options.dprCap ?? 0.75;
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
    const scale = Math.min(window.devicePixelRatio || 1, dprCap);
    width = Math.max(1, Math.round(rectWidth * scale));
    height = Math.max(1, Math.round(rectHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform2f(uRes, width, height);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (options.listenWindowPointer) {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      targetX = Math.min(1, Math.max(0, event.clientX / vw));
      targetY = Math.min(1, Math.max(0, 1 - event.clientY / vh));
      return;
    }
    targetX = Math.min(1, Math.max(0, (event.clientX - rectLeft) / rectWidth));
    targetY = Math.min(1, Math.max(0, 1 - (event.clientY - rectTop) / rectHeight));
  };

  const draw = (now: number, reduced: boolean) => {
    curX += (targetX - curX) * 0.08;
    curY += (targetY - curY) * 0.08;
    const elapsed = reduced ? 12.4 : (now - start) * 0.001;

    gl.useProgram(program);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, curX, curY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const stopDrawing = mountCanvasLoop(canvas, options.targetFps ?? 30, resize, draw);

  const pointerTarget: EventTarget = options.listenWindowPointer ? window : canvas.parentElement ?? canvas;
  pointerTarget.addEventListener("pointermove", onPointerMove as EventListener, { passive: true });

  return () => {
    stopDrawing();
    pointerTarget.removeEventListener("pointermove", onPointerMove as EventListener);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
