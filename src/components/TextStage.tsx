"use client";

import React, { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { adjustSaturation } from "@/lib/glob";

type TextStageProps = {
  text?: string;
  palette: string[];
  rotation: number; // degrees
  blur: number; // px from settings (will be tamed)
  saturation: number; // factor
  scale: number; // 0.1 - 1
  noise?: number; // 0..1
  className?: string;
};

function useUid() {
  const rid = useId();
  // React useId is SSR-safe; strip colons for cleaner SVG fragment refs
  return useMemo(() => "txt-" + String(rid).replace(/:/g, ""), [rid]);
}

const TextStage = memo(function TextStage({
  text = "",
  palette,
  rotation,
  blur,
  saturation,
  scale,
  noise = 0,
  className,
  onTextChange,
  focusKey,
}: TextStageProps & { onTextChange?: (next: string) => void; focusKey?: number }) {
  const uid = useUid();
  const colors = useMemo(() => palette.map((c) => adjustSaturation(c, saturation)), [palette, saturation]);
  const angle = isFinite(rotation) ? ((rotation % 360) + 360) % 360 : 0;
  // Base typography metrics for wrapping and layout
  const fontSize = 130; // base within 1000 viewBox; scaled by container scale
  const lineHeightEm = 1.15;
  const avgCharRatio = 0.58;
  // Refs/state used by effects below (must be defined before effects use them)
  const rootRef = useRef<HTMLDivElement | null>(null);
  const editableRef = useRef<HTMLDivElement | null>(null);
  const [fontPx, setFontPx] = useState(14);
  // Rely on the native caret inside the contentEditable; no custom caret box
  // Wrap text to fit within the viewBox width using an average glyph ratio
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

  // Lightweight: skip expensive DOM Range measurement; use heuristic wrapping only
  const lines = wrapLines(text);

  // Blur tamed for text
  const blurPx = Math.min(18, Math.max(0, Math.round(blur * 0.14)));

  // Ensure vertical fit; horizontal handled by wrapping
  const approxHeight = Math.max(1, lines.length * lineHeightEm * fontSize);
  const maxBox = 900;
  const fitScaleY = Math.min(1, maxBox / approxHeight);
  const finalScale = Math.max(0.1, Math.min(1, Math.min(scale, fitScaleY)));

  // Centered dy offsets
  const offsets = lines.map((_, i) => (i - (lines.length - 1) / 2) * lineHeightEm + "em");

  // compute pixel font size to align caret reasonably
  useEffect(() => {
    if (!rootRef.current) return;
    const el = rootRef.current;
    const update = () => {
      const width = el.clientWidth || el.getBoundingClientRect().width || 0;
      setFontPx((width * fontSize) / 1000);
    };
    update();
    const RO = (typeof window !== "undefined"
      ? (window as Window & typeof globalThis).ResizeObserver
      : undefined);
    const ro = RO ? new RO(update) : undefined;
    if (ro) ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [fontSize]);

  // focus control (place caret at end on entry)
  useEffect(() => {
    const el = rootRef.current?.querySelector('[data-role="editable-text"]') as HTMLDivElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      // Native caret; avoid manual Range mutations for stability
    }
  }, [focusKey]);
  // No custom caret listeners; rely on native caret for accuracy and performance

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const next = (e.currentTarget.innerText ?? "").replace(/\u00A0/g, " "); // replace nbsp
    onTextChange?.(next);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
    requestAnimationFrame(updateCaret);
  };

  return (
    <div
      ref={rootRef}
      className={className ?? "absolute inset-0 flex items-center justify-center overflow-hidden"}
      style={{ transform: `scale(${finalScale})` }}
    >
      {/* Invisible editable layer for in-canvas editing */}
      <div className="pointer-events-auto absolute inset-0 flex items-center justify-center">
        <div
          contentEditable
          data-role="editable-text"
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-label="Edit text"
          onInput={handleInput}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.execCommand("insertText", false, "\n");
            }
          }}
          style={{
            width: "90%",
            outline: "none",
            background: "transparent",
            color: "transparent",
            WebkitTextFillColor: "transparent",
            caretColor: "#ffffff",
            whiteSpace: "pre-wrap",
            textAlign: "center",
            fontFamily: "system-ui, ui-sans-serif, Inter, Segoe UI, Roboto",
            fontWeight: 800,
            fontSize: `${fontPx}px`,
            lineHeight: lineHeightEm,
            letterSpacing: "0",
          }}
          ref={editableRef}
        >
          {text}
        </div>
      </div>
      <svg viewBox="0 0 1000 1000" width="100%" height="100%" aria-hidden style={{ overflow: "hidden", pointerEvents: "none" }}>
        <defs>
          <linearGradient id={`${uid}-grad`} x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse" gradientTransform={`rotate(${angle} 500 500)`}>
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
            <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={800} fontFamily="system-ui, ui-sans-serif, Inter, Segoe UI, Roboto">
              {lines.map((line, i) => (
                <tspan key={i} x="50%" dy={i === 0 ? offsets[i] : lineHeightEm + "em"}>
                  {line}
                </tspan>
              ))}
            </text>
          </clipPath>
        </defs>

        {/* Blurred layer clipped to text */}
        {blurPx > 0 && (
          <g filter={`url(#${uid}-clipBlur)`} style={{ opacity: 0.9 }}>
            <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={800} fontFamily="system-ui, ui-sans-serif, Inter, Segoe UI, Roboto" fill={`url(#${uid}-grad)`}>
              {lines.map((line, i) => (
                <tspan key={i} x="50%" dy={i === 0 ? offsets[i] : lineHeightEm + "em"}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        )}

        {/* Foreground crisp text with gradient fill and gentle bounce */}
        <g style={{ animation: "textBounceIn 520ms cubic-bezier(0.22,1,0.36,1)", animationFillMode: "backwards" }}>
          <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={800} fontFamily="system-ui, ui-sans-serif, Inter, Segoe UI, Roboto" fill={`url(#${uid}-grad)`}>
            {lines.map((line, i) => (
              <tspan key={i} x="50%" dy={i === 0 ? offsets[i] : lineHeightEm + "em"}>
                {line}
              </tspan>
            ))}
          </text>
        </g>

        {/* Noise clipped to text (render above text so it blends visibly) */}
        {noise > 0 && (
          <g clipPath={`url(#${uid}-clip)`} style={{ mixBlendMode: "overlay" }}>
            <rect x="0" y="0" width="1000" height="1000" filter={`url(#${uid}-noise)`} />
          </g>
        )}

        {/* Native caret is used; custom caret removed */}
      </svg>
    </div>
  );
});

export default TextStage;
