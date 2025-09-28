"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { CSSProperties } from "react";
import type { Segment, GlobSettings } from "@/lib/glob";
import { renderGlob } from "@/lib/glob";

type GlobPreviewProps = {
  palette: string[];
  segments: Segment[];
  settings: GlobSettings;
  seed: number;
  className?: string;
  style?: CSSProperties;
};

const GlobPreview = forwardRef<HTMLCanvasElement, GlobPreviewProps>(
  ({ palette, segments, settings, seed, className, style }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      if (!canvasRef.current) return;
      renderGlob(canvasRef.current, palette, segments, settings, seed);
    }, [palette, segments, settings, seed]);

    useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement, []);

    return (
      <canvas
        ref={canvasRef}
        style={style}
        className={
          className ??
          "absolute inset-0 h-full w-full drop-shadow-[0_45px_150px_rgba(16,185,129,0.3)]"
        }
      />
    );
  },
);

GlobPreview.displayName = "GlobPreview";

export default GlobPreview;
