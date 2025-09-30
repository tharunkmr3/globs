import type { ComponentType } from "react";

import GlobApp from "@/apps/glob/GlobApp";
import HeadshotApp from "@/apps/headshot/HeadshotApp";

export const appRegistry: Record<string, ComponentType> = {
  glob: GlobApp,
  headshot: HeadshotApp,
};
