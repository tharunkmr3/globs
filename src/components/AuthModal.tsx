"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, Mail, Lock, User as UserIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const supabase = createClient();
  const { showToast } = useToast();
  const { refreshSession } = useAuth();
  const popupRef = useRef<Window | null>(null);

  const closePopup = useCallback(() => {
    if (popupRef.current && !popupRef.current.closed) {
      try {
        popupRef.current.close();
      } catch (error) {
        console.warn("⚠️ Unable to close popup window", error);
      }
    }
    popupRef.current = null;
  }, []);

  // Listen for auth success from popup
  useEffect(() => {
    if (!isOpen) return;

    const handleMessage = async (event: MessageEvent) => {
      // Verify origin for security - accept from any subdomain of the main domain
      const allowedOrigins = [
        window.location.origin,
        'https://globs.space',
        'https://www.globs.space',
      ];
      
      // Also allow Netlify deploy previews
      const isNetlifyDeploy = event.origin.includes('--globs.netlify.app') || 
                              event.origin.includes('globs.netlify.app');
      
      const isAllowedOrigin = allowedOrigins.includes(event.origin) || isNetlifyDeploy;
      
      if (!isAllowedOrigin) {
        console.log('❌ Message from unauthorized origin:', event.origin);
        return;
      }

      if (event.data?.type === "SUPABASE_AUTH_SUCCESS") {
        console.log("✅ Google auth successful in popup from:", event.origin);
        closePopup();
        window.focus();
        await refreshSession();
        // Small delay to ensure auth state has propagated
        await new Promise(resolve => setTimeout(resolve, 500));
        showToast("Successfully signed in!", "success");
        onClose();
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [isOpen, onClose, refreshSession, showToast, closePopup]);

  useEffect(() => closePopup, [closePopup]);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });

        if (error) throw error;

        await refreshSession();
        // Small delay to ensure auth state has propagated
        await new Promise(resolve => setTimeout(resolve, 500));
        showToast("Account created! Please check your email to verify your account.", "success");
        onClose();
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        await refreshSession();
        // Small delay to ensure auth state has propagated
        await new Promise(resolve => setTimeout(resolve, 500));
        showToast("Welcome back!", "success");
        onClose();
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Authentication failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    try {
      // Open the popup BEFORE making the OAuth call so browsers allow window.close()
      const width = 500;
      const height = 600;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      popupRef.current = window.open(
        "about:blank",
        "Google Sign In",
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,location=no,status=no,menubar=no,scrollbars=yes,resizable=yes`
      );

      if (!popupRef.current || popupRef.current.closed) {
        popupRef.current = null;
        throw new Error("Failed to open popup. Please allow popups for this site.");
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?popup=true`,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        closePopup();
        throw error;
      }

      if (data?.url) {
        popupRef.current.location.href = data.url;
        showToast("Complete sign-in in the popup window", "info");
      } else {
        closePopup();
        throw new Error("No OAuth URL returned");
      }
    } catch (error) {
      closePopup();
      showToast(error instanceof Error ? error.message : "Google sign-in failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-xl border border-white/10 bg-[#0f0f13] p-6 shadow-2xl">
        {/* Close button */}
        <button
          onClick={() => {
            closePopup();
            onClose();
          }}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" />
        </button>

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white">
            {mode === "signin" ? "Welcome back" : "Create account"}
          </h2>
          <p className="mt-1 text-sm text-white/60">
            {mode === "signin"
              ? "Sign in to access premium features"
              : "Sign up to get started with premium features"}
          </p>
        </div>

        {/* Google Sign In */}
        <button
          onClick={handleGoogleAuth}
          disabled={loading}
          className="mb-4 flex w-full items-center justify-center gap-3 rounded-lg border border-white/10 bg-white px-4 py-3 text-sm font-medium text-black transition-colors hover:bg-white/90 disabled:opacity-50"
        >
          <svg className="size-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Continue with Google
        </button>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/10"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-[#0f0f13] px-2 text-white/40">Or continue with email</span>
          </div>
        </div>

        {/* Email/Password Form */}
        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-white">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="John Doe"
                  required={mode === "signup"}
                  className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-white placeholder-white/40 outline-none transition-colors focus:border-emerald-400/60 focus:bg-white/10"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-white">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-white/40" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-white placeholder-white/40 outline-none transition-colors focus:border-emerald-400/60 focus:bg-white/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-white">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-white/40" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-white placeholder-white/40 outline-none transition-colors focus:border-emerald-400/60 focus:bg-white/10"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 py-2.5 font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
          >
            {loading ? "Loading..." : mode === "signin" ? "Sign In" : "Sign Up"}
          </button>
        </form>

        {/* Toggle mode */}
        <div className="mt-4 text-center text-sm text-white/60">
          {mode === "signin" ? (
            <>
              Don&apos;t have an account?{" "}
              <button
                onClick={() => setMode("signup")}
                className="font-medium text-emerald-400 hover:text-emerald-300"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => setMode("signin")}
                className="font-medium text-emerald-400 hover:text-emerald-300"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
