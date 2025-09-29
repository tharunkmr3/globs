"use client";

import React, { forwardRef, memo, useEffect, useId, useMemo } from "react";
import { adjustSaturation } from "@/lib/glob";
import { ensureFontsLoaded, fontStackFor } from "@/lib/text-fonts";

type TextStageProps = {
  text: string;
  palette: string[];
  rotation: number; // degrees
  blur: number; // px from settings (will be tamed)
  saturation: number; // factor
  scale: number; // 0.1 - 1
  noise?: number; // 0..1
  className?: string;
  textFont: string;
  textAlign: "left" | "center" | "right";
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
  onRequestEdit?: () => void;
};

function useUid() {
  const rid = useId();
  // React useId is SSR-safe; strip colons for cleaner SVG fragment refs
  return useMemo(() => "txt-" + String(rid).replace(/:/g, ""), [rid]);
}

const ALIGN_PROPS: Record<"left" | "center" | "right", { textAnchor: "start" | "middle" | "end"; x: number }>
  = {
    left: { textAnchor: "start", x: 120 },
    center: { textAnchor: "middle", x: 500 },
    right: { textAnchor: "end", x: 880 },
  };

const TextStage = memo(
  forwardRef<HTMLDivElement, TextStageProps>(function TextStage(
    {
      text,
      palette,
      rotation,
      blur,
      saturation,
      scale,
      noise = 0,
      className,
      textFont,
      textAlign,
      textBold,
      textItalic,
      textUnderline,
      onRequestEdit,
    },
    ref,
  ) {
    const uid = useUid();
    const colors = useMemo(
      () => palette.map((c) => adjustSaturation(c, saturation)),
      [palette, saturation],
    );
    const angle = isFinite(rotation) ? ((rotation % 360) + 360) % 360 : 0;
    const fontSize = 130; // base within 1000 viewBox; scaled by container scale
    const lineHeightEm = 1.15;
    const avgCharRatio = 0.58;
    const wrapLines = (raw: string) => {
      const paragraphs = (raw || "").split(/\n/);
      const maxBox = 900; // target max width/height inside 1000 viewBox
      const maxCharsPerLine = Math.max(1, Math.floor(maxBox / (fontSize * avgCharRatio)));

    const result: string[] = [];
    paragraphs.forEach((para, pi) => {
      const words = para.trim().length ? para.split(/\s+/) : [""];
      let current = "";
      const lineWidth = (s: string) => s.length * fontSize * avgCharRatio;
      const fits = (s: string) => lineWidth(s) <= maxBox;

      const pushCurrent = () => {
        if (current.length || (result.length && result[result.length - 1] !== "")) result.push(current);
        else if (current.length === 0) result.push("");
        current = "";
      };

      for (const w of words) {
        const candidate = current.length ? current + " " + w : w;
        if (fits(candidate)) {
          current = candidate;
          continue;
        }
        if (!current.length && !fits(w)) {
          // Break long word
          let i = 0;
          while (i < w.length) {
            const chunk = w.slice(i, i + maxCharsPerLine);
            result.push(chunk);
            i += maxCharsPerLine;
          }
        } else {
          pushCurrent();
          current = w;
        }
      }
      if (current.length) pushCurrent();
      if (pi < paragraphs.length - 1) {
        // preserve paragraph break with an empty line separator if needed
        if (result.length === 0 || result[result.length - 1] !== "") result.push("");
      }
    });
    return result.length ? result : [""];
    };

    useEffect(() => {
      ensureFontsLoaded(textFont);
    }, [textFont]);

    const lines = wrapLines(text);
    const blurPx = Math.min(18, Math.max(0, Math.round(blur * 0.14)));
    const approxHeight = Math.max(1, lines.length * lineHeightEm * fontSize);
    const maxBox = 900;
    const fitScaleY = Math.min(1, maxBox / approxHeight);
    const finalScale = Math.max(0.1, Math.min(1, Math.min(scale, fitScaleY)));
    const offsets = lines.map((_, i) => (i - (lines.length - 1) / 2) * lineHeightEm + "em");
    const alignment = ALIGN_PROPS[textAlign] ?? ALIGN_PROPS.center;
    const fontWeight = textBold ? 700 : 400;
    const fontStyle = textItalic ? "italic" : "normal";
    const textDecoration = textUnderline ? "underline" : "none";
    const fontFamily = fontStackFor(textFont);
    const interactive = typeof onRequestEdit === "function";

    const renderTspan = (line: string, index: number) => (
      <tspan key={index} x={alignment.x} dy={index === 0 ? offsets[index] : `${lineHeightEm}em`}>
        {line}
      </tspan>
    );

    return (
      <div
        ref={ref}
        className={className ?? "absolute inset-0 flex items-center justify-center overflow-hidden"}
        style={{ transform: `scale(${finalScale})` }}
      >
        {interactive && (
          <button
            type="button"
            onClick={onRequestEdit}
            aria-label="Edit text"
            className="pointer-events-auto absolute inset-0 z-10 cursor-text border-none bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400/60"
            style={{ outline: "none" }}
          />
        )}
        <svg
          viewBox="0 0 1000 1000"
          width="100%"
          height="100%"
          aria-hidden
          style={{ overflow: "hidden", pointerEvents: "none" }}
        >
          <defs>
            <linearGradient
              id={`${uid}-grad`}
              x1="0"
              y1="0"
              x2="1000"
              y2="0"
              gradientUnits="userSpaceOnUse"
              gradientTransform={`rotate(${angle} 500 500)`}
            >
              {colors.map((c, i) => (
                <stop key={i} offset={`${(i / Math.max(1, colors.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </linearGradient>

          {/* Blur clipped to text: blur SourceGraphic then intersect with SourceGraphic */}
          <filter id={`${uid}-clipBlur`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={blurPx} result="b" />
            <feComposite in="b" in2="SourceGraphic" operator="in" result="bIn" />
            <feMerge>
              <feMergeNode in="bIn" />
            </feMerge>
          </filter>

          {/* Noise pattern */}
          <filter id={`${uid}-noise`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" result="n" />
            <feColorMatrix type="matrix" values={`1 0 0 0 0\n 0 1 0 0 0\n 0 0 1 0 0\n 0 0 0 ${Math.min(0.22, Math.max(0, noise * 0.18))} 0`} />
          </filter>

            <clipPath id={`${uid}-clip`}>
              <text
                x={alignment.x}
                y="50%"
                textAnchor={alignment.textAnchor}
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={fontWeight}
                fontFamily={fontFamily}
                fontStyle={fontStyle}
                style={{ textDecoration }}
              >
                {lines.map(renderTspan)}
              </text>
            </clipPath>
          </defs>

          {blurPx > 0 && (
            <g filter={`url(#${uid}-clipBlur)`} style={{ opacity: 0.9 }}>
              <text
                x={alignment.x}
                y="50%"
                textAnchor={alignment.textAnchor}
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={fontWeight}
                fontFamily={fontFamily}
                fontStyle={fontStyle}
                fill={`url(#${uid}-grad)`}
                style={{ textDecoration }}
              >
                {lines.map(renderTspan)}
              </text>
            </g>
          )}

          <g
            style={{
              animation: "textBounceIn 520ms cubic-bezier(0.22,1,0.36,1)",
              animationFillMode: "backwards",
            }}
          >
            <text
              x={alignment.x}
              y="50%"
              textAnchor={alignment.textAnchor}
              dominantBaseline="central"
              fontSize={fontSize}
              fontWeight={fontWeight}
              fontFamily={fontFamily}
              fontStyle={fontStyle}
              fill={`url(#${uid}-grad)`}
              style={{ textDecoration }}
            >
              {lines.map(renderTspan)}
            </text>
          </g>

          {noise > 0 && (
            <g clipPath={`url(#${uid}-clip)`} style={{ mixBlendMode: "overlay" }}>
              <rect x="0" y="0" width="1000" height="1000" filter={`url(#${uid}-noise)`} />
            </g>
          )}
        </svg>
      </div>
    );
  }),
);

export default TextStage;
