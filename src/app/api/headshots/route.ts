import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Fetch user's headshots ordered by created_at descending
    const { data: headshots, error } = await supabase
      .from('headshots')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching headshots:', error);
      return NextResponse.json(
        { error: 'Failed to fetch headshots' },
        { status: 500 }
      );
    }

    // Generate signed URLs for thumbnails and full images
    const headshotsWithUrls = await Promise.all(
      (headshots || []).map(async (headshot) => {
        const { data: thumbnailData } = await supabase.storage
          .from('headshots')
          .createSignedUrl(headshot.thumbnail_url, 3600); // 1 hour expiry

        const { data: fullImageData } = await supabase.storage
          .from('headshots')
          .createSignedUrl(headshot.full_image_url, 3600);

        return {
          ...headshot,
          thumbnail_url: thumbnailData?.signedUrl || headshot.thumbnail_url,
          full_image_url: fullImageData?.signedUrl || headshot.full_image_url,
        };
      })
    );

    return NextResponse.json({ headshots: headshotsWithUrls });
  } catch (error) {
    console.error('Error in GET /api/headshots:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

