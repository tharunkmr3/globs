import type { ComponentType } from "react";

import GlobApp from "@/apps/glob/GlobApp";
import HeadshotApp from "@/apps/headshot/HeadshotApp";

export type AppDescriptor = {
  /** Unique identifier used to reference the app in the registry. */
  slug: string;
  /** URL path segment for the app (e.g. `/glob`). */
  href: string;
  /** Short label shown in the apps launcher. */
  name: string;
  /** Path to SVG or image used as the app icon. */
  icon: string;
  /** One or two sentence description explaining what the app does. */
  description: string;
  /** Optional accent color used for hover/outline states. */
  accent?: string;
  /** Marks the app that should render on the root `/` route. */
  isDefault?: boolean;
};

export const apps: AppDescriptor[] = [
  {
    slug: "headshot",
    href: "/headshot",
    name: "Professional headshots",
    icon: "/headshot.svg",
    description:
      "Upload a photo and let AI retouch lighting, attire, and background for a linkedin-ready headshot.",
    accent: "#34d399",
    isDefault: true,
  },
  {
    slug: "glob",
    href: "/glob",
    name: "Gradient shapes",
    icon: "/gradient_generator.svg",
    description:
      "Generate soft gradient globes from Tailwind colors, blur them to perfection, and export high-res PNGs in one click.",
    accent: "#6366f1",
  },
  
];

export const getDefaultApp = () => apps.find((app) => app.isDefault) ?? apps[0] ?? null;

// Component registry mapping app slugs to their React components
export const appRegistry: Record<string, ComponentType> = {
  glob: GlobApp,
  headshot: HeadshotApp,
};
