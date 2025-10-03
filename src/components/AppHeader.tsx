"use client";

import { ChevronDown } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { apps, getDefaultApp } from "@/apps/registry";
import AppSwitcherModal from "./AppSwitcherModal";

export default function AppHeader() {
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const pathname = usePathname();

  // Extract app slug from pathname and find app details
  const appSlug = pathname?.split('/')[1] || '';
  const currentApp = apps.find(app => app.slug === appSlug) || (pathname === '/' ? getDefaultApp() : undefined);

  return (
    <header className="w-full">
      <div className="relative mx-auto flex w-full items-center justify-between py-2 px-4">
        <button
          type="button"
          onClick={() => setIsSwitcherOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-transparent px-2 py-1 text-left text-white transition hover:border-white/20 hover:bg-white/5 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-emerald-400/60"
          aria-haspopup="dialog"
          aria-expanded={isSwitcherOpen}
          aria-label="Open app switcher"
        >
          <Image
            src="/logo_full_gradient.svg"
            alt="Creative Playground"
            width={160}
            height={36}
            priority
            className="h-7 w-auto"
          />
          <ChevronDown className="size-4 text-slate-400" />
        </button>

        {currentApp && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm text-slate-400 title-case">
            {currentApp.name}
          </div>
        )}
      </div>

      <AppSwitcherModal open={isSwitcherOpen} onClose={() => setIsSwitcherOpen(false)} />
    </header>
  );
}
