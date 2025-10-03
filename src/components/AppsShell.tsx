import type { ReactNode } from "react";

import AppFooter from "./AppFooter";

export default function AppsShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-[#1a1a1c] text-slate-400">
      <div className="flex-1 overflow-hidden">{children}</div>
      <AppFooter />
    </div>
  );
}
