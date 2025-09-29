import { adjustSaturation } from "@/lib/glob";
import { fontStackFor } from "@/lib/text-fonts";

const ALIGN_PROPS: Record<"left" | "center" | "right", { textAnchor: "start" | "middle" | "end"; x: number }> = {
  left: { textAnchor: "start", x: 120 },
  center: { textAnchor: "middle", x: 500 },
  right: { textAnchor: "end", x: 880 },
};

export function generateTextSVG({
  resolution,
  text,
  palette,
  rotation,
  blur,
  saturation,
  scale,
  noise,
  textFont,
  textAlign,
  textBold,
  textItalic,
  textUnderline,
}: {
  resolution: number;
  text: string;
  palette: string[];
  rotation: number;
  blur: number;
  saturation: number;
  scale: number;
  noise: number;
  textFont: string;
  textAlign: "left" | "center" | "right";
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
}) {
  const angle = isFinite(rotation) ? ((rotation % 360) + 360) % 360 : 0;
  const satPalette = (palette.length ? palette : ["#ffffff", "#dddddd"]).map((c) =>
    adjustSaturation(c, saturation),
  );
  const stops = satPalette.map((c, i) => {
    const pct = Math.round((i / Math.max(1, palette.length - 1)) * 100);
    return `<stop offset="${pct}%" stop-color="${c}"/>`;
  });

  const blurPx = Math.min(18, Math.max(0, Math.round(blur * 0.14)));
  const fontSize = 130; // within 1000 viewBox
  const lineHeightEm = 1.15;
  const maxBox = 900;
  const avgCharRatio = 0.58;
  const maxCharsPerLine = Math.max(1, Math.floor(maxBox / (fontSize * avgCharRatio)));

  const fontWeight = textBold ? 700 : 400;
  const fontStyle = textItalic ? "italic" : "normal";
  const textDecoration = textUnderline ? "underline" : "none";
  const fontFamily = fontStackFor(textFont);
  const escapedFontFamily = escapeAttr(fontFamily);
  const alignment = ALIGN_PROPS[textAlign] ?? ALIGN_PROPS.center;

  const wrapped: string[] = [];
  (text || "").split(/\n/).forEach((para, pi, arr) => {
    const words = para.trim().length ? para.split(/\s+/) : [""];
    let current = "";
    const lineWidth = (s: string) => s.length * fontSize * avgCharRatio;
    const fits = (s: string) => lineWidth(s) <= maxBox;
    const pushCurrent = () => {
      if (current.length || (wrapped.length && wrapped[wrapped.length - 1] !== "")) wrapped.push(current);
      else if (current.length === 0) wrapped.push("");
      current = "";
    };
    for (const w of words) {
      const candidate = current.length ? current + " " + w : w;
      if (fits(candidate)) { current = candidate; continue; }
      if (!current.length && !fits(w)) {
        let i = 0;
        while (i < w.length) { wrapped.push(w.slice(i, i + maxCharsPerLine)); i += maxCharsPerLine; }
      } else { pushCurrent(); current = w; }
    }
    if (current.length) pushCurrent();
    if (pi < arr.length - 1) { if (wrapped.length === 0 || wrapped[wrapped.length - 1] !== "") wrapped.push(""); }
  });
  const lines = wrapped.length ? wrapped : [""];

  // Build tspans with dy from center
  const tspans = lines
    .map((line, i) => {
      const dy = i === 0 ? `${-(lines.length - 1) / 2 * lineHeightEm}em` : `${lineHeightEm}em`;
      return `<tspan x="${alignment.x}" dy="${dy}">${escapeXml(line)}</tspan>`;
    })
    .join("");

  // Vertical fit only; wrapping handles horizontal
  const approxHeight = Math.max(1, lines.length * lineHeightEm * fontSize);
  const fitScaleY = Math.min(1, maxBox / approxHeight);
  const scaleClamp = Math.max(0.1, Math.min(1, Math.min(scale, fitScaleY)));
  const noiseOpacity = Math.min(0.22, Math.max(0, noise * 0.18));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${resolution}" height="${resolution}" viewBox="0 0 1000 1000">
  <defs>
    <linearGradient id="grad" x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="rotate(${angle} 500 500)">
      ${stops.join("\n")}  
    </linearGradient>
    <filter id="clipBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${blurPx}" result="b" />
      <feComposite in="b" in2="SourceGraphic" operator="in" result="bIn" />
      <feMerge><feMergeNode in="bIn"/></feMerge>
    </filter>
    <filter id="noise" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" result="n" />
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${noiseOpacity} 0" />
    </filter>
    <clipPath id="clip">
      <text x="${alignment.x}" y="50%" text-anchor="${alignment.textAnchor}" dominant-baseline="central" font-size="${fontSize}" font-weight="${fontWeight}" font-family="${escapedFontFamily}" font-style="${fontStyle}" text-decoration="${textDecoration}">
        ${tspans}
      </text>
    </clipPath>
  </defs>
  <g transform="translate(500 500) scale(${scaleClamp}) translate(-500 -500)">
    ${blurPx > 0 ? `<g filter=\"url(#clipBlur)\" opacity=\"0.9\">
      <text x=\"${alignment.x}\" y=\"50%\" text-anchor=\"${alignment.textAnchor}\" dominant-baseline=\"central\" font-size=\"${fontSize}\" font-weight=\"${fontWeight}\" font-family=\"${escapedFontFamily}\" font-style=\"${fontStyle}\" text-decoration=\"${textDecoration}\" fill=\"url(#grad)\">${tspans}</text>
    </g>` : ""}
    <text x=\"${alignment.x}\" y=\"50%\" text-anchor=\"${alignment.textAnchor}\" dominant-baseline=\"central\" font-size=\"${fontSize}\" font-weight=\"${fontWeight}\" font-family=\"${escapedFontFamily}\" font-style=\"${fontStyle}\" text-decoration=\"${textDecoration}\" fill=\"url(#grad)\">${tspans}</text>
    ${noiseOpacity > 0 ? `<g clip-path=\"url(#clip)\" style=\"mix-blend-mode:overlay\"><rect x=\"0\" y=\"0\" width=\"1000\" height=\"1000\" filter=\"url(#noise)\" /></g>` : ""}
  </g>
</svg>`;

  return svg;
}

function escapeXml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function escapeAttr(value: string) {
  return value.replace(/"/g, "&quot;");
}
