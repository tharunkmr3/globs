import type { ReactNode } from "react";

import AppsShell from "@/components/AppsShell";

export default function AppsLayout({ children }: { children: ReactNode }) {
  return <AppsShell>{children}</AppsShell>;
}
