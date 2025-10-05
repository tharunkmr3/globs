"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import AppHeader from "@/components/AppHeader";
import { HugeiconsIcon } from '@hugeicons/react'
import { AiIdeaIcon, AiImageIcon, Camera02Icon, ColorsIcon, HairDryerIcon, MinusSignIcon, Suit01Icon, TShirtIcon } from '@hugeicons-pro/core-stroke-rounded'
import {
  MorphingDialog,
  MorphingDialogClose,
  MorphingDialogContainer,
  MorphingDialogContent,
  MorphingDialogImage,
  MorphingDialogTrigger,
} from "@/components/motion-primitives/morphing-dialog";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import Loader4 from "@/components/ui/loader-4";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Download, LoaderPinwheel, X, RefreshCw, Shell, Waves, Tally4, Feather, Plus, Replace } from "lucide-react";
import type { HairCustomization } from "@/components/HairCustomizationPopover";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import AuthModal from "@/components/AuthModal";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"];
const MAX_UPLOAD_MB = 15;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const MAX_TOAST_WORDS = 10;

const HEIC_MIME_PATTERN = /^image\/hei[cf]/i;

type HeicConverter = (options: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]>;

const HEADSHOT_PROMPT_BASE =
  "Retouch this portrait into a polished, studio-quality 1:1 professional headshot. Center the subject, balance the lighting, keep the expression natural, and return a square composition ready for business profiles.";

type HairStyleOption = {
  value: HairCustomization["style"];
  icon: typeof MinusSignIcon | typeof Feather;
  label?: string;
  tooltip?: string;
};

type HairFlowOption = {
  value: HairCustomization["flow"];
  icon: (props: { className?: string }) => React.ReactNode;
  tooltip: string;
};

type HairLengthOption = {
  value: HairCustomization["length"];
  label?: string;
  icon?: (props: { className?: string }) => React.ReactNode;
  tooltip: string;
};

type ClothingOptionValue = "none" | "professional" | "casual" | "creative";
type BackgroundOptionValue = "studio" | "bold" | "image";
type ImageLocationValue = "outdoor" | "indoor" | "random";

type ClothingOption = {
  value: ClothingOptionValue;
  icon: typeof MinusSignIcon;
  tooltip: string;
};

type BackgroundOption = {
  value: BackgroundOptionValue;
  icon: typeof MinusSignIcon;
  tooltip: string;
};

const HAIR_STYLE_OPTIONS: HairStyleOption[] = [
  { value: "none", icon: MinusSignIcon, tooltip: "Unchanged" },
  { value: "natural", icon: Feather, label: "Natural", tooltip: "Natural" },
  { value: "professional", icon: HairDryerIcon, label: "Combed", tooltip: "Combed" },
  { value: "creative", icon: AiIdeaIcon, label: "Creative", tooltip: "Creative" },
];

const HAIR_FLOW_OPTIONS: HairFlowOption[] = [
  {
    value: "none",
    icon: ({ className }) => <HugeiconsIcon icon={MinusSignIcon} className={className} />,
    tooltip: "Unchanged",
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

const HAIR_LENGTH_OPTIONS: HairLengthOption[] = [
  { value: "none", icon: ({ className }) => <HugeiconsIcon icon={MinusSignIcon} className={className} />, tooltip: "Unchanged" },
  { value: "short", label: "S", tooltip: "Short" },
  { value: "medium", label: "M", tooltip: "Medium" },
  { value: "long", label: "L", tooltip: "Long" },
];

const CLOTHING_OPTIONS: ClothingOption[] = [
  { value: "none", icon: MinusSignIcon, tooltip: "Unchanged" },
  { value: "professional", icon: Suit01Icon, tooltip: "Professional" },
  { value: "casual", icon: TShirtIcon, tooltip: "Casual" },
  { value: "creative", icon: AiIdeaIcon, tooltip: "Creative" },
];

const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { value: "studio", icon: Camera02Icon, tooltip: "Studio" },
  { value: "bold", icon: ColorsIcon, tooltip: "Bold Colors" },
  { value: "image", icon: AiImageIcon, tooltip: "Image" },
];

const IMAGE_LOCATION_OPTIONS: Array<{ value: ImageLocationValue; label: string }> = [
  { value: "outdoor", label: "Outdoor" },
  { value: "indoor", label: "Indoor" },
  { value: "random", label: "Random" },
];


async function convertHeicToJpeg(file: File): Promise<File> {
  const converterModule = await import("heic2any");
  const heic2any = (converterModule.default ?? converterModule) as HeicConverter;
  const output = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
  const blob = Array.isArray(output) ? output[0] : output;
  const baseName = file.name.replace(/\.(heic|heif)$/i, "").trim() || "upload";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}

const trimToastMessage = (message: string) => {
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed) return "Action completed";
  const words = trimmed.split(" ");
  if (words.length <= MAX_TOAST_WORDS) return trimmed;
  return `${words.slice(0, MAX_TOAST_WORDS).join(" ")}…`;
};

