"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import ColorStopsSlider from "@/components/ColorStopsSlider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { GlobSettings } from "@/lib/glob";
import { BASE_RESOLUTION, RESOLUTION_OPTIONS } from "@/lib/glob";
import { Circle, RectangleHorizontal, Type as TypeIcon } from "lucide-react";

type ControlsPanelProps = {
  settings: GlobSettings;
  setSettings: Dispatch<SetStateAction<GlobSettings>>;
  colorCount: number;
  setColorCount: (n: number) => void;
  palette: string[];
  onDownload: (format: "png" | "svg") => void;
};

const SHAPE_OPTIONS: Array<{ value: GlobSettings["shape"]; label: string; icon: typeof Circle }> = [
  { value: "circle", label: "Circle - C", icon: Circle },
  { value: "rectangle", label: "Rectangle - R", icon: RectangleHorizontal },
  { value: "text", label: "Text - T", icon: TypeIcon },
];

export default function ControlsPanel({
  settings,
  setSettings,
  colorCount,
  setColorCount,
  palette,
  onDownload,
}: ControlsPanelProps) {
  const computeAutoBlur = (resolution: number, scale: number) => {
    const m = Math.max(1, resolution / BASE_RESOLUTION);
    const clampedScale = Math.max(0.1, Math.min(1, scale));
    const base = 70 + 25 * m; // ~120px at 1024px (m=2)
    const scaleFactor = 0.35 + 0.65 * Math.pow(clampedScale, 1.2); // reduce strongly for small shapes
    const blur = Math.round(base * scaleFactor);
    return Math.max(20, Math.min(320, blur));
  };

  // Auto blur disabled – keep default blur as set in page.tsx
  // useEffect(() => {
  //   setSettings((prev) => {
  //     const nextBlur = computeAutoBlur(prev.resolution, prev.scale);
  //     if (nextBlur === prev.blur) return prev;
  //     return { ...prev, blur: nextBlur };
  //   });
  // }, [settings.resolution, settings.scale, setSettings]);
  return (
    <aside className="w-full border-l border-white/10 bg-[#0b0b11]/95 text-slate-400 lg:w-[280px]">
      <div className="sticky top-2 flex h-[calc(100vh-80px)] flex-col gap-4 overflow-y-auto">
        <div className="space-y-6 text-[14px]">
          <div className="space-y-2">
            <div className="text-sm font-medium text-slate-400 px-4 py-2">Properties</div>
            <div className="h-[1px] bg-white/5 w-full" />
          </div>

          <div className="space-y-2 px-4">
            <Label className="text-sm font-medium text-slate-400">Shape</Label>
            <TooltipProvider delayDuration={150}>
              <div className="flex gap-2">
                {SHAPE_OPTIONS.map(({ value, label, icon: Icon }) => {
                  const isActive = settings.shape === value;
                  return (
                    <Tooltip key={value}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setSettings((prev) => ({ ...prev, shape: value }))}
                          className={`flex h-9 w-9 items-center justify-center rounded-sm border transition ${
                            isActive
                              ? "border-emerald-400/70 bg-emerald-400/20 text-emerald-100"
                              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          <Icon className="size-4" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="border-white/20 bg-white/10 text-slate-100 z-[99999]">
                        {label}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>
            {/* Text input removed – editing occurs directly in the canvas */}
          </div>

          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="shape-size" className="text-sm font-medium text-slate-400">{settings.shape === "text" ? "Text Scale" : "Shape Size"}</Label>
              <span className="text-sm text-slate-300">{Math.round(settings.scale * 100)}%</span>
            </div>
            <Slider
              id="shape-size"
              min={10}
              max={100}
              step={5}
              value={[Math.round(settings.scale * 100)]}
              onValueChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  scale: Math.max(0.1, (value[0] ?? prev.scale * 100) / 100),
                }))
              }
              dir="ltr" className="mt-2 w-full text-slate-600"
            />
          </div>

          <div className="h-[1px] bg-white/5 w-full" />

          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="color-count" className="text-sm font-medium text-slate-400">Gradient Stops</Label>
              <span className="text-sm text-slate-300">{colorCount}</span>
            </div>
            <div className="mt-2">
              <ColorStopsSlider
                id="color-count"
                min={3}
                max={8}
                step={1}
                value={colorCount}
                onChange={(next) => setColorCount(next)}
              />
            </div>
          </div>

          <div className="space-y-3 px-4">
            <span className="text-sm font-medium text-slate-400">Palette</span>
            <TooltipProvider delayDuration={150}>
              <div className="flex flex-wrap gap-1.5">
                {palette.map((color, index) => (
                  <Tooltip key={`${color}-${index}`}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="group flex h-5 w-5 items-center justify-center rounded-xs border border-white/10 bg-white/5 focus:outline-none"
                        style={{ backgroundColor: color }}
                      >
                        <span className="sr-only">{color.toUpperCase()}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="border-white/20 bg-white/10 text-slate-100 z-[99999]">
                      {color.toUpperCase()}
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </TooltipProvider>
          </div>

          <div className="h-[1px] bg-white/5 w-full" />

          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="rotation" className="text-sm font-medium text-slate-400">Gradient Rotation</Label>
              <span className="text-sm text-slate-300">{Math.round(settings.rotation)}°</span>
            </div>
            <Slider
              id="rotation"
              min={0}
              max={360}
              step={5}
              value={[Math.round(settings.rotation)]}
              onValueChange={(value) =>
                setSettings((prev) => ({ ...prev, rotation: value[0] ?? prev.rotation }))
              }
              dir="ltr" className="mt-2 w-full text-slate-600"
            />
          </div>

          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="noise" className="text-sm font-medium text-slate-400">Noise Overlay</Label>
              <span className="text-sm text-slate-300">{Math.round(settings.noise * 100)}%</span>
            </div>
            <Slider
              id="noise"
              min={0}
              max={100}
              step={5}
              value={[Math.round(settings.noise * 100)]}
              onValueChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  noise: Math.max(0, Math.min(1, (value[0] ?? prev.noise * 100) / 100)),
                }))
              }
              dir="ltr" className="mt-2 w-full text-slate-600"
            />
          </div>

          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="saturation" className="text-sm font-medium text-slate-400">Saturation Boost</Label>
              <span className="text-sm text-slate-300">{(settings.saturation * 100).toFixed(0)}%</span>
            </div>
            <Slider
              id="saturation"
              min={0}
              max={300}
              step={5}
              value={[Math.round(settings.saturation * 100)]}
              onValueChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  saturation: Math.min(3, Math.max(0, (value[0] ?? prev.saturation * 100) / 100)),
                }))
              }
              dir="ltr" className="mt-2 w-full text-slate-600"
            />
          </div>

          {/* Blur slider hidden by request
          <div className="space-y-2 px-4">
            <div className="flex items-center justify-between text-slate-500">
              <Label htmlFor="blur" className="text-sm font-medium text-slate-400">Blur</Label>
              <span className="text-sm text-slate-300">{Math.round(settings.blur)}px</span>
            </div>
            <Slider
              id="blur"
              min={0}
              max={400}
              step={5}
              value={[Math.round(settings.blur)]}
              onValueChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  blur: Math.max(0, Math.min(400, value[0] ?? prev.blur)),
                }))
              }
              dir="ltr" className="mt-2 w-full text-slate-600"
            />
          </div>
          */}

          <div className="h-[1px] bg-white/5 w-full" />

          <div className="flex flex-col gap-4 px-4">
            {/* Export Resolution selector hidden by request
            <div className="space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <Label className="text-sm font-medium text-slate-400">Export Resolution</Label>
                <span className="text-sm text-slate-300">{settings.resolution}px</span>
              </div>
              <TooltipProvider delayDuration={150}>
                <div className="flex overflow-hidden rounded-md border border-white/10 bg-black/30">
                  {RESOLUTION_OPTIONS.map(({ label, multiplier }) => {
                    const pixels = multiplier * BASE_RESOLUTION;
                    const isActive = settings.resolution === pixels;
                    return (
                      <Tooltip key={label}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                resolution: pixels,
                                blur: computeAutoBlur(pixels, prev.scale),
                              }))
                            }
                            className={`flex h-9 min-w-[2.5rem] flex-1 items-center justify-center px-3 text-sm transition focus-visible:outline-emerald-400/60 border-l border-white/10 first:border-l-0 first:rounded-l-md last:rounded-r-md ${
                              isActive
                                ? "bg-emerald-400/20 text-emerald-100 shadow-[0_0_0_1px_rgba(52,211,153,0.4)]"
                                : "text-slate-300 hover:bg-white/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                            }`}
                            aria-pressed={isActive}
                          >
                            {label}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="border-white/20 bg-white/10 text-slate-100 z-[99999]">
                          {pixels}px
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </TooltipProvider>
            </div>
            */}
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => onDownload("png")}
                className="border border-emerald-400/60 bg-emerald-400/90 text-slate-900 hover:bg-emerald-300 rounded-sm"
              >
                Download PNG
              </Button>
              <Button
                size="sm"
                onClick={() => onDownload("svg")}
                className="border border-white/15 bg-white/5 text-slate-200 hover:border-emerald-400/50 hover:bg-emerald-400/10 rounded-sm"
              >
                Download SVG
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
