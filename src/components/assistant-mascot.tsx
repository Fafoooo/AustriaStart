"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";

/**
 * The assistant mascot (from the team's sketch): the logo-red rounded tile with a black visor
 * band and two white eyes on the band's upper edge. No mouth: every emotion is in the eyes.
 */
export type Mood = "idle" | "happy" | "thinking" | "talking" | "confused" | "sleepy" | "surprised";

type EyeShape = { dx: number; dy: number; rx: number; ry: number; cover: number; tilt: number };

// cover = how far the black "smile" arc rises into the eye (0 = no arc, 1 = full smiling squint).
const EYES: Record<Mood, [EyeShape, EyeShape]> = {
  happy: [
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
  ],
  talking: [
    { dx: 0, dy: -0.4, rx: 3.4, ry: 4.1, cover: 1, tilt: 0 },
    { dx: 0, dy: -0.4, rx: 3.4, ry: 4.1, cover: 1, tilt: 0 },
  ],
  idle: [
    { dx: 0, dy: 0, rx: 2.9, ry: 3.7, cover: 0.35, tilt: 0 },
    { dx: 0, dy: 0, rx: 2.9, ry: 3.7, cover: 0.35, tilt: 0 },
  ],
  thinking: [
    { dx: 1.2, dy: -1.6, rx: 2.6, ry: 3.2, cover: 0.2, tilt: 0 },
    { dx: 1.2, dy: -1.6, rx: 2.6, ry: 3.2, cover: 0.2, tilt: 0 },
  ],
  confused: [
    { dx: 0, dy: -0.8, rx: 2.3, ry: 2.9, cover: 0.1, tilt: -12 },
    { dx: 0, dy: 0.6, rx: 2.0, ry: 2.4, cover: 0.1, tilt: 10 },
  ],
  sleepy: [
    { dx: 0, dy: 1.2, rx: 3.1, ry: 1.3, cover: 0.6, tilt: 0 },
    { dx: 0, dy: 1.2, rx: 3.1, ry: 1.3, cover: 0.6, tilt: 0 },
  ],
  surprised: [
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.8, cover: 0, tilt: 0 },
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.8, cover: 0, tilt: 0 },
  ],
};

// Proportions from the sketch: band across the middle third, eyes sitting on its top edge.
const BAND_Y = 14;
const BAND_H = 15;

const EYE_SCALE = 1.3;

function Eye({ cx, shape: raw, look, blink, id }: { cx: number; shape: EyeShape; look: { x: number; y: number }; blink: boolean; id: string }) {
  const shape = { ...raw, rx: raw.rx * EYE_SCALE, ry: raw.ry * EYE_SCALE };
  const x = cx + shape.dx + look.x;
  const y = BAND_Y + shape.dy + look.y;
  // The black arc is an ellipse below the eye's centre; raising it covers the lower half.
  const coverY = y + shape.ry * (2.4 - 1.05 * shape.cover);
  const eyeStyle: CSSProperties = { cx: x, cy: y, rx: shape.rx, ry: shape.ry } as CSSProperties;
  const coverStyle: CSSProperties = { cx: x, cy: coverY, rx: shape.rx * 1.25, ry: shape.ry * 0.95 } as CSSProperties;
  return (
    <g className="mascot-eye" style={{ transform: `rotate(${shape.tilt}deg) scaleY(${blink ? 0.1 : 1})`, transformOrigin: `${x}px ${y}px` }}>
      <clipPath id={id}>
        <ellipse style={eyeStyle} />
      </clipPath>
      <ellipse className="mascot-white" style={eyeStyle} />
      <ellipse className="mascot-visor" style={coverStyle} clipPath={`url(#${id})`} />
    </g>
  );
}

export function Mascot({ mood, size = 60, followPointer = true, blinking = true }: { mood: Mood; size?: number; followPointer?: boolean; blinking?: boolean }) {
  const idBase = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);

  // Blink every few seconds (off with prefers-reduced-motion).
  useEffect(() => {
    if (!blinking || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    let reopen: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlink(true);
        reopen = setTimeout(() => setBlink(false), 130);
        schedule();
      }, 2800 + Math.random() * 3200);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      clearTimeout(reopen);
    };
  }, [blinking]);

  // Eyes follow the pointer a little while idle.
  useEffect(() => {
    if (!followPointer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 240);
        setLook({ x: (dx / d) * 1.4 * k, y: (dy / d) * 1.0 * k });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [followPointer]);

  const [left, right] = EYES[mood];
  const follow = mood === "idle" || mood === "surprised" ? look : { x: 0, y: 0 };
  const canBlink = blink && (mood === "idle" || mood === "thinking" || mood === "surprised");
  return (
    <svg ref={ref} width={size} height={size} viewBox="0 0 40 40" aria-hidden className={`mascot mascot-${mood}`}>
      <rect width="40" height="40" rx="9" className="mascot-tile" />
      <rect x="0" y={BAND_Y} width="40" height={BAND_H} className="mascot-band" />
      <Eye cx={10.5} shape={left} look={follow} blink={canBlink} id={`${idBase}-l`} />
      <Eye cx={29.5} shape={right} look={follow} blink={canBlink} id={`${idBase}-r`} />
    </svg>
  );
}
