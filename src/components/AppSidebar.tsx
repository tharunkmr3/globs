"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { apps, getDefaultApp } from "@/apps/registry";
import { cn } from "@/lib/utils";

export default function AppSidebar() {
  const pathname = usePathname() ?? "/";
  const defaultApp = getDefaultApp();

  const resolvedPath = pathname === "/" && defaultApp ? defaultApp.href : pathname;
  const currentApp =
    apps.find((app) =>
      resolvedPath === app.href || resolvedPath.startsWith(`${app.href}/`),
    ) ?? defaultApp ?? null;

  return (
    <aside className="relative z-30 flex w-full flex-col border-b border-white/5 bg-[#111112] h-full sm:w-64 sm:border-b-0 sm:border-r">
      <div className="flex items-center gap-3 px-4 py-4 sm:px-5 sm:py-6">
        <Link href="/" className="inline-flex items-center">
          <Image
            src="/logo_full_gradient.svg"
            alt="Creative Playground"
            width={160}
            height={36}
            priority
            className="h-7 w-auto"
          />
        </Link>
      </div>

      <div className="px-4 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
        Apps
      </div>

      <nav className="mt-2 flex flex-row gap-2 overflow-x-auto px-2 pb-3 sm:mt-4 sm:flex-1 sm:flex-col sm:gap-1.5 sm:overflow-y-auto sm:px-3 sm:pb-6">
        {apps.map((app) => {
          const targetHref = app.isDefault ? "/" : app.href;
          const isActive = currentApp?.slug === app.slug;

          return (
            <Link
              key={app.slug}
              href={targetHref}
              className={cn(
                "group relative flex min-w-[160px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:min-w-0",
                isActive
                  ? "bg-white/10 text-white"
                  : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-md bg-[#1e1e27] text-slate-300 transition-colors",
                  isActive ? "bg-white/20 text-white" : "group-hover:bg-white/10 group-hover:text-white",
                )}
              >
                <Image
                  src={app.icon}
                  alt={`${app.name} icon`}
                  width={28}
                  height={28}
                  className="h-7 w-7 object-contain"
                />
              </span>
              <span className="truncate text-sm font-medium">{app.name}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
