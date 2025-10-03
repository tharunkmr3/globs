"use client";

import { ExternalLink, MessageSquare } from "lucide-react";
import { useRef, useState } from "react";

import FeedbackSheet from "./FeedbackSheet";

export default function AppFooter() {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const feedbackBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <footer className="w-full border-t border-[#1f1f1f] bg-black h-[36px]">
      <div className="relative mx-auto flex h-full w-full items-center justify-between px-4">
        {/* Left: Designer credit */}
        <div className="text-xs text-slate-200">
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

        {/* Right: Credits and Feedback */}
        <div className="relative flex items-center gap-4">
          {/* Credits - text only for now */}
          <div className="text-xs text-slate-200">$2.0 remaining</div>

          {/* Feedback button */}
          <button
            ref={feedbackBtnRef}
            type="button"
            onClick={() => setIsFeedbackOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 shadow hover:bg-white/10 focus-visible:outline-emerald-400/60"
            aria-expanded={isFeedbackOpen}
            aria-haspopup="dialog"
            aria-label="Send feedback"
          >
            <MessageSquare className="size-3 mt-px" />
            Send feedback
          </button>

          <FeedbackSheet
            open={isFeedbackOpen}
            onClose={() => setIsFeedbackOpen(false)}
            anchorRef={feedbackBtnRef}
          />
        </div>
      </div>
    </footer>
  );
}
