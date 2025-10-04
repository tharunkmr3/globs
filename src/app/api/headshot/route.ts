import { ApiError, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasEnoughCredits, deductCredits } from "@/lib/credits";
import { createThumbnail, optimizeImage, downloadImageToBuffer, base64ToBuffer } from "@/lib/storage";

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
    // Check authentication
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to generate headshots." },
        { status: 401 }
      );
    }

    // Check if user has enough credits
    console.log('🔍 Checking credits for user:', user.id);
    const creditCheck = await hasEnoughCredits(user.id, 'headshot_generation');
    console.log('💰 Credit check result:', creditCheck);
    
    if (!creditCheck.hasCredits) {
      console.error('❌ Insufficient credits:', {
        userId: user.id,
        currentCredits: creditCheck.currentCredits,
        requiredCredits: creditCheck.requiredCredits
      });
      return NextResponse.json(
        { 
          error: `Insufficient credits. You need ${creditCheck.requiredCredits} credits but only have ${creditCheck.currentCredits}.`,
          requiredCredits: creditCheck.requiredCredits,
          currentCredits: creditCheck.currentCredits
        },
        { status: 402 } // 402 Payment Required
      );
    }
    
    console.log('✅ Credit check passed, proceeding with generation');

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

    // Deduct credits BEFORE making the API call
    console.log('💳 Attempting to deduct credits...');
    const deduction = await deductCredits(user.id, 'headshot_generation', {
      imageCount: images.length,
      timestamp: new Date().toISOString()
    });

    console.log('💳 Deduction result:', deduction);

    if (!deduction.success) {
      console.error('❌ Credit deduction failed:', deduction.error);
      return NextResponse.json(
        { error: deduction.error || "Failed to deduct credits" },
        { status: 500 }
      );
    }

    console.log('✅ Credits deducted. New balance:', deduction.newBalance);

    const apiKey = process.env.GEMINI_API_KEY ?? process.env.NANOBANANA_API_KEY;
    console.log('🔑 API key check:', apiKey ? 'Found' : 'Missing');
    
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured on the server." },
        { status: 500 },
      );
    }
    
    console.log('🚀 Starting Gemini API call...');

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

    // Convert image to buffer
    let imageBuffer: Buffer;
    if (imageResult.type === "file") {
      // Download from Gemini URL
      imageBuffer = await downloadImageToBuffer(imageResult.uri);
    } else {
      // Convert base64 to buffer
      imageBuffer = base64ToBuffer(imageResult.data);
    }

    // Generate thumbnail and optimize full image
    console.log('🖼️ Processing images...');
    const [thumbnailBuffer, fullImageBuffer] = await Promise.all([
      createThumbnail(imageBuffer, 400),
      optimizeImage(imageBuffer, 2048),
    ]);

    // Upload to Supabase Storage
    const timestamp = Date.now();
    const userId = user.id;
    const thumbnailPath = `${userId}/thumbnail_${timestamp}.webp`;
    const fullImagePath = `${userId}/full_${timestamp}.webp`;

    console.log('☁️ Uploading to storage...');
    const [thumbnailUpload, fullImageUpload] = await Promise.all([
      supabase.storage.from('headshots').upload(thumbnailPath, thumbnailBuffer, {
        contentType: 'image/webp',
        cacheControl: '3600',
      }),
      supabase.storage.from('headshots').upload(fullImagePath, fullImageBuffer, {
        contentType: 'image/webp',
        cacheControl: '3600',
      }),
    ]);

    if (thumbnailUpload.error || fullImageUpload.error) {
      const storageError = thumbnailUpload.error || fullImageUpload.error;
      console.error('💥 Storage upload error details:', JSON.stringify(storageError, null, 2));
      console.error('💥 Thumbnail error:', thumbnailUpload.error);
      console.error('💥 Full image error:', fullImageUpload.error);
      return NextResponse.json(
        { 
          error: 'Failed to save image to storage',
          details: storageError?.message || 'Unknown storage error',
          hint: 'Check if storage policies are set up correctly'
        },
        { status: 500 }
      );
    }

    // Save to database
    console.log('💾 Saving to database...');
    const { data: headshotRecord, error: dbError } = await supabase
      .from('headshots')
      .insert({
        user_id: userId,
        thumbnail_url: thumbnailPath,
        full_image_url: fullImagePath,
        prompt_used: prompt,
        credits_used: creditCheck.requiredCredits,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database insert error:', dbError);
      // Clean up uploaded files
      await Promise.all([
        supabase.storage.from('headshots').remove([thumbnailPath]),
        supabase.storage.from('headshots').remove([fullImagePath]),
      ]);
      return NextResponse.json(
        { error: 'Failed to save headshot record' },
        { status: 500 }
      );
    }

    // Generate signed URLs
    const { data: thumbnailSignedUrl } = await supabase.storage
      .from('headshots')
      .createSignedUrl(thumbnailPath, 3600);
    
    const { data: fullImageSignedUrl } = await supabase.storage
      .from('headshots')
      .createSignedUrl(fullImagePath, 3600);

    console.log('✅ Headshot saved successfully');

    return NextResponse.json({ 
      id: headshotRecord.id,
      thumbnailUrl: thumbnailSignedUrl?.signedUrl,
      fullImageUrl: fullImageSignedUrl?.signedUrl,
      creditsRemaining: deduction.newBalance,
    });
  } catch (error) {
    console.error("❌ API Route Error:", error);
    
    if (error instanceof ApiError) {
      console.error("❌ Gemini ApiError:", { message: error.message, status: error.status });
      return NextResponse.json({ error: error.message }, { status: error.status ?? 500 });
    }

    console.error("❌ Failed to call Gemini image API", error);
    return NextResponse.json(
      { error: "Unexpected error while contacting the Gemini image API." },
      { status: 500 },
    );
  }
}
