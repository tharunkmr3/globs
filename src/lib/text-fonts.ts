export type TextFontOption = {
  label: string;
  value: string;
  importUrl: string;
  stack: string;
};

type FontLookup = Record<string, TextFontOption>;

const BASE_STACK = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';
const SERIF_STACK = '"Georgia", "Times New Roman", serif';

export const TEXT_FONT_OPTIONS: TextFontOption[] = [
  {
    label: "Inter",
    value: "Inter",
    importUrl:
      "https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,600;0,800;1,400;1,600;1,800&display=swap",
    stack: '"Inter", ' + BASE_STACK,
  },
  {
    label: "Poppins",
    value: "Poppins",
    importUrl:
      "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap",
    stack: '"Poppins", ' + BASE_STACK,
  },
  {
    label: "Montserrat",
    value: "Montserrat",
    importUrl:
      "https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap",
    stack: '"Montserrat", ' + BASE_STACK,
  },
  {
    label: "Playfair Display",
    value: "Playfair Display",
    importUrl:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap",
    stack: '"Playfair Display", ' + SERIF_STACK,
  },
  {
    label: "DM Sans",
    value: "DM Sans",
    importUrl:
      "https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap",
    stack: '"DM Sans", ' + BASE_STACK,
  },
];

const lookup: FontLookup = TEXT_FONT_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option;
  return acc;
}, {} as FontLookup);

const loadedFonts = new Set<string>();

export const DEFAULT_TEXT_FONT = TEXT_FONT_OPTIONS[0]?.value ?? "Inter";

export function fontStackFor(value: string | undefined) {
  const option = value && lookup[value];
  return option ? option.stack : lookup[DEFAULT_TEXT_FONT].stack;
}

export function ensureFontsLoaded(values: string | string[]) {
  if (typeof document === "undefined") return;
  const list = Array.isArray(values) ? values : [values];
  for (const value of list) {
    const option = lookup[value] ?? lookup[DEFAULT_TEXT_FONT];
    if (loadedFonts.has(option.value)) continue;
    if (option.importUrl.length === 0) continue;
    const existing = document.head.querySelector<HTMLLinkElement>(`link[data-text-font="${option.value}"]`);
    if (existing) {
      loadedFonts.add(option.value);
      continue;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = option.importUrl;
    link.dataset.textFont = option.value;
    document.head.appendChild(link);
    loadedFonts.add(option.value);
  }
}

export function getFontOption(value: string) {
  return lookup[value] ?? lookup[DEFAULT_TEXT_FONT];
}
