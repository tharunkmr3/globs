# Glob Creator

Generate lush gradient orbs using Tailwind-inspired palettes, bloom them with controllable blur, and export crisp PNGs for branding, hero cards, or dashboards. The UI is built with Next.js App Router, Tailwind v4, and shadcn/ui components.

## Features

- Randomized color palettes sourced from Tailwind-like swatches with seeded shuffling.
- Fine-grained controls for stop count, blur strength, saturation, rotation, and export resolution.
- Live high-resolution canvas preview with themed backgrounds and SaaS-inspired styling.
- One-click PNG export with custom file naming.

## Getting Started

Install dependencies and launch the dev server:

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser to start crafting gradients. Adjust the sliders, shuffle the palette, and download your glob once you are happy with the result.

## Available Scripts

- `npm run dev` – start the development server with hot reload.
- `npm run build` – create an optimized production build.
- `npm run start` – run the production build locally.
- `npm run lint` – lint the project with ESLint.

## Tech Stack

- Next.js 15 (App Router, TypeScript)
- Tailwind CSS v4
- shadcn/ui component primitives
- Canvas 2D rendering for gradient generation

## Folder Structure

- `src/app/page.tsx` – main UI, controls, and rendering pipeline.
- `src/components/ui` – shadcn/ui component exports used across the app.
- `src/lib/utils.ts` – helper utilities provided by shadcn init.

Feel free to extend the generator with presets, SVG export, or a gallery of saved globs.
