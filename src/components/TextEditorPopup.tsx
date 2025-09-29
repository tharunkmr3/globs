"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, ChevronDown, Italic, Underline, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TEXT_FONT_OPTIONS, ensureFontsLoaded, getFontOption } from "@/lib/text-fonts";

type TextEditorState = {
  text: string;
  textFont: string;
  textAlign: "left" | "center" | "right";
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
};

type TextEditorPopupProps = {
  open: boolean;
  onClose: () => void;
  anchorRect?: DOMRect | null;
  value: TextEditorState;
  onChange: (updates: Partial<TextEditorState>) => void;
};

const POPUP_WIDTH = 320;
const POPUP_MARGIN = 16;

export default function TextEditorPopup({ open, onClose, anchorRect, value, onChange }: TextEditorPopupProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const positionRef = useRef({ x: 0, y: 0 });
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const wasOpenRef = useRef(false);
  const [isFontListOpen, setFontListOpen] = useState(false);
  const [fontQuery, setFontQuery] = useState("");
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const fontComboboxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    ensureFontsLoaded(TEXT_FONT_OPTIONS.map((option) => option.value));
  }, [open]);

  useEffect(() => {
    if (!open) setFontListOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;

    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 0;
    const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 0;
    const baseX = viewportWidth ? Math.max(POPUP_MARGIN, viewportWidth / 2 - POPUP_WIDTH / 2) : POPUP_MARGIN;
    const baseY = viewportHeight ? Math.max(POPUP_MARGIN, viewportHeight / 2 - 140) : POPUP_MARGIN;

    const next = { x: baseX, y: baseY };
    if (anchorRect && viewportWidth && viewportHeight) {
      const preferredX = anchorRect.right + POPUP_MARGIN;
      const maxX = viewportWidth - POPUP_WIDTH - POPUP_MARGIN;
      next.x = Math.min(Math.max(POPUP_MARGIN, preferredX), Math.max(POPUP_MARGIN, maxX));
      const preferredY = anchorRect.top;
      const maxY = viewportHeight - 200;
      next.y = Math.min(Math.max(POPUP_MARGIN, preferredY), Math.max(POPUP_MARGIN, maxY));
    }

    positionRef.current = next;
    setPosition(next);
    wasOpenRef.current = true;
    setFontListOpen(false);
  }, [open, anchorRect]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target)) return;
      onClose();
    };
    window.addEventListener("mousedown", handlePointerDown);
    return () => window.removeEventListener("mousedown", handlePointerDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!isFontListOpen) {
      setFontQuery("");
      return;
    }
    const input = fontInputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
  }, [isFontListOpen]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const handleInsideClick = (event: MouseEvent) => {
      if (!fontComboboxRef.current) return;
      if (fontComboboxRef.current.contains(event.target as Node)) return;
      setFontListOpen(false);
    };
    node.addEventListener("mousedown", handleInsideClick);
    return () => node.removeEventListener("mousedown", handleInsideClick);
  }, [containerRef]);

  const alignButtons = useMemo(
    () => [
      {
        value: "left" as const,
        label: "Align left",
        icon: AlignLeft,
      },
      {
        value: "center" as const,
        label: "Align center",
        icon: AlignCenter,
      },
      {
        value: "right" as const,
        label: "Align right",
        icon: AlignRight,
      },
    ],
    [],
  );

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startPointer = { x: event.clientX, y: event.clientY };
    const startPosition = positionRef.current;
    const handleMove = (moveEvent: PointerEvent) => {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const dx = moveEvent.clientX - startPointer.x;
      const dy = moveEvent.clientY - startPointer.y;
      let nextX = startPosition.x + dx;
      let nextY = startPosition.y + dy;
      const maxX = Math.max(POPUP_MARGIN, viewportWidth - POPUP_WIDTH - POPUP_MARGIN);
      const maxY = Math.max(POPUP_MARGIN, viewportHeight - POPUP_MARGIN - 80);
      nextX = Math.min(Math.max(POPUP_MARGIN, nextX), maxX);
      nextY = Math.min(Math.max(POPUP_MARGIN, nextY), maxY);
      positionRef.current = { x: nextX, y: nextY };
      setPosition({ x: nextX, y: nextY });
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const activeFont = getFontOption(value.textFont);
  const filteredFonts = useMemo(() => {
    const query = fontQuery.trim().toLowerCase();
    if (!query) return TEXT_FONT_OPTIONS;
    return TEXT_FONT_OPTIONS.filter((option) => {
      const haystack = `${option.label} ${option.value}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [fontQuery]);

  const handleSelectFont = (fontValue: string) => {
    onChange({ textFont: fontValue });
    setFontListOpen(false);
  };

  const handleFontKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFontListOpen(true);
    }
  };

  if (!open) return null;

  return (
    <div
      ref={containerRef}
      className="fixed z-50 w-[280px] select-none text-[13px] text-slate-200"
      style={{ top: `${position.y}px`, left: `${position.x}px` }}
    >
      <div className="overflow-hidden rounded-lg border border-white/5 bg-[#1c1c1f] shadow-2xl">
        <div
          role="presentation"
          onPointerDown={handleDragStart}
          className="flex cursor-grab items-center justify-between border-b border-white/5 bg-[#222225] px-3 py-2"
        >
          <span className="font-medium text-slate-100">Typography</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="size-6 text-slate-200 hover:bg-white/10 hover:text-slate-100"
          >
            <X className="size-3.5" />
          </Button>
        </div>

        <div className="space-y-3 px-3 py-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] tracking-wide text-slate-400">
              <span>Font</span>
              <span className="text-slate-500">{activeFont.label}</span>
            </div>
            <div className="relative" onKeyDown={handleFontKeyDown} ref={fontComboboxRef}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isFontListOpen}
                onClick={() => setFontListOpen((prev) => !prev)}
                className="flex h-8 w-full items-center justify-between rounded-sm border border-white/5 bg-[#222225] px-2 text-left text-[13px] text-slate-100 transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
              >
                <span className="truncate">{activeFont.label}</span>
                <ChevronDown className={`size-3 transition-transform ${isFontListOpen ? "rotate-180" : ""}`} />
              </button>
              {isFontListOpen && (
                <div className="absolute left-0 right-0 z-20 mt-1 rounded-md border border-white/5 bg-[#18181b] shadow-lg">
                  <div className="px-2 py-1.5">
                    <input
                      ref={fontInputRef}
                      value={fontQuery}
                      onChange={(event) => setFontQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          setFontListOpen(false);
                        }
                        if (event.key === "Enter" && filteredFonts.length > 0) {
                          event.preventDefault();
                          handleSelectFont(filteredFonts[0].value);
                        }
                      }}
                      placeholder="Search fonts"
                      className="h-8 w-full rounded-sm border border-white/5 bg-[#222225] px-2 text-[13px] text-slate-100 outline-none"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto py-1" role="listbox">
                    {filteredFonts.length === 0 ? (
                      <div className="px-3 py-2 text-[12px] text-slate-500">No matches</div>
                    ) : (
                      filteredFonts.map((option) => {
                        const isSelected = value.textFont === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => handleSelectFont(option.value)}
                            className={cn(
                              "flex w-full items-center justify-between px-3 py-1.5 text-left text-[13px] transition",
                              isSelected
                                ? "bg-emerald-400/15 text-emerald-100"
                                : "text-slate-200 hover:bg-white/5",
                            )}
                            role="option"
                            aria-selected={isSelected}
                          >
                            <span>{option.label}</span>
                            {isSelected ? <span className="text-[11px]  tracking-wide text-emerald-200">Selected</span> : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <span className="block text-[12px]  tracking-wide text-slate-400">Alignment</span>
              <div className="flex gap-1.5">
                {alignButtons.map(({ value: alignValue, label, icon: Icon }) => {
                  const isActive = value.textAlign === alignValue;
                  return (
                    <button
                      key={alignValue}
                      type="button"
                      onClick={() => onChange({ textAlign: alignValue })}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-sm border text-slate-200 transition",
                        isActive
                          ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-100"
                          : "border-white/5 bg-[#222225] hover:border-white/20 hover:bg-[#2a2a2e]",
                      )}
                      aria-pressed={isActive}
                      aria-label={label}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[12px] tracking-wide text-slate-400">Style</span>
              <div className="flex gap-1.5">
                {[{
                  key: "textBold" as const,
                  icon: Bold,
                  label: "Bold",
                  active: value.textBold,
                }, {
                  key: "textItalic" as const,
                  icon: Italic,
                  label: "Italic",
                }, {
                  key: "textUnderline" as const,
                  icon: Underline,
                  label: "Underline",
                }].map(({ key, icon: Icon, label, active }) => {
                  const isActive = active ?? value[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChange({ [key]: !value[key] } as Partial<TextEditorState>)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-sm border text-slate-200 transition",
                        isActive
                          ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-100"
                          : "border-white/5 bg-[#222225] hover:border-white/20 hover:bg-[#2a2a2e]",
                      )}
                      aria-pressed={isActive}
                      aria-label={label}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] tracking-wide text-slate-400">Text</span>
            <textarea
              rows={5}
              value={value.text}
              onChange={(event) => onChange({ text: event.target.value })}
              className="w-full resize-none rounded-sm border border-white/5 bg-[#222225] px-2 py-2 text-[13px] text-slate-100 outline-none transition focus-visible:border-emerald-400/60 focus-visible:ring-emerald-400/30"
              placeholder="Enter your text"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
