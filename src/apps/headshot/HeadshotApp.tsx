"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import AppHeader from "@/components/AppHeader";
import {
  MorphingDialog,
  MorphingDialogClose,
  MorphingDialogContainer,
  MorphingDialogContent,
  MorphingDialogImage,
  MorphingDialogTrigger,
} from "@/components/motion-primitives/morphing-dialog";
import { Button } from "@/components/ui/button";
import Loader4 from "@/components/ui/loader-4";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Download, ImageIcon, LoaderPinwheel, Palette, RefreshCw, Scissors, Shirt, Sparkles, Trash2, UploadCloud, Wand2, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"];
const MAX_UPLOAD_MB = 15;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const MAX_TOAST_WORDS = 10;

const HEIC_MIME_PATTERN = /^image\/hei[cf]/i;

type HeicConverter = (options: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]>;

const HEADSHOT_PROMPT_BASE =
  "Retouch this portrait into a polished, studio-quality 1:1 professional headshot. Center the subject, balance the lighting, keep the expression natural, and return a square composition ready for business profiles.";

const VARIANT_PROMPTS = {
  changeHair:
    "Refine the hair with a clean, camera-ready style that looks professionally groomed and suits a corporate setting.",
  changeClothing: "Swap the outfit for a tailored blazer or business-appropriate attire with neutral colors and crisp details.",
  changeBackground: "Replace the background with a softly lit, neutral studio backdrop that keeps focus on the subject.",
  touchUp: "Perform subtle touch ups to smooth skin, reduce blemishes, and enhance overall polish without losing realism.",
} as const;

type VariantModifier = keyof typeof VARIANT_PROMPTS;

const VARIANT_OPTIONS: Array<{
  key: VariantModifier;
  label: string;
  tooltip: string;
  Icon: LucideIcon;
}> = [
  { key: "changeHair", label: "Change hair", tooltip: "Change hair", Icon: Scissors },
  { key: "changeClothing", label: "Change clothing", tooltip: "Change clothing", Icon: Shirt },
  { key: "changeBackground", label: "Change background", tooltip: "Change background", Icon: Palette },
  { key: "touchUp", label: "Touch up", tooltip: "Touch up", Icon: Sparkles },
];

function isProbablyImage(value: unknown): value is string {
  return typeof value === "string" && (value.startsWith("http") || value.startsWith("data:"));
}

async function convertHeicToJpeg(file: File): Promise<File> {
  const converterModule = await import("heic2any");
  const heic2any = (converterModule.default ?? converterModule) as HeicConverter;
  const output = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
  const blob = Array.isArray(output) ? output[0] : output;
  const baseName = file.name.replace(/\.(heic|heif)$/i, "").trim() || "upload";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}

