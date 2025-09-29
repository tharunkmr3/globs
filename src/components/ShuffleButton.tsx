"use client";

import { Button } from "@/components/ui/button";
import { ShuffleIcon } from "lucide-react";

type Props = {
  onShuffle: () => void;
};

export default function ShuffleButton({ onShuffle }: Props) {
  return (
    <div className="mt-8 flex flex-col items-center gap-2">
      <Button
        onClick={onShuffle}
        className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-6 py-2 text-sm text-slate-100 backdrop-blur-md transition hover:border-emerald-400/60 hover:bg-emerald-400/20 hover:text-emerald-100 [-webkit-backdrop-filter:blur(12px)]"
        style={{ WebkitBackdropFilter: "blur(12px)" }}
      >
        <ShuffleIcon className="size-4" /> Shuffle
      </Button>
      <span className="text-xs text-slate-500">Space: Shuffle · C/R/T: Shape</span>
    </div>
  );
}
