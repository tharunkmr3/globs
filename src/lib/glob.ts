// Core glob logic: types, palette, segments, rendering, and helpers
import { gpuBlurToCanvas } from "@/lib/gl_blur";

export type Segment = {
  color: string;
  start: number;
  end: number;
  weight: number;
};

export type GlobSettings = {
  resolution: number;
  blur: number;
  rotation: number;
  saturation: number;
  shape: "circle" | "rectangle" | "text";
  noise: number;
  scale: number;
  // Text styling when shape === "text"
  text: string;
  textFont: string;
  textAlign: "left" | "center" | "right";
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
};

export const BASE_RESOLUTION = 512;
export const RESOLUTION_OPTIONS = [
  { label: "1x", multiplier: 1 },
  { label: "2x", multiplier: 2 },
  { label: "3x", multiplier: 3 },
  { label: "4x", multiplier: 4 },
  { label: "5x", multiplier: 5 },
] as const;

export function randomSeed() {
  const value = Math.floor(Math.random() * 0xffffffff);
  return value === 0 ? 1 : value;
}

export function generateFileName() {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `glob-${timestamp}-${randomPart}`;
}

export function createRng(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const value = parseInt(normalized, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

export function rgbToHex({ r, g, b }: { r: number; g: number; b: number }) {
  const clamp = (channel: number) => Math.max(0, Math.min(255, Math.round(channel)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function adjustSaturation(color: string, amount: number) {
  const { r, g, b } = hexToRgb(color);
  const mean = (r + g + b) / 3;
  const saturateChannel = (channel: number) => mean + (channel - mean) * amount;
  return rgbToHex({
    r: saturateChannel(r),
    g: saturateChannel(g),
    b: saturateChannel(b),
  });
}

export function mix(color: string, mixWith: string, amount: number) {
  const c1 = hexToRgb(color);
  const c2 = hexToRgb(mixWith);
  return rgbToHex({
    r: c1.r * (1 - amount) + c2.r * amount,
    g: c1.g * (1 - amount) + c2.g * amount,
    b: c1.b * (1 - amount) + c2.b * amount,
  });
}

export function lighten(color: string, amount: number) {
  return mix(color, "#ffffff", amount);
}

export function darken(color: string, amount: number) {
  return mix(color, "#000000", amount);
}

export function shuffle<T>(items: T[], seed: number) {
  const rng = createRng(seed);
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const TAILWIND_SWATCHES = [
  "#f43f5e",
  "#fb7185",
  "#f472b6",
  "#ec4899",
  "#d946ef",
  "#c084fc",
  "#a855f7",
  "#8b5cf6",
  "#6366f1",
  "#60a5fa",
  "#38bdf8",
  "#0ea5e9",
  "#22d3ee",
  "#06b6d4",
  "#14b8a6",
  "#10b981",
  "#34d399",
  "#4ade80",
  "#84cc16",
  "#bef264",
  "#facc15",
  "#fbbf24",
  "#f59e0b",
  "#f97316",
  "#fb923c",
  "#ef4444",
  "#f87171",
  "#fda4af",
  "#38ef7d",
  "#22c55e",
  "#818cf8",
  "#a5b4fc",
  "#38d6ff",
  "#22d3ee",
  "#2dd4bf",
  "#38bdf8",
];

const UNIQUE_SWATCHES = Array.from(new Set(TAILWIND_SWATCHES));

export function generatePalette(count: number, seed: number, saturation = 1) {
  const pool = shuffle(UNIQUE_SWATCHES, seed);
  const safeCount = Math.max(3, Math.min(count, pool.length));
  const selection = pool.slice(0, safeCount);
  const rng = createRng(seed + 59);

  const anchorIndex = Math.floor(rng() * selection.length);
  selection[anchorIndex] = lighten(selection[anchorIndex], 0.6);

  const accentIndex = (anchorIndex + Math.max(1, Math.floor(rng() * selection.length))) % selection.length;
  selection[accentIndex] = darken(selection[accentIndex], 0.25);

  const deepIndex = selection.length > 2
    ? (accentIndex + Math.max(1, Math.floor(rng() * selection.length))) % selection.length
    : accentIndex;
  if (deepIndex !== anchorIndex) {
    selection[deepIndex] = darken(selection[deepIndex], 0.55);
  }

  const hasBrightAnchor = selection.some((color) => {
    const { r, g, b } = hexToRgb(color);
    return r > 220 && g > 220 && b > 220;
  });

  if (!hasBrightAnchor) {
    selection[anchorIndex] = lighten(selection[anchorIndex], 0.8);
  }

  const rotated = selection.map((color, index) => {
    const mixWeight = 0.08 + rng() * 0.18;
    const base = mix(color, selection[(index + 1) % selection.length], mixWeight);
    const contrast = index % 2 === 0 ? lighten(base, 0.05 + rng() * 0.1) : darken(base, 0.05 + rng() * 0.1);
    return adjustSaturation(contrast, saturation);
  });

  const rotateBy = Math.floor(rng() * rotated.length);
  const shifted = rotated.slice(rotateBy).concat(rotated.slice(0, rotateBy));

  return shifted.slice(0, safeCount);
}

export function createSegments(colors: string[], seed: number): Segment[] {
  const rng = createRng(seed + 11);
  const weights = colors.map((_, index) => 0.35 + rng() * 1.15 + (index % 3 === 0 ? rng() * 0.5 : 0));
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  const baseRotation = rng() * Math.PI * 2;
  let cursor = baseRotation;
  return colors.map((color, index) => {
    const share = (weights[index] / sum) * Math.PI * 2;
    const jitter = (rng() - 0.5) * share * 0.2;
    const start = cursor + jitter;
    const end = start + share;
    cursor += share;
    return { color, start, end, weight: share / (Math.PI * 2) };
  });
}

export function renderGlob(
  canvas: HTMLCanvasElement,
  palette: string[],
  segments: Segment[],
  settings: GlobSettings,
  seed: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { resolution, blur, rotation, saturation, shape, noise, scale } = settings;

  canvas.width = resolution;
  canvas.height = resolution;
  ctx.clearRect(0, 0, resolution, resolution);

  const blurPx = Math.max(0, Math.round(blur));
  const scaleFactor = Math.max(0.1, Math.min(1, scale));
  const drawRadius = (resolution / 2) * scaleFactor;
  const extra = Math.max(blurPx * 3, resolution * 0.2);
  const offSize = resolution + extra * 2;
  const offCanvas = document.createElement("canvas");
  offCanvas.width = offSize;
  offCanvas.height = offSize;
  const offCtx = offCanvas.getContext("2d");
  if (!offCtx) return;

  const center = offSize / 2;
  offCtx.translate(center, center);

  const segmentCount = segments.length;
  const overlap = Math.PI / 90;
  const rng = createRng(seed + 211);

  offCtx.save();
  offCtx.rotate((rotation * Math.PI) / 180);
  offCtx.globalAlpha = 0.94;

  segments.forEach((segment, index) => {
    const span = segment.end - segment.start;
    const slop = Math.min(span * 0.25, overlap);
    const startAngle = segment.start - slop;
    const endAngle = segment.end + slop;

    const nextSegment = segments[(index + 1) % segmentCount];
    const prevSegment = segments[(index - 1 + segmentCount) % segmentCount];
    const baseColor = adjustSaturation(segment.color, saturation);
    const blendNext = adjustSaturation(mix(segment.color, nextSegment.color, 0.24), saturation);
    const blendPrev = adjustSaturation(mix(segment.color, prevSegment.color, 0.18), saturation);

    const axis = (segment.start + segment.end) / 2 + (rng() - 0.5) * 0.25;
    const startX = Math.cos(axis) * drawRadius;
    const startY = Math.sin(axis) * drawRadius;
    const endX = Math.cos(axis + Math.PI) * drawRadius;
    const endY = Math.sin(axis + Math.PI) * drawRadius;

    const gradient = offCtx.createLinearGradient(startX, startY, endX, endY);
    gradient.addColorStop(0, adjustSaturation(lighten(blendPrev, 0.4), saturation));
    gradient.addColorStop(0.45, adjustSaturation(lighten(baseColor, 0.1), saturation));
    gradient.addColorStop(0.7, blendNext);
    gradient.addColorStop(1, adjustSaturation(darken(baseColor, 0.22), saturation));

    const radiusJitter = drawRadius * (1 + (rng() - 0.5) * 0.05);

    offCtx.fillStyle = gradient;
    offCtx.beginPath();
    offCtx.moveTo(0, 0);
    offCtx.arc(0, 0, radiusJitter, startAngle, endAngle);
    offCtx.closePath();
    offCtx.fill();
  });

  offCtx.restore();

  if (typeof offCtx.resetTransform === "function") {
    offCtx.resetTransform();
  } else {
    offCtx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Preferred: GPU separable Gaussian blur for consistent Safari quality
  const srcToDestScale = resolution / offSize;
  const usedGpu = gpuBlurToCanvas(ctx, offCanvas, blurPx, srcToDestScale, extra);
  if (!usedGpu) {
    // Fallbacks if WebGL unavailable
    const isSafari = typeof navigator !== "undefined" && /\bSafari\//.test(navigator.userAgent) && !/\bChrom(e|ium)\//.test(navigator.userAgent);
    const drawWithCanvasFilter = () => {
      ctx.save();
      if (blurPx > 0.5) {
        ctx.filter = `blur(${blurPx}px)`;
      }
      ctx.drawImage(offCanvas, -extra, -extra, offSize, offSize);
      ctx.filter = "none";
      ctx.restore();
    };
    const drawWithMultiSample = () => {
      if (blurPx <= 0.5) {
        ctx.drawImage(offCanvas, -extra, -extra, offSize, offSize);
        return;
      }
      const radius = Math.max(1, Math.round(blurPx));
      const samples = Math.min(48, Math.max(12, Math.round(radius / 3)));
      const rings = Math.max(2, Math.round(Math.sqrt(samples)));
      const perRing = Math.max(6, Math.round(samples / rings));
      const maxOffset = Math.max(1, Math.round(radius / 6));
      ctx.save();
      ctx.globalAlpha = 1 / (rings * perRing + 1);
      ctx.drawImage(offCanvas, -extra, -extra, offSize, offSize);
      for (let r = 1; r <= rings; r++) {
        const ringRadius = (r / rings) * maxOffset;
        for (let i = 0; i < perRing; i++) {
          const theta = (i / perRing) * Math.PI * 2;
          const dx = Math.cos(theta) * ringRadius;
          const dy = Math.sin(theta) * ringRadius;
          ctx.drawImage(offCanvas, -extra + dx, -extra + dy, offSize, offSize);
        }
      }
      ctx.restore();
    };
    if (!isSafari) {
      drawWithCanvasFilter();
    } else {
      try {
        drawWithCanvasFilter();
        ctx.clearRect(0, 0, resolution, resolution);
        drawWithMultiSample();
      } catch {
        ctx.clearRect(0, 0, resolution, resolution);
        drawWithMultiSample();
      }
    }
  }

  if (noise > 0) {
    const noiseCanvas = document.createElement("canvas");
    noiseCanvas.width = resolution;
    noiseCanvas.height = resolution;
    const noiseCtx = noiseCanvas.getContext("2d");
    if (noiseCtx) {
      const noiseData = noiseCtx.createImageData(resolution, resolution);
      const buffer = noiseData.data;
      const noiseRng = createRng(seed + 911);
      const alpha = Math.min(255, Math.max(0, noise * 110));
      for (let i = 0; i < buffer.length; i += 4) {
        const value = Math.floor(noiseRng() * 255);
        buffer[i] = value;
        buffer[i + 1] = value;
        buffer[i + 2] = value;
        buffer[i + 3] = alpha;
      }
      noiseCtx.putImageData(noiseData, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = "overlay";
      ctx.drawImage(noiseCanvas, 0, 0);
      ctx.restore();
    }
  }

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = resolution;
  maskCanvas.height = resolution;
  const maskCtx = maskCanvas.getContext("2d");
  if (!maskCtx) return;

  const cx = resolution / 2;
  const cy = resolution / 2;
  const maxRadius = drawRadius;

  maskCtx.fillStyle = "#ffffff";
  maskCtx.beginPath();
  if (shape === "rectangle") {
    const baseSize = Math.min(resolution * 0.95, drawRadius * 2);
    const width = baseSize;
    const height = Math.max(baseSize * 0.45, Math.min(baseSize * 0.65, resolution * 0.9));
    maskCtx.rect(cx - width / 2, cy - height / 2, width, height);
  } else {
    maskCtx.arc(cx, cy, maxRadius, 0, Math.PI * 2);
  }
  maskCtx.closePath();
  maskCtx.fill();

  (ctx as CanvasRenderingContext2D).globalCompositeOperation = "destination-in";
  ctx.drawImage(maskCanvas, 0, 0, resolution, resolution);
  (ctx as CanvasRenderingContext2D).globalCompositeOperation = "source-over";

  const sheen = ctx.createRadialGradient(
    resolution * 0.28,
    resolution * 0.3,
    resolution * 0.1,
    resolution * 0.6,
    resolution * 0.7,
    resolution * 0.9,
  );
  sheen.addColorStop(0, "rgba(255,255,255,0.06)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");

  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, resolution, resolution);
  ctx.globalCompositeOperation = "source-over";

  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(maskCanvas, 0, 0, resolution, resolution);
  ctx.globalCompositeOperation = "source-over";
}
