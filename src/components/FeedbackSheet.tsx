"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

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
      className={`absolute right-0 top-full z-50 mt-2 w-80 transition duration-200 ${
        open ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"
      }`}
    >
      <div
        ref={contentRef}
        role="dialog"
        aria-label="Send feedback"
        className={
          "overflow-hidden rounded-xl border border-white/10 bg-black/60 shadow-xl backdrop-blur-sm " +
          "[-webkit-backdrop-filter:blur(6px)]"
        }
        // Safari: ensure prefixed backdrop-filter is applied
        style={{ WebkitBackdropFilter: "blur(6px)" }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-100">Send Feedback</h3>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="rounded-sm border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <X className="size-4" />
          </Button>
        </div>

        <form
          action="https://formsubmit.co/tharunkmr3@gmail.com"
          method="POST"
          className="px-4 py-4 space-y-4"
        >
          <input type="hidden" name="_captcha" value="false" />
          <input type="hidden" name="_template" value="table" />
          <input type="hidden" name="_subject" value="Glob Creator Feedback" />

          <div className="space-y-2">
            <Label htmlFor="subject" className="text-slate-300">Subject</Label>
            <Input id="subject" name="subject" placeholder="Short summary" required className="bg-white/5 text-slate-100 placeholder:text-slate-500 border-white/10" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type" className="text-slate-300">Feedback Type</Label>
            <select
              id="type"
              name="type"
              className="h-9 w-full rounded-md border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
              defaultValue="general"
              required
            >
              <option value="request feature">Request feature</option>
              <option value="report a bug">Report a bug</option>
              <option value="general">General</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-slate-300">Description</Label>
            <textarea
              id="description"
              name="description"
              required
              rows={6}
              placeholder="Describe your feedback..."
              className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="rounded-sm border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-sm border border-emerald-400/60 bg-emerald-400/90 text-slate-900 hover:bg-emerald-300"
            >
              Submit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
