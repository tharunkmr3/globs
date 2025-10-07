"use client";

import { LogIn, User, LogOut, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useToast } from "@/contexts/ToastContext";

import AuthModal from "./AuthModal";
import RechargeModal from "./RechargeModal";
import { useAuth } from "@/contexts/AuthContext";

export default function AppHeader() {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const { user, profile, signOut, refreshProfile, loading } = useAuth();
  const { showToast } = useToast();

  // Log profile changes
  useEffect(() => {
    console.log("👣 AppHeader: Profile changed:", profile?.credits);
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
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0b0b11]/90 backdrop-blur">
      <div className="mx-auto flex h-11 w-full items-center justify-between px-4 sm:px-4">
        <Link href="/" className="inline-flex items-center">
          <Image
            src="/logo_full_gradient.svg"
            alt="Creative Playground"
            width={140}
            height={24}
            priority
            className="h-6 w-auto"
          />
        </Link>

        <div className="flex items-center gap-4">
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
                  {profile ? profile.full_name || user.email?.split("@")[0] || "Account" : "Loading…"}
                </button>

                {showUserMenu && profile && (
                  <div className="absolute right-0 top-full mt-2 z-[100] w-48 rounded-lg border border-white/10 bg-[#0f0f13] py-1 shadow-xl backdrop-blur-sm">
                    <div className="border-b border-white/10 px-3 py-2 text-xs text-white/60">
                      {user.email}
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-100 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                    >
                      <LogOut className="size-3" />
                      Sign out
                      {isSigningOut && <Loader2 className="ml-auto size-3 animate-spin" />}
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
        </div>
      </div>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <RechargeModal isOpen={isRechargeModalOpen} onClose={() => setIsRechargeModalOpen(false)} />
    </header>
  );
}
