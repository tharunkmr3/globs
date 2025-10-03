"use client";

import { createContext, useContext, useId } from "react";
import { cn } from "@/lib/utils";

type ToggleGroupContextValue = {
  value: string | null;
  onValueChange?: (nextValue: string) => void;
  groupId: string;
};

const ToggleGroupContext = createContext<ToggleGroupContextValue | null>(null);

type ToggleGroupProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string | null;
  onValueChange?: (nextValue: string) => void;
  type?: "single";
};

const ToggleGroup = ({ value, onValueChange, className, children, ...props }: ToggleGroupProps) => {
  const groupId = useId();

  return (
    <ToggleGroupContext.Provider value={{ value, onValueChange, groupId }}>
      <div role="group" className={cn("inline-flex rounded-full", className)} {...props}>
        {children}
      </div>
    </ToggleGroupContext.Provider>
  );
};

type ToggleGroupItemProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  value: string;
};

const ToggleGroupItem = ({ value, className, onClick, children, ...props }: ToggleGroupItemProps) => {
  const context = useContext(ToggleGroupContext);
  const isOn = context?.value === value;

  return (
    <button
      type="button"
      data-state={isOn ? "on" : "off"}
      aria-pressed={isOn}
      id={`${context?.groupId ?? "toggle"}-${value}`}
      className={cn(
        "inline-flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      onClick={(event) => {
        onClick?.(event);
        if (!context) return;
        context.onValueChange?.(value);
      }}
      {...props}
    >
      {children}
    </button>
  );
};

export { ToggleGroup, ToggleGroupItem };

