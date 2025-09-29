"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import AppHeader from "@/components/AppHeader";
import GlobPreview from "@/components/GlobPreview";
import TextStage from "@/components/TextStage";
import TextEditorPopup from "@/components/TextEditorPopup";
import { generateTextSVG } from "@/lib/text";
import ControlsPanel from "@/components/ControlsPanel";
import ShuffleButton from "@/components/ShuffleButton";
import { DEFAULT_TEXT_FONT } from "@/lib/text-fonts";

import {
  GlobSettings,
  randomSeed,
  createRng,
  generatePalette,
  createSegments,
  renderGlob,
  generateFileName,
  BASE_RESOLUTION,
} from "@/lib/glob";

const PREVIEW_SIZE = 360;
const INITIAL_PALETTE_SEED = 421337;
const INITIAL_SHAPE_SEED = 873421;

export default function Home() {
  const [settings, setSettings] = useState<GlobSettings>({
    resolution: BASE_RESOLUTION * 5, // default 5x export
    blur: 400, // default heavy blur
    rotation: 0,
    saturation: 1.1,
    shape: "circle",
    noise: 0.12,
    scale: 1,
    text: "",
    textFont: DEFAULT_TEXT_FONT,
    textAlign: "center",
    textBold: true,
    textItalic: false,
    textUnderline: false,
  });
  const [colorCount, setColorCount] = useState(4);
  const [paletteSeed, setPaletteSeed] = useState(INITIAL_PALETTE_SEED);
  const [shapeSeed, setShapeSeed] = useState(INITIAL_SHAPE_SEED);
  const helloSeededRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textStageRef = useRef<HTMLDivElement | null>(null);
  const [isTextEditorOpen, setTextEditorOpen] = useState(false);
  const [textEditorAnchor, setTextEditorAnchor] = useState<DOMRect | null>(null);

  const handleOpenTextEditor = useCallback(() => {
    if (settings.shape !== "text") return;
    setTextEditorOpen(true);
    if (textStageRef.current) {
      setTextEditorAnchor(textStageRef.current.getBoundingClientRect());
    } else {
      setTextEditorAnchor(null);
    }
  }, [settings.shape]);

  const handleShuffle = useCallback(() => {
    const seed = randomSeed();
    const rng = createRng(seed);

    const nextColorStops = Math.min(8, Math.max(3, 3 + Math.floor(rng() * 6)));
    const nextRotation = Math.round(rng() * 360);
    const nextSaturation = 0.6 + rng() * (3 - 0.6);
    const nextNoise = rng() * 0.6;

    setColorCount(nextColorStops);
    setSettings((prev) => ({
      ...prev,
      rotation: nextRotation,
      saturation: Number(nextSaturation.toFixed(2)),
      noise: Number(nextNoise.toFixed(2)),
    }));

    setPaletteSeed(randomSeed());
    setShapeSeed(randomSeed());
  }, []);

  useEffect(() => {
    handleShuffle();
  }, [handleShuffle]);

  useEffect(() => {
    if (settings.shape !== "text") {
      setTextEditorOpen(false);
    }
  }, [settings.shape]);

  useEffect(() => {
    if (!isTextEditorOpen) return;
    const updateAnchor = () => {
      if (textStageRef.current) {
        setTextEditorAnchor(textStageRef.current.getBoundingClientRect());
      }
    };
    updateAnchor();
    window.addEventListener("resize", updateAnchor);
    return () => {
      window.removeEventListener("resize", updateAnchor);
    };
  }, [isTextEditorOpen]);

  // When entering text mode, seed default text once and focus the editor
  useEffect(() => {
    if (settings.shape === "text") {
      if (!helloSeededRef.current && (!settings.text || settings.text.trim().length === 0)) {
        helloSeededRef.current = true;
        setSettings((prev) => ({ ...prev, text: "Hello world" }));
      }
    }
  }, [settings.shape, settings.text, setSettings]);

  const palette = useMemo(
    () => generatePalette(colorCount, paletteSeed, settings.saturation),
    [colorCount, paletteSeed, settings.saturation],
  );

  const segments = useMemo(
    () => createSegments(palette, shapeSeed),
    [palette, shapeSeed],
  );

  useEffect(() => {
    // GlobPreview handles rendering on prop changes
  }, [palette, segments, settings, shapeSeed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return; // don't hijack typing in inputs/editors
      }

      // Ignore when using modifier keys to avoid conflicts (e.g., Cmd+R)
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.code) {
        case "Space":
          event.preventDefault();
          handleShuffle();
          break;
        case "KeyC":
          event.preventDefault();
          setSettings((prev) => (prev.shape === "circle" ? prev : { ...prev, shape: "circle" }));
          break;
        case "KeyR":
          event.preventDefault();
          setSettings((prev) => (prev.shape === "rectangle" ? prev : { ...prev, shape: "rectangle" }));
          break;
        case "KeyT":
          event.preventDefault();
          setSettings((prev) => (prev.shape === "text" ? prev : { ...prev, shape: "text" }));
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleShuffle, setSettings]);

  const handleDownload = useCallback(
    async (format: "png" | "svg") => {
      const downloadName = generateFileName();
      const resolution = settings.resolution;

      if (settings.shape === "text") {
        const svgMarkup = generateTextSVG({
          resolution,
          text: settings.text ?? "",
          palette,
          rotation: settings.rotation,
          blur: settings.blur,
          saturation: settings.saturation,
          scale: settings.scale,
          noise: settings.noise,
          textFont: settings.textFont,
          textAlign: settings.textAlign,
          textBold: settings.textBold,
          textItalic: settings.textItalic,
          textUnderline: settings.textUnderline,
        });

        if (format === "svg") {
          const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml" });
          const url = URL.createObjectURL(svgBlob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `${downloadName}.svg`;
          anchor.click();
          URL.revokeObjectURL(url);
          return;
        }

        // Rasterize SVG to PNG
        const off = document.createElement("canvas");
        off.width = resolution;
        off.height = resolution;
        const offCtx = off.getContext("2d");
        if (!offCtx) return;
        const img = new Image();
        img.onload = async () => {
          offCtx.clearRect(0, 0, resolution, resolution);
          offCtx.drawImage(img, 0, 0, resolution, resolution);
          const blob: Blob | null = await new Promise((resolve) =>
            off.toBlob((value) => resolve(value), "image/png", 1),
          );
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `${downloadName}.png`;
          anchor.click();
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          console.error("Failed to rasterize SVG for PNG export");
        };
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
        return;
      }

      // Canvas-based export for blob shapes
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      renderGlob(canvas, palette, segments, settings, shapeSeed);
      await new Promise((resolve) => requestAnimationFrame(resolve));

      if (format === "png") {
        const blob: Blob | null = await new Promise((resolve) =>
          canvas.toBlob((value) => resolve(value), "image/png", 1),
        );
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${downloadName}.png`;
        anchor.click();
        URL.revokeObjectURL(url);
        return;
      }

      const dataUrl = canvas.toDataURL("image/png");
      const svgContent = `<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"${resolution}\" height=\"${resolution}\" viewBox=\"0 0 ${resolution} ${resolution}\">\n  <image href=\"${dataUrl}\" width=\"${resolution}\" height=\"${resolution}\"/>\n</svg>`;
      const svgBlob = new Blob([svgContent], { type: "image/svg+xml" });
      const url = URL.createObjectURL(svgBlob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${downloadName}.svg`;
      anchor.click();
      URL.revokeObjectURL(url);
    },
    [palette, segments, settings, shapeSeed],
  );

  const previewSettings = useMemo(() => {
    const previewRes = BASE_RESOLUTION; // 1x for preview
    const ratio = Math.max(0.01, previewRes / Math.max(1, settings.resolution));
    return { ...settings, resolution: previewRes, blur: Math.max(0, Math.round(settings.blur * ratio)) };
  }, [settings]);

  return (
    <div className="relative min-h-screen bg-[#1a1a1c] text-slate-400">
      <div className="relative z-10 flex min-h-screen flex-col">
        

        <main className="flex flex-1 flex-col lg:flex-row relative">
      
          <section className="flex-1 flex flex-col">
          <AppHeader />
            <div className="relative flex flex-1 flex-col items-center justify-center px-6 py-10">
             
              <div className="relative w-full" style={{ aspectRatio: "1 / 1", maxWidth: PREVIEW_SIZE }}>
                {/* Keep both layers mounted; toggle visibility to preserve text DOM */}
                <GlobPreview
                  ref={canvasRef}
                  palette={palette}
                  segments={segments}
                  settings={previewSettings}
                  seed={shapeSeed}
                  style={{ width: "100%", height: "100%", opacity: settings.shape !== "text" ? 1 : 0, pointerEvents: settings.shape !== "text" ? "auto" as const : "none" as const }}
                />
                <TextStage
                  ref={textStageRef}
                  text={settings.text}
                  palette={palette}
                  rotation={settings.rotation}
                  blur={settings.blur}
                  saturation={settings.saturation}
                  scale={settings.scale}
                  noise={settings.noise}
                  textFont={settings.textFont}
                  textAlign={settings.textAlign}
                  textBold={settings.textBold}
                  textItalic={settings.textItalic}
                  textUnderline={settings.textUnderline}
                  onRequestEdit={settings.shape === "text" ? handleOpenTextEditor : undefined}
                  className={`absolute inset-0 flex items-center justify-center overflow-hidden ${settings.shape === "text" ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                />
              </div>

              <ShuffleButton onShuffle={handleShuffle} />
            </div>
            
          </section>

          <ControlsPanel
            settings={settings}
            setSettings={setSettings}
            colorCount={colorCount}
            setColorCount={(n) => {
              setColorCount(n);
              setPaletteSeed((seed) => seed + 1);
            }}
            palette={palette}
            onDownload={handleDownload}
          />
        </main>
        <TextEditorPopup
          open={isTextEditorOpen && settings.shape === "text"}
          onClose={() => setTextEditorOpen(false)}
          anchorRect={textEditorAnchor}
          value={{
            text: settings.text,
            textFont: settings.textFont,
            textAlign: settings.textAlign,
            textBold: settings.textBold,
            textItalic: settings.textItalic,
            textUnderline: settings.textUnderline,
          }}
          onChange={(updates) =>
            setSettings((prev) => ({
              ...prev,
              ...updates,
            }))
          }
        />
      
      </div>
    </div>
  );
}
