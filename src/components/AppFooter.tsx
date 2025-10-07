"use client";

import { ExternalLink, MessageSquare } from "lucide-react";
import { useRef, useState } from "react";

import FeedbackSheet from "./FeedbackSheet";

export default function AppFooter() {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const feedbackBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <footer className="fixed bottom-0 z-[60] w-full border-t border-[#1f1f1f] bg-black/95 backdrop-blur">
      <div className="mx-auto flex w-full items-center justify-between px-2 h-7">
        <div className="text-xs text-slate-400">
          Designed and developed by{" "}
          <a
            href="https://www.tharunjosh.co"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-400 transition-colors hover:text-emerald-300"
          >
            Tharun Josh <ExternalLink className="size-3" />
          </a>
        </div>

        <div className="relative">
          <button
            ref={feedbackBtnRef}
            type="button"
            onClick={() => setIsFeedbackOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-emerald-300 cursor-pointer"
            aria-expanded={isFeedbackOpen}
            aria-haspopup="dialog"
            aria-label="Send feedback"
          >
            <MessageSquare className="mt-px size-3" />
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

