"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

import { apps, getDefaultApp } from "@/config/apps";

type AppSwitcherModalProps = {
  open: boolean;
  onClose: () => void;
};

export default function AppSwitcherModal({ open, onClose }: AppSwitcherModalProps) {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const defaultApp = getDefaultApp();

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!dialogRef.current || dialogRef.current.contains(target)) return;
      onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8">
      <div className="absolute inset-0 bg-black/70" aria-hidden onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Switch application"
        className="relative z-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#1d1d1f]/95 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.6)] backdrop-blur"
      >
        <header className="flex items-center justify-between border-b border-white/5 px-6 py-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Switch app</p>
            <h2 className="text-2xl font-semibold text-white">Creative playground</h2>
            <p className="text-sm text-slate-400">
              Jump into another experience without leaving the canvas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400/60"
            aria-label="Close app switcher"
          >
            <X className="size-4" />
          </button>
        </header>

        <section className="grid gap-5 px-6 py-6 sm:grid-cols-2">
          {apps.map((app) => {
            const targetHref = app.isDefault ? "/" : app.href;
            const isActive = pathname === targetHref || (app.isDefault && pathname === defaultApp?.href);

            return (
              <Link
                key={app.slug}
                href={targetHref}
                onClick={onClose}
                className={`group relative rounded-2xl border border-white/5 bg-white/5 p-6 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white hover:border-white/20 hover:bg-white/10 ${
                  isActive ? "border-white/40 bg-white/10" : ""
                }`}
                style={
                  app.accent
                    ? {
                        borderColor: `${app.accent}40`,
                        boxShadow: `0 24px 60px -32px ${app.accent}66`,
                      }
                    : undefined
                }
              >
                <div className="flex h-full flex-col gap-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-xl font-semibold text-white">{app.name}</h3>
                    {isActive && (
                      <span className="rounded-full border border-emerald-400/50 bg-emerald-400/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-400 group-hover:text-slate-200">{app.description}</p>
                  <span
                    className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition group-hover:text-white"
                    aria-hidden
                  >
                    <span>{isActive ? "Stay here" : "Open"}</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-4 w-4"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10.293 3.293a1 1 0 011.414 0l5 5a1 1 0 01-1.414 1.414L11 6.414V16a1 1 0 11-2 0V6.414L4.707 9.707A1 1 0 013.293 8.293l5-5z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
}