const showErrorToast = (message: string, toastFn: (msg: string, type: "error") => void) => {
  const short = trimToastMessage(message);
  toastFn(short, "error");
};

type SourceImage = {
  file: File;
  preview: string;
  id: string;
};

type SavedHeadshot = {
  id: string;
  thumbnail_url: string;
  full_image_url: string;
  created_at: string;
  prompt_used: string | null;
};

type GroupedHeadshots = {
  date: string;
  headshots: SavedHeadshot[];
};

type ModelProvider = "gemini" | "qwen";

export default function HeadshotApp() {
  const { refreshProfile, user } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceImages, setSourceImages] = useState<SourceImage[]>([]);
  const [savedHeadshots, setSavedHeadshots] = useState<SavedHeadshot[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [fullImageCache] = useState<Map<string, string>>(new Map());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingGeneration, setPendingGeneration] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  // Model provider is set to gemini by default (UI hidden)
  const modelProvider: ModelProvider = "gemini";
  const [hairCustomization, setHairCustomization] = useState<HairCustomization>({
    style: "none",
    length: "none",
    flow: "none",
  });
  const [clothingSelection, setClothingSelection] = useState("none");
  const [clothingDescription, setClothingDescription] = useState("");
  const [backgroundSelection, setBackgroundSelection] = useState<BackgroundOptionValue>("studio");
  const [imageLocation, setImageLocation] = useState<ImageLocationValue>("random");
  const [lightMakeup, setLightMakeup] = useState(false);
  const [adjustLighting, setAdjustLighting] = useState(false);
  const [customEnabled, setCustomEnabled] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");

  // Load saved headshots on mount and when user changes
  useEffect(() => {
    const loadHeadshots = async () => {
      // Only load if user is authenticated
      if (!user) {
        console.log('⏭️ Skipping headshots load - no user');
        setSavedHeadshots([]);
        setIsLoadingHistory(false);
        return;
      }

      try {
        console.log('🔄 Loading headshots for user:', user.id);
        const response = await fetch('/api/headshots', {
          credentials: 'include', // Include cookies for authentication
          headers: {
            'Accept': 'application/json',
          },
        });
        console.log('📦 Headshots response status:', response.status);
        
        if (response.ok) {
          const data = await response.json();
          console.log('📦 Headshots data:', data);
          setSavedHeadshots(data.headshots || []);
          console.log('✅ Loaded', data.headshots?.length || 0, 'headshots');
        } else {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
          console.error('❌ Failed to load headshots:', response.status, errorData);
          if (response.status !== 401) {
            // Don't show error for unauthorized (user not logged in)
            showErrorToast(`Failed to load headshots: ${errorData.error || 'Unknown error'}`, showToast);
          }
        }
      } catch (error) {
        console.error('❌ Failed to load headshots:', error);
        if (error instanceof Error) {
          console.error('Error details:', error.message, error.stack);
        }
        showErrorToast('Failed to load headshots', showToast);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    loadHeadshots();
  }, [user, showToast]);

  // Group headshots by date
  const groupedHeadshots = useMemo(() => {
    const groups: GroupedHeadshots[] = [];
    const dateMap = new Map<string, SavedHeadshot[]>();

    savedHeadshots.forEach(headshot => {
      const date = new Date(headshot.created_at);
      const dateKey = date.toLocaleDateString('en-US', { 
        month: 'long', 
        day: 'numeric', 
        year: 'numeric' 
      });

      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, []);
      }
      dateMap.get(dateKey)!.push(headshot);
    });

    dateMap.forEach((headshots, date) => {
      groups.push({ date, headshots });
    });

    return groups;
  }, [savedHeadshots]);

  // Get full image URL (with caching)
  const getFullImageUrl = useCallback((headshot: SavedHeadshot): string => {
    // Check cache first
    if (fullImageCache.has(headshot.id)) {
      return fullImageCache.get(headshot.id)!;
    }
    // Return full image URL (already signed from API)
    return headshot.full_image_url;
  }, [fullImageCache]);

  const buildPrompt = useCallback(() => {
    let prompt = HEADSHOT_PROMPT_BASE;
    const modifiers: string[] = [];

    // Hair modifications
    if (hairCustomization.style !== "none") {
      const styleMap: Record<string, string> = {
        natural: "natural, effortless",
        professional: "professionally styled and combed",
        creative: "creative and artistic",
      };
      modifiers.push(`Hair should be ${styleMap[hairCustomization.style]}`);
    }

    if (hairCustomization.flow !== "none") {
      const flowMap: Record<string, string> = {
        curly: "with curly texture",
        wavy: "with wavy flow",
        straight: "straight and sleek",
      };
      modifiers.push(`Hair ${flowMap[hairCustomization.flow]}`);
    }

    if (hairCustomization.length !== "none") {
      const lengthMap: Record<string, string> = {
        short: "short length",
        medium: "medium length",
        long: "long length",
      };
      modifiers.push(`Hair ${lengthMap[hairCustomization.length]}`);
    }

    // Clothing modifications
    if (clothingSelection !== "none") {
      if (clothingSelection === "professional") {
        const desc = clothingDescription.trim() || "professional business attire";
        modifiers.push(`Wearing ${desc}`);
      } else if (clothingSelection === "casual") {
        const desc = clothingDescription.trim() || "casual attire";
        modifiers.push(`Wearing ${desc}`);
      } else if (clothingSelection === "creative") {
        modifiers.push(`Wearing creative, artistic attire`);
      }
    }

    // Background modifications
    if (backgroundSelection === "studio") {
      modifiers.push(`Professional studio background`);
    } else if (backgroundSelection === "bold") {
      modifiers.push(`Bold, vibrant colored background`);
    } else if (backgroundSelection === "image") {
      const locationMap: Record<ImageLocationValue, string> = {
        outdoor: "outdoor setting",
        indoor: "indoor setting",
        random: "natural setting",
      };
      modifiers.push(`Background: ${locationMap[imageLocation]}`);
    }

    // Face modifications
    if (lightMakeup) {
      modifiers.push(`Apply subtle, natural makeup enhancement`);
    }

    if (adjustLighting) {
      modifiers.push(`Adjust and optimize lighting for flattering appearance`);
    }

    // Combine base prompt with modifiers
    if (modifiers.length > 0) {
      prompt = `${prompt} ${modifiers.join(". ")}.`;
    }

    // Add custom prompt if enabled
    if (customEnabled && customPrompt.trim()) {
      prompt = `${prompt} ${customPrompt.trim()}`;
    }

    return prompt;
  }, [
    hairCustomization,
    clothingSelection,
    clothingDescription,
    backgroundSelection,
    imageLocation,
    lightMakeup,
    adjustLighting,
    customEnabled,
    customPrompt,
  ]);

  const triggerFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const revokePreview = useCallback((url: string | null) => {
    if (url && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }, []);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      if (!ACCEPTED_TYPES.includes(file.type)) {
        showErrorToast("Use JPG, PNG, HEIC, or WebP files.", showToast);
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        showErrorToast("File too large. Max 15MB.", showToast);
        return;
      }

      setIsUploadingImage(true);

      try {
        let preparedFile = file;
        if (HEIC_MIME_PATTERN.test(file.type)) {
          try {
            preparedFile = await convertHeicToJpeg(file);
          } catch (conversionError) {
            const message =
              conversionError instanceof Error
                ? conversionError.message
                : "Unable to convert HEIC image. Try uploading as JPG or PNG.";
            showErrorToast(message, showToast);
            return;
          }

          if (preparedFile.size > MAX_UPLOAD_BYTES) {
            showErrorToast("Converted image exceeds 15MB limit.", showToast);
            return;
          }
        }

        // Revoke previous preview URL if exists
        if (sourceImages.length > 0) {
          revokePreview(sourceImages[0].preview);
        }

        const previewUrl = URL.createObjectURL(preparedFile);
        const newImage: SourceImage = {
          file: preparedFile,
          preview: previewUrl,
          id: `${Date.now()}-${Math.random()}`,
        };

        // Replace existing image with new one
        setSourceImages([newImage]);

        // Reset the input so the same file can be selected again
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      } finally {
        setIsUploadingImage(false);
      }
    },
    [revokePreview, sourceImages, showToast],
  );

  const requestHeadshot = useCallback(
    async (
      files: File[],
      {
        prompt,
        provider,
      }: {
        prompt: string;
        provider: ModelProvider;
      },
    ) => {
      const formData = new FormData();
      
      // Append all images
      files.forEach((file, index) => {
        formData.append(`image${index}`, file);
      });
      
      formData.append("imageCount", files.length.toString());
      formData.append("prompt", prompt);
      formData.append("provider", provider);

      // Log the prompt being sent for debugging
      console.log("🎨 Generated Prompt:", prompt);
      console.log("🤖 Model Provider:", provider);
      console.log("📸 Sending image count:", files.length);

      setIsGenerating(true);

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

        console.log('📦 API Response:', { status: response.status, ok: response.ok });
        console.log('📦 API Payload:', payload);

        if (!response.ok) {
          // Handle authentication error - open login modal
          if (response.status === 401) {
            console.log('🔒 Authentication required - opening login modal');
            setIsAuthModalOpen(true);
            return; // Don't throw error, just open modal
          }

          // Handle insufficient credits specially
          if (response.status === 402) {
            const message =
              (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
                ? (payload as { error: string }).error
                : null) ?? "Insufficient credits";
            // Refresh profile to get latest credit count
            await refreshProfile();
            throw new Error(message);
          }
          
          const message =
            (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
              ? (payload as { error: string }).error
              : null) ?? "Failed to generate the headshot.";
          throw new Error(message);
        }

        // Extract the saved headshot data from response (new format)
        if (payload && typeof payload === "object" && "id" in payload) {
          const responseData = payload as {
            id: string;
            thumbnailUrl?: string;
            fullImageUrl?: string;
            creditsRemaining?: number;
          };

          if (!responseData.thumbnailUrl || !responseData.fullImageUrl) {
            console.error('❌ Missing image URLs in response:', payload);
            throw new Error("Server did not return valid image URLs.");
          }

          console.log('✅ Adding new headshot with signed URLs');
          
          const newHeadshot: SavedHeadshot = {
            id: responseData.id,
            thumbnail_url: responseData.thumbnailUrl,
            full_image_url: responseData.fullImageUrl,
            created_at: new Date().toISOString(),
            prompt_used: null,
          };
          
          setSavedHeadshots((prev) => [newHeadshot, ...prev]);
        } else {
          console.error('❌ Invalid response format:', payload);
          throw new Error("Server response missing required data.");
        }
        
        // Refresh profile to update credits display (non-blocking)
        console.log('🔄 Refreshing profile in background...');
        refreshProfile().then(() => {
          console.log('✅ Profile refreshed');
        }).catch((err) => {
          console.error('⚠️ Profile refresh error:', err);
        });
        console.log('✅ Profile refresh initiated');
      } catch (generationError) {
        console.error('❌ Generation error:', generationError);
        const message =
          generationError instanceof Error
            ? generationError.message
            : "Something went wrong while generating your headshot.";
        showErrorToast(message, showToast);
      } finally {
        console.log('🏁 Setting isGenerating to false');
        setIsGenerating(false);
        console.log('🏁 Finally block complete');
      }
    },
    [refreshProfile, showToast],
  );

  const removeSourceImage = useCallback(
    (id: string) => {
      setSourceImages((prev) => {
        const imageToRemove = prev.find((img) => img.id === id);
        if (imageToRemove) {
          revokePreview(imageToRemove.preview);
        }
        return prev.filter((img) => img.id !== id);
      });
    },
    [revokePreview],
  );

  const handleGenerateFromSource = useCallback(async () => {
    // Check authentication first
    if (!user) {
      console.log('🔒 User not authenticated - opening login modal');
      setIsAuthModalOpen(true);
      setPendingGeneration(true); // Mark that we want to generate after login
      return;
    }

    if (sourceImages.length === 0) {
      showErrorToast("Upload a photo first.", showToast);
      return;
    }

    // Generate from all uploaded images
    const files = sourceImages.map((img) => img.file);
    await requestHeadshot(files, {
      prompt: buildPrompt(),
      provider: modelProvider,
    });
  }, [buildPrompt, requestHeadshot, sourceImages, modelProvider, user, showToast]);

  // Trigger generation after successful login
  useEffect(() => {
    if (user && pendingGeneration && sourceImages.length > 0) {
      console.log('✅ User logged in - triggering pending generation');
      setPendingGeneration(false);
      handleGenerateFromSource();
    }
  }, [user, pendingGeneration, sourceImages, handleGenerateFromSource]);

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
    async (headshot: SavedHeadshot | string) => {
      if (isGenerating) return;
      const image = typeof headshot === 'string' ? headshot : getFullImageUrl(headshot);
      try {
        const file = await resolveImageToFile(image);
        await requestHeadshot([file], {
          prompt: buildPrompt(),
          provider: modelProvider,
        });
      } catch (variantError) {
        const message =
          variantError instanceof Error
            ? variantError.message
            : "Unable to create a variant from that image.";
        showErrorToast(message, showToast);
      }
    },
    [buildPrompt, isGenerating, requestHeadshot, resolveImageToFile, modelProvider, getFullImageUrl, showToast],
  );

  const handleDownloadImage = useCallback(
    async (headshot: SavedHeadshot | string) => {
      const image = typeof headshot === 'string' ? headshot : getFullImageUrl(headshot);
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
      } catch (downloadError) {
        const message =
          downloadError instanceof Error ? downloadError.message : "Download failed. Try saving from the preview.";
        showErrorToast(message, showToast);
      } finally {
        setIsDownloading(false);
      }
    },
    [getFullImageUrl, showToast],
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

  const showEmptyState = savedHeadshots.length === 0 && !isGenerating && !isLoadingHistory;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="relative z-10 flex min-h-screen flex-col bg-[#1a1a1c] text-slate-200">
        {/* Auth Modal */}
        <AuthModal 
          isOpen={isAuthModalOpen} 
          onClose={() => {
            setIsAuthModalOpen(false);
            setPendingGeneration(false); // Clear pending generation if user closes modal
          }} 
        />
        
        <div className="flex flex-1">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            className="hidden"
            onChange={handleFileChange}
          />

          <div className="flex-1 flex flex-col overflow-hidden">
          <AppHeader />
            <div className="flex flex-col gap-4 flex-1 w-full mx-auto p-4 justify-center items-center pb-12">
              <div className="flex flex-wrap gap-px justify-center w-full flex-1 overflow-y-auto">
                {showEmptyState ? (
                  <div
                    onClick={triggerFileDialog}
                    className="flex w-full flex-col h-full items-center justify-center gap-4 rounded-xl px-6 py-12 text-center cursor-pointer"
                  >
                    <div className="space-y-2">
                      <div className="text-4xl font-bold">
                        <span className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-emerald-400 bg-clip-text text-transparent bg-[length:200%_auto] animate-gradient">Press </span>
                        <span className="bg-white/20 rounded-md">
                        <kbd className="px-2 py-1.5 rounded bg-gradient-to-r from-emerald-400 via-cyan-400 to-emerald-400 bg-clip-text text-transparent bg-[length:200%_auto] animate-gradient font-mono">
                          {sourceImages.length > 0 ? "Space" : "N"}
                        </kbd>
                        </span>
                      </div>
                      <p className="text-sm text-slate-400">
                        {sourceImages.length > 0 ? "to generate a headshot" : "and upload your image to generate a professional headshot"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full space-y-6">
                    {isGenerating && (
                      <div className="flex flex-wrap gap-px">
                        <div className="group relative flex aspect-square w-full max-w-[191px] max-h-[191px] items-center justify-center overflow-hidden border border-white/10 bg-black/20">
                          <Loader4 />
                        </div>
                      </div>
                    )}
                    {groupedHeadshots.map((group: GroupedHeadshots) => (
                      <div key={group.date} className="space-y-2">
                        <h3 className="text-sm font-medium text-slate-300 px-2">{group.date}</h3>
                        <div className="flex flex-wrap gap-px">
                          {group.headshots.map((headshot: SavedHeadshot) => (
                            <MorphingDialog
                              key={headshot.id}
                              transition={{ duration: 0.3, ease: "easeInOut" }}
                            >
                              <div className="group relative flex aspect-square w-full max-w-[191px] max-h-[191px] items-center justify-center overflow-hidden border border-white/10 bg-black/20 transition">
                                <MorphingDialogTrigger className="absolute inset-0 h-full w-full cursor-zoom-in">
                                  <MorphingDialogImage
                                    src={headshot.thumbnail_url}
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
                                            handleVariantFromImage(headshot);
                                          }}
                                          disabled={isGenerating}
                                          className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-slate-200 transition hover:border-emerald-300/60 hover:text-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                          <RefreshCw className="size-4" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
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
                                            handleDownloadImage(headshot);
                                          }}
                                          disabled={isDownloading}
                                          className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-slate-200 transition hover:border-emerald-300/60 hover:text-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                          <Download className="size-4" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                        Download
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                </div>
                              </div>
                              <MorphingDialogContainer>
                                <MorphingDialogContent className="relative">
                                  <MorphingDialogImage
                                    src={getFullImageUrl(headshot)}
                                    alt="Generated headshot"
                                    className="h-auto w-full max-h-[85vh] object-contain"
                                  />
                                </MorphingDialogContent>
                                <MorphingDialogClose className="fixed right-6 top-6 h-fit w-fit rounded-full border border-white/30 bg-black/70 p-2 text-white transition hover:text-emerald-100">
                                  <X className="h-4 w-4" />
                                </MorphingDialogClose>
                              </MorphingDialogContainer>
                            </MorphingDialog>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {sourceImages.length > 0 && savedHeadshots.length > 0 && <div className="w-full text-xs text-slate-400 text-center">
                <p>Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-400 font-mono">Space</kbd> to generate. <button onClick={async () => {
                  for (const headshot of savedHeadshots) {
                    await handleDownloadImage(headshot);
                    await new Promise(resolve => setTimeout(resolve, 300));
                  }
                }} className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer">Download all</button></p>
              </div>}
              
            </div>
          </div>

          {/* Right aside properties panel */}
          <aside className="w-full border-l border-white/10 bg-[#0b0b11]/95 text-slate-400 lg:w-[280px]">
            <div className="sticky top-0 flex h-screen flex-col">
              {/* Sticky Header with Generate Button */}
              <div className="sticky top-0 z-10 bg-[#0b0b11]/95 backdrop-blur">
                <div className="flex items-center justify-between px-4 py-2">
                  <div className="text-sm font-medium text-slate-400">Properties</div>
                  <Button
                    type="button"
                    onClick={handleGenerateFromSource}
                    disabled={sourceImages.length === 0 || isGenerating}
                    size="sm"
                    className="h-7 border border-emerald-400/60 bg-emerald-400/90 text-slate-900 hover:bg-emerald-300 rounded-sm text-xs px-3"
                  >
                    {isGenerating ? <LoaderPinwheel className="size-3 animate-spin" /> : ""}
                    <span className={isGenerating ? "ml-1" : ""}>{isGenerating ? "Generating…" : "Generate"}</span>
                  </Button>
                </div>
                <div className="h-[1px] bg-white/8 w-full" />
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto pb-12 pt-4 space-y-4">
               

                {/* Source */}
                <div className="space-y-2 px-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium text-slate-100">Source Image</div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={triggerFileDialog}
                          disabled={isUploadingImage}
                          className="inline-flex size-6 items-center justify-center rounded-md border border-white/15 bg-black/25 text-slate-300 transition hover:border-emerald-300/60 hover:text-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isUploadingImage ? (
                            <LoaderPinwheel className="size-4 animate-spin" />
                          ) : sourceImages.length > 0 ? (
                            <Replace className="size-4" />
                          ) : (
                            <Plus className="size-4" />
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                        {isUploadingImage ? "Processing..." : sourceImages.length > 0 ? "Replace image" : "Add image"}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  {sourceImages.length > 0 && (
                    <MorphingDialog
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                      <div className="group relative aspect-square overflow-hidden rounded-md border border-white/10 bg-black/30">
                        <MorphingDialogTrigger className="absolute inset-0 h-full w-full cursor-zoom-in">
                          <MorphingDialogImage
                            src={sourceImages[0].preview}
                            alt="Uploaded source"
                            className="h-full w-full object-cover"
                          />
                        </MorphingDialogTrigger>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            removeSourceImage(sourceImages[0].id);
                          }}
                          className="pointer-events-auto absolute right-1 top-1 z-10 flex size-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition hover:bg-red-600 group-hover:opacity-100"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                      <MorphingDialogContainer>
                        <MorphingDialogContent className="relative">
                          <MorphingDialogImage
                            src={sourceImages[0].preview}
                            alt="Uploaded source"
                            className="h-auto w-full max-h-[85vh] object-contain"
                          />
                        </MorphingDialogContent>
                        <MorphingDialogClose className="fixed right-6 top-6 h-fit w-fit rounded-full border border-white/30 bg-black/70 p-2 text-white transition hover:text-emerald-100">
                          <X className="h-4 w-4" />
                        </MorphingDialogClose>
                      </MorphingDialogContainer>
                    </MorphingDialog>
                  )}
                </div>

                <div className="h-[1px] bg-white/8 w-full" />

                {/* Modifiers */}

                    {/* Hair Section */}
                    <div className="space-y-2 px-4">
                      <div className="text-sm font-medium text-slate-100">Hair</div>
                      
                      {/* Style */}
                      <div className="flex gap-2 items-center">
                        <div className="text-sm font-medium text-slate-400 whitespace-nowrap w-16">Style</div>
                        <ToggleGroup
                          type="single"
                          value={hairCustomization.style}
                          onValueChange={(next) => {
                            if (!next) return;
                            setHairCustomization((prev) => ({ ...prev, style: next as HairCustomization["style"] }));
                          }}
                          className="inline-flex w-full rounded-md bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                        >
                          {HAIR_STYLE_OPTIONS.map((option) => {
                            const isSelected = hairCustomization.style === option.value;
                            return (
                              <Tooltip key={option.value}>
                                <TooltipTrigger asChild>
                                  <div className="flex-1">
                                    <ToggleGroupItem
                                      value={option.value}
                                      className={cn(
                                        "w-full h-7 text-sm font-medium transition rounded-sm hover:bg-white/10",
                                        isSelected
                                          ? "bg-white/30 text-white"
                                          : "text-slate-300 hover:text-slate-100"
                                      )}
                                    >
                                      {option.value === "natural" ? (
                                        <Feather className="size-4" />
                                      ) : (
                                        <HugeiconsIcon icon={option.icon as typeof MinusSignIcon} className="size-4" />
                                      )}
                                    </ToggleGroupItem>
                                  </div>
                                </TooltipTrigger>
                                {option.tooltip && (
                                  <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                    {option.tooltip}
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            );
                          })}
                        </ToggleGroup>
                      </div>

                      {/* Flow */}
                      <div className="flex gap-2 items-center">
                        <div className="text-sm font-medium text-slate-400 whitespace-nowrap w-16">Flow</div>
                        <ToggleGroup
                          type="single"
                          value={hairCustomization.flow}
                          onValueChange={(next) => {
                            if (!next) return;
                            setHairCustomization((prev) => ({ ...prev, flow: next as HairCustomization["flow"] }));
                          }}
                          className="inline-flex w-full h-8.5 rounded-md bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                        >
                          {HAIR_FLOW_OPTIONS.map((option) => {
                            const isSelected = hairCustomization.flow === option.value;
                            return (
                              <Tooltip key={option.value}>
                                <TooltipTrigger asChild>
                                  <div className="flex-1">
                                    <ToggleGroupItem
                                      value={option.value}
                                      className={cn(
                                        "w-full h-7 transition rounded-sm hover:bg-white/10",
                                        isSelected
                                          ? "bg-white/30 text-white"
                                          : "text-slate-300 hover:text-slate-100"
                                      )}
                                    >
                                      <option.icon className="size-4" />
                                    </ToggleGroupItem>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                  {option.tooltip}
                                </TooltipContent>
                              </Tooltip>
                            );
                          })}
                        </ToggleGroup>
                      </div>

                      {/* Length */}
                      <div className="flex gap-2 items-center">
                        <div className="text-sm font-medium text-slate-400 whitespace-nowrap w-16">Length</div>
                        <ToggleGroup
                          type="single"
                          value={hairCustomization.length}
                          onValueChange={(next) => {
                            if (!next) return;
                            setHairCustomization((prev) => ({ ...prev, length: next as HairCustomization["length"] }));
                          }}
                          className="inline-flex w-full rounded-md bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                        >
                          {HAIR_LENGTH_OPTIONS.map((option) => {
                            const isSelected = hairCustomization.length === option.value;
                            return (
                              <Tooltip key={option.value}>
                                <TooltipTrigger asChild>
                                  <div className="flex-1">
                                    <ToggleGroupItem
                                      value={option.value}
                                      className={cn(
                                        "w-full h-7 transition rounded-sm hover:bg-white/10",
                                        isSelected
                                          ? "bg-white/30 text-white"
                                          : "text-slate-300 hover:text-slate-100"
                                      )}
                                    >
                                      {option.icon ? option.icon({ className: "size-4" }) : option.label}
                                    </ToggleGroupItem>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                  {option.tooltip}
                                </TooltipContent>
                              </Tooltip>
                            );
                          })}
                        </ToggleGroup>
                      </div>
                    </div>

                    <div className="h-[1px] bg-white/8" />

                    {/* Clothing Section */}
                    <div className="space-y-2 px-4">
                      <div className="text-sm font-medium text-slate-100">Clothing</div>
                      <ToggleGroup
                        type="single"
                        value={clothingSelection}
                        onValueChange={(next) => {
                          if (!next) return;
                          setClothingSelection(next);
                          // Clear description when changing selection
                          setClothingDescription("");
                        }}
                        className="inline-flex w-full rounded-md  bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                      >
                        {CLOTHING_OPTIONS.map((option) => {
                          const isSelected = clothingSelection === option.value;
                          return (
                            <Tooltip key={option.value}>
                              <TooltipTrigger asChild>
                                <div className="flex-1">
                                  <ToggleGroupItem
                                    value={option.value}
                                    className={cn(
                                      "w-full h-7 text-sm font-medium transition rounded-sm hover:bg-white/10",
                                      isSelected
                                        ? "bg-white/30 text-white"
                                        : "text-slate-300 hover:text-slate-100"
                                    )}
                                  >
                                    <HugeiconsIcon icon={option.icon} className="size-4" />
                                  </ToggleGroupItem>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                {option.tooltip}
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                      </ToggleGroup>

                      {/* Clothing Description Input */}
                      {(clothingSelection === "professional" || clothingSelection === "casual") && (
                        <input
                          type="text"
                          value={clothingDescription}
                          onChange={(event) => setClothingDescription(event.target.value)}
                          placeholder={clothingSelection === "professional" ? "Grey suit" : "Black T-shirt"}
                          className="w-full h-8 rounded-md border border-white/10 bg-white/5 backdrop-blur px-3 text-sm text-slate-200 placeholder:text-white/30 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400/40"
                        />
                      )}
                    </div>

                    <div className="h-[1px] bg-white/8" />

                    {/* Background Section */}
                    <div className="space-y-2 px-4">
                      <div className="text-sm font-medium text-slate-100">Background</div>
                      <ToggleGroup
                        type="single"
                        value={backgroundSelection}
                        onValueChange={(next) => {
                          if (!next) return;
                          setBackgroundSelection(next as BackgroundOptionValue);
                        }}
                        className="inline-flex w-full rounded-md bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                      >
                        {BACKGROUND_OPTIONS.map((option) => {
                          const isSelected = backgroundSelection === option.value;
                          return (
                            <Tooltip key={option.value}>
                              <TooltipTrigger asChild>
                                <div className="flex-1">
                                  <ToggleGroupItem
                                    value={option.value}
                                    className={cn(
                                      "w-full h-7 text-sm font-medium transition rounded-sm hover:bg-white/10",
                                      isSelected
                                        ? "bg-white/30 text-white"
                                        : "text-slate-300 hover:text-slate-100"
                                    )}
                                  >
                                    <HugeiconsIcon icon={option.icon} className="size-4" />
                                  </ToggleGroupItem>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent side="bottom" className="border-white/20 bg-black/80 text-xs text-slate-100 z-[99999]">
                                {option.tooltip}
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                      </ToggleGroup>

                      {/* Conditional Location dropdown when Image is selected */}
                      {backgroundSelection === "image" && (
                        <div className="flex gap-2 items-center">
                          <div className="text-sm font-medium text-slate-400 whitespace-nowrap w-20">Location</div>
                          <ToggleGroup
                            type="single"
                            value={imageLocation}
                            onValueChange={(next) => {
                              if (!next) return;
                              setImageLocation(next as ImageLocationValue);
                            }}
                            className="inline-flex w-full rounded-md bg-white/15 backdrop-blur p-[2px] gap-[2px]"
                          >
                            {IMAGE_LOCATION_OPTIONS.map((option) => {
                              const isSelected = imageLocation === option.value;
                              return (
                                <div key={option.value} className="flex-1">
                                  <ToggleGroupItem
                                    value={option.value}
                                    className={cn(
                                      "w-full h-7 text-xs font-medium transition rounded-sm hover:bg-white/10",
                                      isSelected
                                        ? "bg-white/30 text-white"
                                        : "text-slate-300 hover:text-slate-100"
                                    )}
                                  >
                                    {option.label}
                                  </ToggleGroupItem>
                                </div>
                              );
                            })}
                          </ToggleGroup>
                        </div>
                      )}
                    </div>

                    <div className="h-[1px] bg-white/8" />

                    {/* Face Section */}
                    <div className="space-y-3 px-4">
                      <div className="text-sm font-medium text-slate-100">Face</div>
                      
                      {/* Light make up */}
                      <div className="flex items-center justify-between">
                        <label htmlFor="light-makeup" className="text-sm text-slate-400 cursor-pointer">
                          Light make up
                        </label>
                        <Switch
                          id="light-makeup"
                          checked={lightMakeup}
                          onCheckedChange={setLightMakeup}
                        />
                      </div>

                      {/* Adjust Lighting */}
                      <div className="flex items-center justify-between">
                        <label htmlFor="adjust-lighting" className="text-sm text-slate-400 cursor-pointer">
                          Adjust Lighting
                        </label>
                        <Switch
                          id="adjust-lighting"
                          checked={adjustLighting}
                          onCheckedChange={setAdjustLighting}
                        />
                      </div>
                    </div>

                    <div className="h-[1px] bg-white/8" />

                    {/* Custom Section */}
                    <div className="space-y-3 px-4">
                      <div className="flex items-center justify-between">
                        <label htmlFor="custom-toggle" className="text-sm font-medium text-slate-100 cursor-pointer">
                          Custom Prompt
                        </label>
                        <Switch
                          id="custom-toggle"
                          checked={customEnabled}
                          onCheckedChange={setCustomEnabled}
                        />
                      </div>
                      {customEnabled && (
                        <textarea
                          value={customPrompt}
                          onChange={(event) => setCustomPrompt(event.target.value)}
                          placeholder="Describe any custom adjustments..."
                          className="min-h-[84px] w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                        />
                      )}
                    </div>
               
              </div>
            </div>
          </aside>
        </div>
      </div>
    </TooltipProvider>
  );
}
