"use client";

import { useEffect, useState } from "react";
import { X, Zap, Check } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { CREDIT_PACKAGES } from "@/lib/stripe/constants";
import { createPortal } from "react-dom";

interface RechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function RechargeModal({ isOpen, onClose }: RechargeModalProps) {
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const handlePackageSelect = async (priceId: string, amount: number, credits: number) => {
    if (!user) {
      toast.error("Please login to purchase credits");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ priceId, amount, credits }),
      });

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create checkout session");
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl rounded-xl border border-white/10 bg-[#0f0f13] p-6 shadow-2xl">
        {/* Close button */}
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
        >
          <X className="size-5" />
        </button>

        {/* Header */}
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <Zap className="size-6 text-yellow-400" />
            <h2 className="text-2xl font-bold text-white">Recharge Credits</h2>
          </div>
          <p className="text-sm text-white/60">
            100 credits = $1 USD • Use credits for AI features
          </p>
        </div>

        {/* Credit Packages */}
        <div className="grid gap-4 sm:grid-cols-3">
          {CREDIT_PACKAGES.map((pkg) => (
            <button
              key={pkg.priceId}
              onClick={() => handlePackageSelect(pkg.priceId, pkg.amount, pkg.credits)}
              disabled={loading}
              className={`group relative rounded-lg border p-4 text-left transition-all hover:border-emerald-400/60 hover:bg-emerald-400/5 disabled:opacity-50 ${
                'popular' in pkg && pkg.popular
                  ? "border-emerald-400/60 bg-emerald-400/10"
                  : "border-white/10 bg-white/5"
              }`}
            >
              {'popular' in pkg && pkg.popular && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-medium text-black">
                  Popular
                </div>
              )}
              
              <div className="mb-2 text-2xl font-bold text-white">
                ${pkg.amount / 100}
              </div>
              <div className="mb-1 text-lg font-medium text-emerald-400">
                {pkg.credits} credits
              </div>
              <div className="text-xs text-white/40">
                ${(pkg.amount / 100 / pkg.credits).toFixed(4)} per credit
              </div>
            </button>
          ))}
        </div>

        {/* Features */}
        <div className="mt-6 space-y-2 rounded-lg border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-sm font-medium text-white">What you get:</div>
          <div className="flex items-start gap-2 text-sm text-white/60">
            <Check className="mt-0.5 size-4 flex-shrink-0 text-emerald-400" />
            <span>Access to AI-powered features</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white/60">
            <Check className="mt-0.5 size-4 flex-shrink-0 text-emerald-400" />
            <span>No subscription required</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white/60">
            <Check className="mt-0.5 size-4 flex-shrink-0 text-emerald-400" />
            <span>Credits never expire</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white/60">
            <Check className="mt-0.5 size-4 flex-shrink-0 text-emerald-400" />
            <span>Secure payment via Stripe</span>
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="mt-4 text-center text-sm text-white/60">
            Redirecting to checkout...
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
