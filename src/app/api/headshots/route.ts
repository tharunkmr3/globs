import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  console.log('🎯 GET /api/headshots called');
  try {
    const supabase = await createClient();
    console.log('🔐 Getting user...');
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError) {
      console.error('❌ Auth error:', authError);
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!user) {
      console.log('❌ No user found');
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    console.log('✅ User authenticated:', user.id);

    // Fetch user's headshots ordered by created_at descending
    console.log('📸 Fetching headshots for user:', user.id);
    const { data: headshots, error } = await supabase
      .from('headshots')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Error fetching headshots:', error);
      return NextResponse.json(
        { error: 'Failed to fetch headshots' },
        { status: 500 }
      );
    }

    console.log('📸 Found headshots:', headshots?.length || 0);

    // Generate signed URLs for thumbnails and full images
    const headshotsWithUrls = await Promise.all(
      (headshots || []).map(async (headshot) => {
        const { data: thumbnailData, error: thumbnailError } = await supabase.storage
          .from('headshots')
          .createSignedUrl(headshot.thumbnail_url, 3600); // 1 hour expiry

        const { data: fullImageData, error: fullImageError } = await supabase.storage
          .from('headshots')
          .createSignedUrl(headshot.full_image_url, 3600);

        if (thumbnailError) {
          console.error('❌ Error creating thumbnail signed URL:', thumbnailError, 'for path:', headshot.thumbnail_url);
        }
        
        if (fullImageError) {
          console.error('❌ Error creating full image signed URL:', fullImageError, 'for path:', headshot.full_image_url);
        }

        console.log('🔗 Generated URLs for headshot', headshot.id, {
          thumbnailPath: headshot.thumbnail_url,
          thumbnailUrl: thumbnailData?.signedUrl ? '✅' : '❌',
          fullImagePath: headshot.full_image_url,
          fullImageUrl: fullImageData?.signedUrl ? '✅' : '❌',
        });

        return {
          ...headshot,
          thumbnail_url: thumbnailData?.signedUrl || headshot.thumbnail_url,
          full_image_url: fullImageData?.signedUrl || headshot.full_image_url,
        };
      })
    );

    console.log('✅ Returning', headshotsWithUrls.length, 'headshots with signed URLs');
    return NextResponse.json({ headshots: headshotsWithUrls });
  } catch (error) {
    console.error('Error in GET /api/headshots:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

