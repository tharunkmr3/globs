import type { ReactNode } from "react";

export default function AppsShell({ children }: { children: ReactNode }) {
  return <div className="relative min-h-screen bg-[#1a1a1c] text-slate-400">{children}</div>;
}
