"use client";

import { ExternalLink, MessageSquare } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import AppSwitcherModal from "./AppSwitcherModal";
import FeedbackSheet from "./FeedbackSheet";

export default function AppHeader() {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const feedbackBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <header className="w-full">
      <div className="relative mx-auto flex w-full items-center justify-between py-2 px-4">
        <button
          type="button"
          onClick={() => setIsSwitcherOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-transparent px-2 py-1 text-left text-white transition hover:border-white/20 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400/60"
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
        </button>

        {/* Designer credit toast */}
        <div className="whitespace-nowrap rounded-full border border-white/10 bg-black px-3 py-1 text-xs text-slate-200 shadow-lg">
          Designed and developed by{" "}
          <a
            href="https://www.tharunjosh.co"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-100 hover:text-emerald-300"
          >
            Tharun Josh <ExternalLink className="size-3" />
          </a>
        </div>

        {/* Feedback popover trigger + content */}
        <div className="relative">
          <button
            ref={feedbackBtnRef}
            type="button"
            onClick={() => setIsFeedbackOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 shadow hover:bg-white/10 focus-visible:outline-emerald-400/60"
            aria-expanded={isFeedbackOpen}
            aria-haspopup="dialog"
            aria-label="Send feedback"
          >
            <MessageSquare className="size-3.5" />
            Send feedback
          </button>
          {/* Popover content anchored to the trigger */}
          <FeedbackSheet
            open={isFeedbackOpen}
            onClose={() => setIsFeedbackOpen(false)}
            anchorRef={feedbackBtnRef}
          />
        </div>
      </div>

      <AppSwitcherModal open={isSwitcherOpen} onClose={() => setIsSwitcherOpen(false)} />
    </header>
  );
}
