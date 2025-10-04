"use client";

import { ExternalLink, MessageSquare, LogIn, User, LogOut, Loader2 } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { useToast } from "@/contexts/ToastContext";

import FeedbackSheet from "./FeedbackSheet";
import AuthModal from "./AuthModal";
import RechargeModal from "./RechargeModal";
import { useAuth } from "@/contexts/AuthContext";

export default function AppFooter() {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const feedbackBtnRef = useRef<HTMLButtonElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const { user, profile, signOut, refreshProfile, loading } = useAuth();
  const { showToast } = useToast();

  // Log profile changes
  useEffect(() => {
    console.log('👣 AppFooter: Profile changed:', profile?.credits);
  }, [profile]);

  // Handle payment success using URL params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    
    if (paymentStatus === 'success' && user) {
      showToast('Payment successful! Credits added to your account.', 'success');
      // Refresh profile to get updated credits
      refreshProfile();
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
    } else if (paymentStatus === 'cancelled') {
      showToast('Payment cancelled', 'error');
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [user, refreshProfile, showToast]);

  // Close user menu when clicking outside
  useEffect(() => {
    if (!showUserMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showUserMenu]);

  useEffect(() => {
    if (!user) {
      setShowUserMenu(false);
      setIsSigningOut(false);
    }
  }, [user]);

  useEffect(() => {
    if (loading) {
      setShowUserMenu(false);
    }
  }, [loading]);

  const handleSignOut = async () => {
    if (isSigningOut) return;

    setIsSigningOut(true);
    try {
      await signOut();
      setShowUserMenu(false);
      showToast('Signed out successfully', 'success');
    } catch (error) {
      console.error('Sign out error:', error);
      showToast('Failed to sign out', 'error');
    } finally {
      setIsSigningOut(false);
    }
  };

  const rawCredits = profile?.credits as number | null | undefined;
  const creditsValue =
    profile && typeof rawCredits === 'number' && Number.isFinite(rawCredits)
      ? rawCredits
      : profile
      ? 0
      : null;
  const formattedCredits =
    creditsValue !== null ? `${Math.max(0, creditsValue).toFixed(0)} credits` : null;

  return (
    <footer className="relative z-50 w-full border-t border-[#1f1f1f] bg-black h-[36px]">
      <div className="relative mx-auto flex h-full w-full items-center justify-between px-4">
        {/* Left: Designer credit */}
        <div className="text-xs text-slate-200">
          Designed and developed by{" "}
          <a
            href="https://www.tharunjosh.co"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-100 hover:text-emerald-300"
          >
            Tharun Josh <ExternalLink className="size-3" />
          </a>
        </div>

        {/* Right: Credits and Feedback */}
        <div className="relative flex items-center gap-4">
          {loading ? (
            <div className="inline-flex items-center gap-2 text-xs text-slate-200">
              <Loader2 className="size-3 animate-spin" />
              Loading account…
            </div>
          ) : user ? (
            <>
              <button
                type="button"
                onClick={() => setIsRechargeModalOpen(true)}
                disabled={profile === null}
                className="inline-flex items-center gap-1.5 text-xs text-slate-200 transition-colors hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-slate-200"
                title="Click to recharge"
              >
                {formattedCredits ?? (
                  <span className="inline-flex items-center gap-1">
                    <Loader2 className="size-3 animate-spin" />
                    Credits
                  </span>
                )}
              </button>

              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-200 transition-colors hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-slate-200"
                  disabled={profile === null}
                >
                  {profile?.avatar_url ? (
                    <Image
                      src={profile.avatar_url}
                      alt="Profile"
                      width={16}
                      height={16}
                      className="size-4 rounded-full"
                    />
                  ) : (
                    <User className="size-3" />
                  )}
                  {profile ? profile.full_name || user.email?.split("@")[0] || 'Account' : 'Loading…'}
                </button>

                {/* User dropdown */}
                {showUserMenu && profile && (
                  <div className="absolute bottom-full right-0 mb-2 z-[100] w-48 rounded-lg border border-white/10 bg-[#0f0f13] py-1 shadow-xl backdrop-blur-sm">
                    <div className="px-3 py-2 text-xs text-white/60 border-b border-white/10">
                      {user.email}
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="flex w-full items-center gap-2 px-3 py-2 text-xs text-left text-slate-100 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                    >
                      <LogOut className="size-3" />
                      Sign out
                      {isSigningOut && <Loader2 className="size-3 ml-auto animate-spin" />}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-200 transition-colors hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-slate-200"
            >
              <LogIn className="size-3" />
              Login
            </button>
          )}

          {/* Feedback button */}
          <button
            ref={feedbackBtnRef}
            type="button"
            onClick={() => setIsFeedbackOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-200 transition-colors hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-slate-200"
            aria-expanded={isFeedbackOpen}
            aria-haspopup="dialog"
            aria-label="Send feedback"
          >
            <MessageSquare className="size-3 mt-px" />
            Send feedback
          </button>

          <FeedbackSheet
            open={isFeedbackOpen}
            onClose={() => setIsFeedbackOpen(false)}
            anchorRef={feedbackBtnRef}
          />
        </div>
      </div>

      {/* Auth Modal */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      
      {/* Recharge Modal */}
      <RechargeModal isOpen={isRechargeModalOpen} onClose={() => setIsRechargeModalOpen(false)} />
    </footer>
  );
}