const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Size unknown";
  const units = ["B", "KB", "MB", "GB"] as const;
  let index = 0;
  let value = bytes;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[index]}`;
};

const estimateDataUrlBytes = (dataUrl: string) => {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return null;
  const base64 = dataUrl.slice(comma + 1).replace(/=+$/, "");
  return Math.floor((base64.length * 3) / 4);
};

const describeImage = (image: string, fallbackName: string) => {
  if (image.startsWith("data:")) {
    const bytes = estimateDataUrlBytes(image);
    return { name: fallbackName, size: bytes ? formatBytes(bytes) : "Size unknown" };
  }

  try {
    const url = new URL(image);
    const rawName = decodeURIComponent(url.pathname.split("/").pop() ?? "");
    return {
      name: rawName || fallbackName,
      size: "Remote size unknown",
    };
  } catch {
    return { name: fallbackName, size: "Size unknown" };
  }
};

const trimToastMessage = (message: string) => {
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed) return "Action completed";
  const words = trimmed.split(" ");
  if (words.length <= MAX_TOAST_WORDS) return trimmed;
  return `${words.slice(0, MAX_TOAST_WORDS).join(" ")}…`;
};

const showErrorToast = (message: string) => {
  const short = trimToastMessage(message);
  toast.error(short, {
    className:
      "!flex !items-center !justify-between !gap-3 !rounded-md !border !border-red-400/60 !bg-red-600/95 !text-white !px-3.5 !py-2 !shadow-lg",
  });
};

const showSuccessToast = (message: string) => {
  const short = trimToastMessage(message);
  toast.success(short, {
    className:
      "!flex !items-center !justify-between !gap-3 !rounded-md !border !border-emerald-300/60 !bg-emerald-500/95 !text-emerald-950 !px-3.5 !py-2",
  });
};

const showInfoToast = (message: string) => {
  const short = trimToastMessage(message);
  toast.message(short, {
    className:
      "!flex !items-center !justify-between !gap-3 !rounded-md !border !border-white/12 !bg-[#16161d]/95 !text-white !px-3.5 !py-2",
  });
};

export default function HeadshotApp() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [modifierSelections, setModifierSelections] = useState<Record<VariantModifier, boolean>>({
    changeHair: false,
    changeClothing: false,
    changeBackground: false,
    touchUp: false,
  });

  const toggleModifier = useCallback((key: VariantModifier) => {
    setModifierSelections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const buildPrompt = useCallback(() => {
    const activeInstructions = Object.entries(modifierSelections)
      .filter(([, isActive]) => isActive)
      .map(([key]) => VARIANT_PROMPTS[key as VariantModifier]);

    if (activeInstructions.length === 0) {
      return HEADSHOT_PROMPT_BASE;
    }

    return `${HEADSHOT_PROMPT_BASE} ${activeInstructions.join(" ")}`;
  }, [modifierSelections]);

  const triggerFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const revokePreview = useCallback((url: string | null) => {
    if (url && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }, []);

  const resetState = useCallback(() => {
    setSourceFile(null);
    setResults([]);
    setSourcePreview((prev) => {
      revokePreview(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    showInfoToast("Session cleared");
  }, [revokePreview]);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      if (!file) return;

      if (!ACCEPTED_TYPES.includes(file.type)) {
        showErrorToast("Use JPG, PNG, HEIC, or WebP files.");
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        showErrorToast("File too large. Max 15MB.");
        return;
      }

      let preparedFile = file;
      if (HEIC_MIME_PATTERN.test(file.type)) {
        try {
          preparedFile = await convertHeicToJpeg(file);
        } catch (conversionError) {
          const message =
            conversionError instanceof Error
              ? conversionError.message
              : "Unable to convert HEIC image. Try uploading as JPG or PNG.";
          showErrorToast(message);
          return;
        }

        if (preparedFile.size > MAX_UPLOAD_BYTES) {
          showErrorToast("Converted image exceeds 15MB limit.");
          return;
        }
      }

      revokePreview(sourcePreview);

      const previewUrl = URL.createObjectURL(preparedFile);
      setSourceFile(preparedFile);
      setSourcePreview(previewUrl);
      setResults([]);
      showSuccessToast("Photo uploaded");
    },
    [revokePreview, sourcePreview],
  );

  const requestHeadshot = useCallback(
    async (
      file: File,
      {
        startToast,
        successToast,
        prompt,
      }: {
        startToast?: string;
        successToast: string;
        prompt: string;
      },
    ) => {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("prompt", prompt);

      setIsGenerating(true);
      if (startToast) {
        showInfoToast(startToast);
      }

      try {
        const response = await fetch("/api/headshot", {
          method: "POST",
          body: formData,
        });

        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch (innerError) {
          if (!response.ok) {
            throw new Error("Nano Banana returned an invalid response.");
          }
          throw innerError instanceof Error ? innerError : new Error("Unexpected response from Nano Banana.");
        }

        if (!response.ok) {
          const message =
            (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
              ? (payload as { error: string }).error
              : null) ?? "Failed to generate the headshot.";
          throw new Error(message);
        }

        const candidate = (() => {
          if (!payload || typeof payload !== "object") return null;
          if ("imageUrl" in payload && typeof (payload as { imageUrl?: unknown }).imageUrl === "string") {
            return (payload as { imageUrl: string }).imageUrl;
          }
          if ("image" in payload && typeof (payload as { image?: unknown }).image === "string") {
            return (payload as { image: string }).image;
          }
          if ("imageDataUrl" in payload && typeof (payload as { imageDataUrl?: unknown }).imageDataUrl === "string") {
            return (payload as { imageDataUrl: string }).imageDataUrl;
          }
          if ("output" in payload && Array.isArray((payload as { output?: unknown }).output)) {
            const first = (payload as { output: unknown[] }).output[0];
            if (typeof first === "string") return first;
          }
          if ("data" in payload && payload.data && typeof payload.data === "object") {
            const data = payload.data as Record<string, unknown>;
            if (typeof data.imageUrl === "string") return data.imageUrl;
            if (Array.isArray(data.images) && typeof data.images[0] === "string") return data.images[0];
          }
          return null;
        })();

        if (!isProbablyImage(candidate)) {
          throw new Error("Nano Banana did not return an image URL.");
        }

        setResults((prev) => [...prev, candidate]);
        showSuccessToast(successToast);
      } catch (generationError) {
        const message =
          generationError instanceof Error
            ? generationError.message
            : "Something went wrong while generating your headshot.";
        showErrorToast(message);
      } finally {
        setIsGenerating(false);
      }
    },
    [],
  );

  const handleGenerateFromSource = useCallback(async () => {
    if (!sourceFile) {
      showErrorToast("Upload a photo first.");
      return;
    }

    await requestHeadshot(sourceFile, {
      startToast: "Generating headshot",
      successToast: "Headshot ready",
      prompt: buildPrompt(),
    });
  }, [buildPrompt, requestHeadshot, sourceFile]);

  const resolveImageToFile = useCallback(async (image: string) => {
    if (image.startsWith("data:")) {
      const [meta, base64] = image.split(",", 2);
      const mime = meta.match(/data:(.*?);/)?.[1] ?? "image/png";
      const binary = atob(base64 ?? "");
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new File([bytes], `headshot-source-${Date.now()}.png`, { type: mime });
    }

    const response = await fetch(image, { mode: "cors" });
    if (!response.ok) {
      throw new Error("Unable to fetch the image for variant generation.");
    }
    const blob = await response.blob();
    const type = blob.type || "image/png";
    const extension = type.split("/")[1] ?? "png";
    return new File([blob], `headshot-source-${Date.now()}.${extension}`, { type });
  }, []);

  const handleVariantFromImage = useCallback(
    async (image: string) => {
      if (isGenerating) return;
      try {
        const file = await resolveImageToFile(image);
        await requestHeadshot(file, {
          startToast: "Remixing headshot",
          successToast: "Variant ready",
          prompt: buildPrompt(),
        });
      } catch (variantError) {
        const message =
          variantError instanceof Error
            ? variantError.message
            : "Unable to create a variant from that image.";
        showErrorToast(message);
      }
    },
    [buildPrompt, isGenerating, requestHeadshot, resolveImageToFile],
  );

  const handleDownloadImage = useCallback(
    async (image: string | null) => {
      if (!image) return;

      setIsDownloading(true);
      try {
        if (image.startsWith("data:")) {
          const anchor = document.createElement("a");
          anchor.href = image;
          anchor.download = `nano-banana-headshot-${Date.now()}.png`;
          anchor.rel = "noopener";
          anchor.click();
          return;
        }

        const response = await fetch(image);
        if (!response.ok) {
          throw new Error("Unable to download the generated headshot.");
        }
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = blobUrl;
        anchor.download = `nano-banana-headshot-${Date.now()}.png`;
        anchor.rel = "noopener";
        anchor.click();
        URL.revokeObjectURL(blobUrl);
        showSuccessToast("Download ready");
      } catch (downloadError) {
        const message =
          downloadError instanceof Error ? downloadError.message : "Download failed. Try saving from the preview.";
        showErrorToast(message);
      } finally {
        setIsDownloading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        handleGenerateFromSource();
      }

      if (event.code === "KeyN") {
        event.preventDefault();
        triggerFileDialog();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleGenerateFromSource, triggerFileDialog]);

  const showEmptyState = results.length === 0 && !isGenerating;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="relative z-10 flex min-h-screen flex-col bg-[#1a1a1c] text-slate-200">
        
        <div className="flex flex-1">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            className="hidden"
            onChange={handleFileChange}
          />

          <div className="flex-1 flex flex-col overflow-y-auto">
          <AppHeader />
            <div className="flex flex-col gap-8 flex-1 w-full max-w-5xl mx-auto py-10">
              
            <div className="flex flex-1 flex-wrap content-end justify-end gap-px">
              {showEmptyState ? (
                <div className="flex w-full flex-col h-full items-center justify-center gap-3 rounded-xl px-6 py-12 text-center">
                  <ImageIcon className="size-10 text-slate-500" />
                  <div className="space-y-1 text-sm text-slate-400">
                    <p>Upload a photo to generate your first headshot.</p>
                    <p className="text-xs text-slate-500">Use the upload button or press N.</p>
                  </div>
                </div>
              ) : (
                <>
                  {results.map((image, index) => {
                    const meta = describeImage(image, `Variant ${index + 1}`);
                    return (
                      <MorphingDialog
                        key={`${image}-${index}`}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                      >
                        <div className="group relative flex aspect-square w-full max-w-[255px] items-center justify-center overflow-hidden border border-white/10 bg-black/20 transition hover:border-emerald-300/60">
                          <MorphingDialogTrigger className="absolute inset-0 h-full w-full cursor-zoom-in">
                            <MorphingDialogImage
                              src={image}
                              alt="Generated headshot"
                              className="h-full w-full object-cover object-center"
                            />
                          </MorphingDialogTrigger>
                          <div className="pointer-events-none absolute inset-0 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100" />
                          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-3 py-2 opacity-0 transition-opacity group-hover:opacity-100">
                            <div className="flex justify-end gap-2">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      handleVariantFromImage(image);
                                    }}
                                    disabled={isGenerating}
                                    className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-slate-200 transition hover:border-emerald-300/60 hover:text-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <RefreshCw className="size-4" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="border-white/20 bg-black/80 text-xs text-slate-100">
                                  New variant from image
                                </TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      handleDownloadImage(image);
                                    }}
                                    disabled={isDownloading}
                                    className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-slate-200 transition hover:border-emerald-300/60 hover:text-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <Download className="size-4" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="border-white/20 bg-black/80 text-xs text-slate-100">
                                  Download
                                </TooltipContent>
                              </Tooltip>
                            </div>
                            <div className="pointer-events-none flex flex-col text-[11px] text-slate-200">
                              <span className="font-medium text-white">{meta.name}</span>
                              <span>{meta.size}</span>
                            </div>
                          </div>
                        </div>
                        <MorphingDialogContainer>
                          <MorphingDialogContent className="relative">
                            <MorphingDialogImage
                              src={image}
                              alt="Generated headshot"
                              className="h-auto w-full max-h-[85vh] object-contain"
                            />
                          </MorphingDialogContent>
                          <MorphingDialogClose className="fixed right-6 top-6 h-fit w-fit rounded-full border border-white/30 bg-black/70 p-2 text-white transition hover:text-emerald-100">
                            <X className="h-4 w-4" />
                          </MorphingDialogClose>
                        </MorphingDialogContainer>
                      </MorphingDialog>
                    );
                  })}
                  {isGenerating && (
                    <div className="group relative flex aspect-square w-full max-w-[255px] items-center justify-center overflow-hidden border border-white/10 bg-black/20">
                      <Loader4 />
                      <div className="absolute inset-x-0 bottom-3 flex justify-center text-xs font-medium text-emerald-300">
                        Generating…
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-full bg-white/10 p-4 pr-6">
                <div className="flex items-center gap-4">
                  {sourcePreview ? (
                    <MorphingDialog transition={{ duration: 0.3, ease: "easeInOut" }}>
                      <div className="group relative flex size-[50px] min-h-[50px] min-w-[50px] items-center justify-center overflow-hidden rounded-full border border-white/15 bg-black/25 text-slate-400 transition hover:border-emerald-300/60">
                        <MorphingDialogTrigger className="absolute inset-0 h-full w-full rounded-full cursor-zoom-in">
                          <MorphingDialogImage
                            src={sourcePreview}
                            alt="Uploaded reference"
                            className="h-full w-full rounded-full object-cover"
                          />
                        </MorphingDialogTrigger>
                        <div className="pointer-events-none absolute inset-0 rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                      <MorphingDialogContainer>
                        <MorphingDialogContent className="relative">
                          <MorphingDialogImage
                            src={sourcePreview}
                            alt="Uploaded reference"
                            className="h-auto w-full max-h-[85vh] object-contain"
                          />
                        </MorphingDialogContent>
                        <MorphingDialogClose className="fixed right-6 top-6 h-fit w-fit rounded-full border border-white/30 bg-black/70 p-2 text-white transition hover:text-emerald-100">
                          <X className="h-4 w-4" />
                        </MorphingDialogClose>
                      </MorphingDialogContainer>
                    </MorphingDialog>
                  ) : null}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={triggerFileDialog}
                            className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/25 text-slate-200 transition hover:border-emerald-300/60 hover:text-emerald-100"
                          >
                            <UploadCloud className="size-4" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="border-white/20 bg-black/80 text-xs text-slate-100">
                          Upload photo
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={resetState}
                            disabled={!sourcePreview && results.length === 0}
                            className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/25 text-slate-200 transition hover:border-red-400/60 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="border-white/20 bg-black/80 text-xs text-slate-100">
                          Reset session
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                </div>
                <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                  {VARIANT_OPTIONS.map(({ key, label, Icon }) => {
                    const isActive = modifierSelections[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleModifier(key)}
                        aria-pressed={isActive}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition",
                          isActive
                            ? "border-emerald-300/60 bg-emerald-500/10 text-emerald-100"
                            : "border-white/15 bg-black/25 text-slate-200 hover:border-emerald-300/60 hover:text-emerald-100",
                        )}
                      >
                        <Icon className="size-4" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                  <Button
                    type="button"
                    onClick={handleGenerateFromSource}
                    disabled={!sourceFile || isGenerating}
                    variant="outline"
                    className="flex items-center gap-2 rounded-full border border-white/15 bg-transparent px-5 py-2 text-sm text-slate-100 transition hover:bg-emerald-500/10 hover:border-emerald-300/60 hover:text-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? <LoaderPinwheel className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
                    {isGenerating ? "Generating…" : "Generate variant"}
                  </Button>
                </div>
              </div>


            </div>
          </div>

        </div>

      </div>
    </TooltipProvider>
  );
}
