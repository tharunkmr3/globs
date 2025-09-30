export type AppDescriptor = {
  /** Unique identifier used to reference the app in the registry. */
  slug: string;
  /** URL path segment for the app (e.g. `/glob`). */
  href: string;
  /** Short label shown in the apps launcher. */
  name: string;
  /** One or two sentence description explaining what the app does. */
  description: string;
  /** Optional accent color used for hover/outline states. */
  accent?: string;
  /** Marks the app that should render on the root `/` route. */
  isDefault?: boolean;
};

export const apps: AppDescriptor[] = [
  {
    slug: "glob",
    href: "/glob",
    name: "Glob Creator",
    description:
      "Generate soft gradient globes from Tailwind colors, blur them to perfection, and export high-res PNGs in one click.",
    accent: "#6366f1",
    isDefault: true,
  },
  {
    slug: "headshot",
    href: "/headshot",
    name: "Headshot Creator",
    description:
      "Upload a photo and let Nano Banana retouch lighting, attire, and background for a studio-ready portrait.",
    accent: "#34d399",
  },
];

export const getDefaultApp = () => apps.find((app) => app.isDefault) ?? apps[0] ?? null;
