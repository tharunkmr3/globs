"use client";

import { memo, useMemo } from "react";

type GradientTextOverlayProps = {
  text?: string;
  enabled?: boolean;
  palette: string[];
  className?: string;
};

function buildGradient(palette: string[]) {
  if (!palette || palette.length === 0) return "linear-gradient(90deg, #fff, #ddd)";
  const stops = palette.map((c, i) => {
    const pct = Math.round((i / Math.max(1, palette.length - 1)) * 100);
    return `${c} ${pct}%`;
  });
  return `linear-gradient(120deg, ${stops.join(", ")})`;
}

const GradientTextOverlay = memo(function GradientTextOverlay({ text = "", enabled, palette, className }: GradientTextOverlayProps) {
  const gradient = useMemo(() => buildGradient(palette), [palette]);
  if (!enabled || !text?.length) return null;

  // Support multi-line text
  const lines = text.split(/\n/);

  return (
    <div
      className={
        className ??
        "pointer-events-none absolute inset-0 flex items-center justify-center px-4"
      }
      aria-hidden
    >
      <div className="max-w-[90%] text-center leading-tight drop-shadow-[0_12px_40px_rgba(16,185,129,0.35)] select-none">
        {lines.map((line, li) => (
          <div
            key={`line-${li}-${line}`}
            className="gradient-text mx-auto w-full text-balance whitespace-pre-wrap text-4xl font-extrabold tracking-tight md:text-5xl"
            style={{
              backgroundImage: gradient,
              animation: "textBounceIn 520ms cubic-bezier(0.22,1,0.36,1)",
              animationDelay: `${li * 30}ms`,
              animationFillMode: "backwards",
            }}
          >
            {/* Per-character subtle pop for newly added characters */}
            {Array.from(line).map((ch, ci) => (
              <span
                key={`ch-${li}-${ci}-${ch}`}
                className="inline-block will-change-transform"
                style={{
                  animation: "charPop 360ms cubic-bezier(0.22,1,0.36,1)",
                  animationDelay: `${ci * 14}ms`,
                  animationFillMode: "backwards",
                }}
              >
                {ch}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

export default GradientTextOverlay;

