"use client";

import React, { memo, useEffect, useId, useMemo, useRef, useState, useLayoutEffect } from "react";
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
  const [caret, setCaret] = useState<{ x: number; y: number; height: number; width: number } | null>(null);
  const caretIndexRef = useRef<number | null>(null);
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

  const [visualLines, setVisualLines] = useState<string[] | null>(null);

  // Measure actual line wraps from the editable DOM for perfect caret/text alignment
  useEffect(() => {
    const ed = editableRef.current;
    if (!ed) { setVisualLines(null); return; }
    const tn = ed.firstChild as Text | null;
    if (!tn || tn.nodeType !== Node.TEXT_NODE) { setVisualLines(null); return; }
    const len = tn.textContent?.length ?? 0;
    if (len === 0) { setVisualLines([""]); return; }

    const r = document.createRange();
    const rects: Array<{ i: number; rect: DOMRect }> = [];
    for (let i = 0; i < len; i++) {
      r.setStart(tn, i);
      r.setEnd(tn, i + 1);
      let rect = r.getClientRects()[0] ?? r.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) {
        // Fallback marker for whitespace or edge cases
        const marker = document.createElement("span");
        marker.textContent = "\u200a";
        marker.style.display = "inline-block";
        marker.style.width = "1px";
        marker.style.height = "1em";
        marker.style.opacity = "0";
        r.insertNode(marker);
        rect = marker.getBoundingClientRect();
        marker.remove();
      }
      if (rect) rects.push({ i, rect });
    }
    if (rects.length === 0) { setVisualLines(null); return; }
    // Group indices by row (y position)
    const rows: Array<{ top: number; indices: number[] }> = [];
    const eps = 2; // px tolerance
    rects.forEach(({ i, rect }) => {
      const y = Math.round(rect.top);
      let row = rows.find((r) => Math.abs(r.top - y) <= eps);
      if (!row) { row = { top: y, indices: [] }; rows.push(row); }
      row.indices.push(i);
    });
    rows.sort((a, b) => a.top - b.top);
    const content = tn.textContent ?? "";
    const lines: string[] = [];
    rows.forEach((row, idx) => {
      const start = Math.min(...row.indices);
      const end = Math.max(...row.indices) + 1;
      lines.push(content.slice(start, end));
      // If there was an explicit newline between rows, preserve an empty line
      if (idx < rows.length - 1) {
        const nextStart = Math.min(...rows[idx + 1].indices);
        const between = content.slice(end, nextStart);
        if (between.includes("\n")) lines.push("");
      }
    });
    setVisualLines(lines.length ? lines : [content]);
  }, [text, fontPx]);

  const lines = visualLines ?? wrapLines(text);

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

  // focus control
  useEffect(() => {
    const el = rootRef.current?.querySelector('[data-role="editable-text"]') as HTMLDivElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [focusKey]);

  // Selection tracking → update custom caret
  const updateCaret = () => {
    if (!editableRef.current || !rootRef.current) return setCaret(null);
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return setCaret(null);
    const range = sel.getRangeAt(0);
    if (!editableRef.current.contains(sel.anchorNode)) return setCaret(null);
    if (!range.collapsed) return setCaret(null);
    // Remember logical caret index to restore after React updates content
    const tn = editableRef.current.firstChild as Text | null;
    if (tn) {
      const anchorNode = sel.anchorNode as (Node | null);
      let index = sel.anchorOffset;
      if (anchorNode !== tn) {
        // Fallback: clamp to end if selection anchored on the container
        index = tn.textContent ? tn.textContent.length : 0;
      }
      caretIndexRef.current = index;
    }
    const r = range.cloneRange();
    let rect: DOMRect | null = r.getClientRects()[0] ?? r.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      const marker = document.createElement("span");
      marker.textContent = "\u200a"; // hair space
      marker.style.display = "inline-block";
      marker.style.width = "1px";
      marker.style.height = "1em";
      marker.style.opacity = "0";
      r.insertNode(marker);
      rect = marker.getBoundingClientRect();
      marker.remove();
    }
    if (!rect) return setCaret(null);
    const bounds = rootRef.current.getBoundingClientRect();
    const x = ((rect.left - bounds.left) / bounds.width) * 1000;
    const y = ((rect.top - bounds.top) / bounds.height) * 1000;
    const height = (rect.height / bounds.height) * 1000;
    const width = (2 / bounds.width) * 1000; // 2px
    setCaret({ x, y, height, width });
  };

  // After text prop changes, restore caret to previous logical index if focused
  useLayoutEffect(() => {
    const el = editableRef.current;
    if (!el) return;
    if (document.activeElement !== el) return; // only when editing
    const index = caretIndexRef.current;
    if (index == null) return;
    const tn = el.firstChild as Text | null;
    if (!tn) return;
    const clamped = Math.max(0, Math.min(index, tn.textContent ? tn.textContent.length : 0));
    const range = document.createRange();
    range.setStart(tn, clamped);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    // Schedule caret box recompute
    requestAnimationFrame(updateCaret);
  }, [text]);

  useEffect(() => {
    const onSel = () => updateCaret();
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current) return;
      if (!(e.target instanceof Node)) return;
      if (!rootRef.current.contains(e.target)) setCaret(null);
    };
    document.addEventListener("mousedown", onDown, true);
    return () => document.removeEventListener("mousedown", onDown, true);
  }, []);

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    // Capture selection index before updating parent state
    updateCaret();
    const next = (e.currentTarget.innerText ?? "").replace(/\u00A0/g, " "); // replace nbsp
    // Predict final caret index after this input (length delta heuristic)
    if (typeof text === "string") {
      const prevLen = text.length;
      const nextLen = next.length;
      const delta = nextLen - prevLen;
      if (caretIndexRef.current != null) {
        caretIndexRef.current = Math.max(0, (caretIndexRef.current as number) + delta);
      }
    }
    onTextChange?.(next);
    requestAnimationFrame(updateCaret);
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
              requestAnimationFrame(updateCaret);
            }
          }}
          onKeyUp={updateCaret}
          onClick={updateCaret}
          onMouseUp={updateCaret}
          onFocus={updateCaret}
          onBlur={() => setCaret(null)}
          style={{
            width: "90%",
            outline: "none",
            background: "transparent",
            color: "transparent",
            WebkitTextFillColor: "transparent",
            caretColor: "transparent",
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

        {caret && (
          <rect
            x={caret.x}
            y={caret.y}
            width={caret.width}
            height={caret.height}
            fill="#ffffff"
            style={{ opacity: 0.9, animation: "caretBlink 1.1s steps(1,end) infinite" }}
          />
        )}
      </svg>
    </div>
  );
});

export default TextStage;
