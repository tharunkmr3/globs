import { ApiError, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

type GeminiInlinePart = {
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
  fileData?: {
    mimeType?: string;
    fileUri?: string;
  };
};

type ExtractedImage =
  | { type: "data"; mime: string; data: string }
  | { type: "file"; mime: string; uri: string };

const DEFAULT_MODEL = "gemini-2.5-flash-image-preview";

const isFile = (value: unknown): value is File => typeof value === "object" && value !== null && "arrayBuffer" in value;

const extractImageFromResponse = (payload: GenerateContentResponse): ExtractedImage | null => {
  const candidates = payload?.candidates ?? [];
  for (const candidate of candidates) {
    const parts = (candidate?.content?.parts as GeminiInlinePart[] | undefined) ?? [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? "image/png";
        return { type: "data", mime, data: part.inlineData.data };
      }
      if (part.fileData?.fileUri) {
        return { type: "file", mime: part.fileData.mimeType ?? "image/png", uri: part.fileData.fileUri };
      }
    }
  }
  return null;
};

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const imageCount = parseInt(formData.get("imageCount") as string) || 1;
    
    // Collect all images
    const images: File[] = [];
    for (let i = 0; i < imageCount; i++) {
      const image = formData.get(`image${i}`);
      if (isFile(image)) {
        images.push(image);
      }
    }

    if (images.length === 0) {
      return NextResponse.json({ error: "Missing image upload. Attach at least one file." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY ?? process.env.NANOBANANA_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured on the server." },
        { status: 500 },
      );
    }

    const model = process.env.GEMINI_IMAGE_MODEL ?? DEFAULT_MODEL;
    const baseUrl = process.env.GEMINI_BASE_URL ?? process.env.GEMINI_API_URL;

    const ai = new GoogleGenAI(
      baseUrl
        ? {
            apiKey,
            httpOptions: {
              baseUrl,
            },
          }
        : { apiKey },
    );

    // Process all images
    const imageParts = await Promise.all(
      images.map(async (image) => {
        const bytes = await image.arrayBuffer();
        const base64 = Buffer.from(bytes).toString("base64");
        const mimeType = image.type || "image/jpeg";
        return {
          inlineData: {
            mimeType,
            data: base64,
          },
        };
      })
    );

    const prompt =
      (formData.get("prompt") && typeof formData.get("prompt") === "string"
        ? (formData.get("prompt") as string)
        : null) ??
      "Retouch this portrait into a polished, headshot. Clean up lighting, even out skin tone, and subtly enhance attire while keeping identity intact.";

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            ...imageParts,
          ],
        },
      ],
    });

    const imageResult = extractImageFromResponse(response);
    if (!imageResult) {
      return NextResponse.json(
        { error: "Gemini did not return an image payload. Try again with a different photo." },
        { status: 502 },
      );
    }

    if (imageResult.type === "file") {
      return NextResponse.json({ imageUrl: imageResult.uri, mimeType: imageResult.mime });
    }

    return NextResponse.json({ imageDataUrl: `data:${imageResult.mime};base64,${imageResult.data}` });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status ?? 500 });
    }

    console.error("Failed to call Gemini image API", error);
    return NextResponse.json(
      { error: "Unexpected error while contacting the Gemini image API." },
      { status: 500 },
    );
  }
}
