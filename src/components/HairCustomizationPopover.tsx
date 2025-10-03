"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { Brain03Icon, HairDryerIcon, MinusSignIcon } from "@hugeicons-pro/core-stroke-rounded";
import { X, Shell, Waves, Tally4, Feather } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type HairStyle = "none" | "natural" | "professional" | "creative";
type HairLength = "none" | "short" | "medium" | "long";
type HairFlow = "none" | "curly" | "wavy" | "straight";

type HairTabKey = "style" | "flow" | "length";

export type HairCustomization = {
  style: HairStyle;
  length: HairLength;
  flow: HairFlow;
};

type HairCustomizationPopoverProps = {
  value: HairCustomization;
  onChange: (value: HairCustomization) => void;
  children: React.ReactNode;
};

type StyleOption = {
  value: HairStyle;
  icon: React.FC<{ className?: string }>;
  label?: string;
  tooltip?: string;
};

type FlowOption = {
  value: HairFlow;
  icon: React.FC<{ className?: string }>;
  tooltip: string;
};

type LengthOption = {
  value: HairLength;
  label?: string;
  icon?: React.FC<{ className?: string }>;
  tooltip: string;
};

const STYLE_OPTIONS: StyleOption[] = [
  { value: "none", icon: ({ className }) => <HugeiconsIcon icon={MinusSignIcon} className={className} />, tooltip: "None" },
  { value: "natural", icon: ({ className }) => <Feather className={className} />, label: "Natural", tooltip: "Natural" },
  { value: "professional", icon: ({ className }) => <HugeiconsIcon icon={HairDryerIcon} className={className} />, label: "Combed", tooltip: "Combed" },
  { value: "creative", icon: ({ className }) => <HugeiconsIcon icon={Brain03Icon} className={className} />, label: "Creative", tooltip: "Creative" },
];

const LENGTH_OPTIONS: LengthOption[] = [
  { value: "none", icon: ({ className }) => <HugeiconsIcon icon={MinusSignIcon} className={className} />, tooltip: "None" },
  { value: "short", label: "S", tooltip: "Short" },
  { value: "medium", label: "M", tooltip: "Medium" },
  { value: "long", label: "L", tooltip: "Long" },
];

const FLOW_OPTIONS: FlowOption[] = [
  {
    value: "none",
    icon: ({ className }) => <HugeiconsIcon icon={MinusSignIcon} className={className} />,
    tooltip: "None",
  },
  {
    value: "curly",
    icon: ({ className }) => <Shell className={className} />,
    tooltip: "Curly",
  },
  {
    value: "wavy",
    icon: ({ className }) => <Waves className={className} />,
    tooltip: "Wavy",
  },
  {
    value: "straight",
    icon: ({ className }) => <Tally4 className={className} />,
    tooltip: "Straight",
  },
];

const TAB_LABELS: Array<{ key: HairTabKey; label: string }> = [
  { key: "style", label: "Style" },
  { key: "flow", label: "Flow" },
  { key: "length", label: "Length" },
];

const TAB_WIDTHS: Record<HairTabKey, number> = {
  style: 320,
  flow: 268,
  length: 288,
};

export default function HairCustomizationPopover({ value, onChange, children }: HairCustomizationPopoverProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<HairTabKey>("style");

  // Rely on Radix Popover's built-in outside click and Escape handling

  useEffect(() => {
    if (!open) {
      setActiveTab("style");
    }
  }, [open]);

  const tabContent = useMemo(() => {
    if (activeTab === "style") {
      return (
        <ToggleGroup
          type="single"
          value={value.style}
          onValueChange={(next: string) => {
            if (next) onChange({ ...value, style: next as HairStyle });
          }}
          className="inline-flex overflow-hidden rounded-full border border-white/15 bg-black/20 backdrop-blur"
        >
          {STYLE_OPTIONS.map((option) => (
            <Tooltip key={option.value}>
              <TooltipTrigger asChild>
                <ToggleGroupItem
                  value={option.value}
                  className={cn(
                    "min-w-[52px] h-12 gap-2 px-5 text-sm font-medium text-slate-300 transition data-[state=on]:bg-emerald-600 data-[state=on]:text-white hover:data-[state=off]:text-slate-100",
                    option.value === "none" && "min-w-[46px] !px-0"
                  )}
                >
                  <option.icon className="size-4" />
                  {option.label && <span>{option.label}</span>}
                </ToggleGroupItem>
              </TooltipTrigger>
              {option.tooltip && (
                <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                  {option.tooltip}
                </TooltipContent>
              )}
            </Tooltip>
          ))}
        </ToggleGroup>
      );
    }

    if (activeTab === "flow") {
      return (
        <ToggleGroup
          type="single"
          value={value.flow}
          onValueChange={(next: string) => {
            if (next) onChange({ ...value, flow: next as HairFlow });
          }}
          className="inline-flex overflow-hidden rounded-full border border-white/15 bg-black/20 backdrop-blur"
        >
          {FLOW_OPTIONS.map((option) => (
            <Tooltip key={option.value}>
              <TooltipTrigger asChild>
                <ToggleGroupItem
                  value={option.value}
                  className="w-14 h-12 text-slate-300 transition hover:text-slate-100 data-[state=on]:bg-emerald-600 data-[state=on]:text-white"
                >
                  <option.icon className="size-4" />
                </ToggleGroupItem>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                {option.tooltip}
              </TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>
      );
    }

    return (
      <ToggleGroup
        type="single"
        value={value.length}
        onValueChange={(next: string) => {
          if (next) onChange({ ...value, length: next as HairLength });
        }}
        className="inline-flex overflow-hidden rounded-full border border-white/15 bg-black/20 backdrop-blur"
      >
        {LENGTH_OPTIONS.map((option) => (
          <Tooltip key={option.value}>
            <TooltipTrigger asChild>
              <ToggleGroupItem
                value={option.value}
                className={cn(
                  "w-14 text-xs h-12 font-semibold text-slate-300 transition hover:text-slate-100 data-[state=on]:bg-emerald-600 data-[state=on]:text-white",
                  option.value === "none" && "!text-sm"
                )}
              >
                {option.icon ? <option.icon className="size-4" /> : option.label}
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
              {option.tooltip}
            </TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>
    );
  }, [activeTab, onChange, value]);

  return (
    <TooltipProvider delayDuration={150}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {children}
        </PopoverTrigger>
        <PopoverContent
          className="overflow-visible border-none bg-transparent p-0 shadow-none"
          align="center"
          sideOffset={8}
        >
          <motion.div
            initial={{ width: TAB_WIDTHS.style }}
            animate={{ width: TAB_WIDTHS[activeTab] }}
            transition={{
              width: { type: "spring", stiffness: 300, damping: 28, bounce: 0.25 },
            }}
            className="inline-flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#17171a] shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center justify-between border-b border-white/15 px-4 py-2.5">
              <div className="flex items-center gap-1.5 rounded-full bg-white/10 p-1">
                {TAB_LABELS.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={cn(
                        "flex items-center rounded-full px-3 py-1 text-[13px] font-medium text-slate-400 transition",
                        isActive ? "bg-[#3f3f44] text-slate-50 shadow-inner" : "hover:text-slate-200"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex size-8 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/15 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{
                duration: 0.24,
                ease: "easeOut",
              }}
              className="flex flex-col gap-3 p-4"
            >
              {tabContent}
            </motion.div>
          </AnimatePresence>
          </motion.div>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  );
}
