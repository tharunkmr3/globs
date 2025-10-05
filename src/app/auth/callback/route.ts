import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'
  const isPopup = searchParams.get('popup') === 'true'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // If this is a popup window, return HTML that closes the popup
      if (isPopup) {
        return new NextResponse(
          `
          <!DOCTYPE html>
          <html>
            <head>
              <title>Authentication Successful</title>
              <style>
                body {
                  margin: 0;
                  padding: 0;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 100vh;
                  background: #1a1a1c;
                  color: white;
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                }
                .container {
                  text-align: center;
                }
                .spinner {
                  display: inline-block;
                  width: 32px;
                  height: 32px;
                  border: 4px solid rgba(52, 211, 153, 0.2);
                  border-top-color: #34d399;
                  border-radius: 50%;
                  animation: spin 0.8s linear infinite;
                  margin-bottom: 16px;
                }
                @keyframes spin {
                  to { transform: rotate(360deg); }
                }
                .message {
                  font-size: 14px;
                  color: rgba(255, 255, 255, 0.6);
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="spinner"></div>
                <p class="message">Authentication successful! Closing window...</p>
              </div>
              <script>
                // Notify parent window
                try {
                  if (window.opener && !window.opener.closed) {
                    // Post to all possible origins for reliability
                    const origins = [
                      '${origin}',
                      'https://globs.space',
                      'https://www.globs.space'
                    ];
                    
                    origins.forEach(targetOrigin => {
                      try {
                        window.opener.postMessage(
                          { type: 'SUPABASE_AUTH_SUCCESS' },
                          targetOrigin
                        );
                        console.log('✅ Posted auth success message to:', targetOrigin);
                      } catch (err) {
                        console.log('⚠️ Could not post to:', targetOrigin);
                      }
                    });
                  } else {
                    console.warn('⚠️ Parent window not available');
                  }
                } catch (error) {
                  console.error('❌ Error posting message to parent:', error);
                }
                
                // Close popup after a brief delay
                setTimeout(() => {
                  try {
                    window.close();
                  } catch (error) {
                    console.error('❌ Error closing window:', error);
                  }
                }, 1000);
              </script>
            </body>
          </html>
          `,
          {
            status: 200,
            headers: {
              'Content-Type': 'text/html',
            },
          }
        );
      }

      // Regular redirect for non-popup flow
      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`)
      } else {
        return NextResponse.redirect(`${origin}${next}`)
      }
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/auth/auth-code-error`)
}

