"use client";

import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

interface StringSeed {
  label: string;
  freq: number;
  colorClass: string;
}

interface StringPhysics {
  x: number;
  y: number;
  vy: number;
  raf: number | null;
}

const STRINGS: StringSeed[] = [
  { label: "CAMPUS", freq: 196.0, colorClass: "text-highlight" },
  { label: "VERIFY", freq: 246.94, colorClass: "text-night-ink" },
  { label: "GOVERN", freq: 293.66, colorClass: "text-pop-orange" },
  { label: "ANSWER", freq: 392.0, colorClass: "text-brand" },
];

const REST_Y = 12;

/**
 * 互动信号弦：鼠标扫过时弦线向指针弯曲，松手后按弹簧曲线回弹；
 * 点击弦线可解锁 Web Audio 拨弦声，后续扫过时自动发声。全部程序化 SVG + Web Audio，无外部素材。
 */
export function SignalStrings() {
  const pathRefs = useRef<Array<SVGPathElement | null>>([]);
  const physicsRef = useRef<StringPhysics[]>(
    STRINGS.map(() => ({ x: 0.5, y: REST_Y, vy: 0, raf: null })),
  );
  const audioRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const physics = physicsRef.current;
    return () => {
      for (const item of physics) {
        if (item.raf !== null) cancelAnimationFrame(item.raf);
      }
      const context = audioRef.current;
      audioRef.current = null;
      if (context) void context.close().catch(() => undefined);
    };
  }, []);

  const reduceMotion = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const drawString = (index: number) => {
    const path = pathRefs.current[index];
    const point = physicsRef.current[index];
    if (!path || !point) return;
    const controlX = (point.x * 800).toFixed(1);
    const controlY = point.y.toFixed(1);
    path.setAttribute("d", `M 0 12 Q ${controlX} ${controlY} 800 12`);
  };

  const settleString = (index: number) => {
    const point = physicsRef.current[index];
    if (!point) return;
    if (point.raf !== null) cancelAnimationFrame(point.raf);
    if (reduceMotion()) {
      point.raf = null;
      point.x = 0.5;
      point.y = REST_Y;
      point.vy = 0;
      drawString(index);
      return;
    }
    const tick = () => {
      point.vy += (REST_Y - point.y) * 0.24;
      point.vy *= 0.74;
      point.y += point.vy;
      point.x += (0.5 - point.x) * 0.28;
      drawString(index);
      if (
        Math.abs(point.y - REST_Y) > 0.04 ||
        Math.abs(point.vy) > 0.04 ||
        Math.abs(point.x - 0.5) > 0.002
      ) {
        point.raf = requestAnimationFrame(tick);
      } else {
        point.x = 0.5;
        point.y = REST_Y;
        point.vy = 0;
        drawString(index);
        point.raf = null;
      }
    };
    point.raf = requestAnimationFrame(tick);
  };

  const ensureAudio = (): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (audioRef.current) return audioRef.current;
    const extended = window as typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? extended.webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioRef.current = new Ctor();
      return audioRef.current;
    } catch {
      return null;
    }
  };

  const pluck = (index: number) => {
    const context = ensureAudio();
    if (!context || context.state !== "running") return;
    const frequency = STRINGS[index]?.freq ?? 220;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.985, now + 0.36);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.62);
  };

  const unlockAndPluck = (index: number) => {
    const context = ensureAudio();
    if (!context) return;
    if (context.state === "suspended") {
      void context
        .resume()
        .then(() => pluck(index))
        .catch(() => undefined);
    } else {
      pluck(index);
    }
  };

  const handlePointerMove =
    (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "touch" || reduceMotion()) return;
      const point = physicsRef.current[index];
      if (!point) return;
      if (point.raf !== null) {
        cancelAnimationFrame(point.raf);
        point.raf = null;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      point.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const normalizedY = (event.clientY - rect.top) / rect.height;
      point.y = Math.min(34, Math.max(-10, normalizedY * 24));
      point.vy = 0;
      drawString(index);
    };

  const handlePointerEnter = (index: number) => {
    const context = audioRef.current;
    if (context?.state === "running") pluck(index);
  };

  const handlePointerLeave = (index: number) => {
    settleString(index);
  };

  const triggerSpring = (index: number) => {
    if (reduceMotion()) return;
    const point = physicsRef.current[index];
    if (!point) return;
    point.vy = -12;
    settleString(index);
  };

  const handlePointerDown =
    (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      unlockAndPluck(index);
      if (reduceMotion()) return;
      const point = physicsRef.current[index];
      if (!point) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width > 0) point.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      triggerSpring(index);
    };

  // 指针点击已在 pointerdown 处理；仅响应键盘 Enter/空格触发的 click（detail 为 0）
  const handleKeyboardActivate =
    (index: number) => (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (event.detail !== 0) return;
      unlockAndPluck(index);
      triggerSpring(index);
    };

  return (
    <section
      aria-label="互动信号弦"
      className="co-scroll-reveal relative overflow-hidden rounded-[12px] border-[3px] border-ink bg-night p-5 text-night-ink shadow-[8px_8px_0_var(--color-ink)] sm:p-6"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-highlight" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="co-kicker text-highlight">Signal Strings / 互动信号弦</p>
          <p className="mt-1 max-w-[52ch] text-[13px] font-bold leading-relaxed text-night-muted">
            鼠标扫过弦线会弯曲并回弹。点击任意弦线解锁声音，之后扫过会自动拨响。
          </p>
        </div>
        <span className="co-sticker rotate-[2deg] bg-pop-orange text-white">Web Audio</span>
      </div>

      <div className="mt-5 flex flex-col gap-1.5">
        {STRINGS.map((string, index) => (
          <button
            key={string.label}
            type="button"
            aria-label={`拨动第 ${index + 1} 根信号弦`}
            onPointerMove={handlePointerMove(index)}
            onPointerEnter={() => handlePointerEnter(index)}
            onPointerLeave={() => handlePointerLeave(index)}
            onPointerCancel={() => handlePointerLeave(index)}
            onPointerDown={handlePointerDown(index)}
            onClick={handleKeyboardActivate(index)}
            className="co-focusable-dark group relative flex h-8 w-full cursor-pointer items-center gap-3 rounded-[4px] bg-transparent text-left"
          >
            <span className="co-kicker w-16 shrink-0 text-night-muted transition-colors duration-150 group-hover:text-highlight">
              {string.label}
            </span>
            <svg
              viewBox="0 0 800 24"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={`co-string-row pointer-events-none h-6 min-w-0 flex-1 overflow-visible ${string.colorClass}`}
            >
              <path
                ref={(element) => {
                  pathRefs.current[index] = element;
                }}
                d="M 0 12 Q 400 12 800 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <span className="hidden w-8 shrink-0 text-right font-mono text-[10px] text-night-muted sm:block">
              0{index + 1}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
