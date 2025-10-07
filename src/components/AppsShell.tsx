import type { ReactNode } from "react";

import AppFooter from "./AppFooter";
import AppHeader from "./AppHeader";
import AppSidebar from "./AppSidebar";

export default function AppsShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#1a1a1c] text-slate-400 overflow-hidden">
      <AppHeader />
      <div className="flex flex-1 flex-col sm:flex-row">
        <AppSidebar />
        <div className="flex h-[calc(100vh-44px)] flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden">{children}</div>
        </div>
      </div>
      <AppFooter />
    </div>
  );
}
