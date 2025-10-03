"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronDown, X } from "lucide-react";

type FeedbackSheetProps = {
  open: boolean;
  onClose: () => void;
  // Optional reference to the trigger element to support outside-click logic
  anchorRef?: React.RefObject<HTMLElement | null>;
};

// Acts as a lightweight popover: no backdrop, anchored to trigger area
export default function FeedbackSheet({ open, onClose, anchorRef }: FeedbackSheetProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      if (!open) return;
      const target = e.target as Node;
      const inContent = contentRef.current?.contains(target);
      const inAnchor = anchorRef?.current?.contains?.(target) ?? false;
      if (!inContent && !inAnchor) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose, anchorRef]);

  return (
    <div
      aria-hidden={!open}
      className={`absolute right-0 bottom-full z-50 mb-2 w-[320px] text-[13px] text-slate-200 transition duration-200 ${
        open ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
      }`}
    >
      <div
        ref={contentRef}
        role="dialog"
        aria-label="Send feedback"
        className="overflow-hidden rounded-lg border border-white/5 bg-[#1c1c1f] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/5 bg-[#222225] px-3 py-2">
          <h3 className="text-[13px] font-semibold text-slate-100">Send Feedback</h3>
          <Button
            variant="ghost"
            onClick={onClose}
            className="size-6 rounded-sm  text-slate-200 hover:bg-white/10 hover:text-slate-100 cursor-pointer"
          >
            <X className="size-3.5" />
          </Button>
        </div>

        <form
          action="https://formsubmit.co/tharunkmr3@gmail.com"
          method="POST"
          className="space-y-3 px-3 py-3"
        >
          <input type="hidden" name="_captcha" value="false" />
          <input type="hidden" name="_template" value="table" />
          <input type="hidden" name="_subject" value="Glob Creator Feedback" />

          <div className="space-y-1.5">
            <Label htmlFor="subject" className="text-[12px] tracking-wide text-slate-400">Subject</Label>
            <Input
              id="subject"
              name="subject"
              placeholder="Short summary"
              required
              className="h-8 rounded-sm border border-white/5 bg-[#222225] px-2 text-[13px] text-slate-100 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="type" className="text-[12px] tracking-wide text-slate-400">Feedback Type</Label>
            <div className="relative">
              <select
                id="type"
                name="type"
                defaultValue="general"
                required
                className="h-8 w-full appearance-none rounded-sm border border-white/5 bg-[#222225] px-2 pr-8 text-[13px] text-slate-100 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
              >
                <option value="request feature">Request feature</option>
                <option value="report a bug">Report a bug</option>
                <option value="general">General</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-[12px] tracking-wide text-slate-400">Description</Label>
            <textarea
              id="description"
              name="description"
              required
              rows={6}
              placeholder="Describe your feedback..."
              className="w-full resize-none rounded-sm border border-white/5 bg-[#222225] px-2 py-2 text-[13px] text-slate-100 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClose}
              className="rounded-sm border border-white/5 bg-white/5 px-3 text-slate-200 hover:bg-white/10 hover:text-slate-100"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="rounded-sm border border-emerald-400/60 bg-emerald-400/90 px-3 text-slate-900 hover:bg-emerald-300"
            >
              Submit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
