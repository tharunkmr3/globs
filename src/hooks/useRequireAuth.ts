"use client";

import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

/**
 * Custom hook to require authentication for a feature.
 * Shows a toast message if the user is not logged in.
 * Returns the user if logged in, null otherwise.
 * 
 * Usage:
 * const user = useRequireAuth("You need to login to use this feature");
 * if (!user) return;
 * // Continue with the feature logic
 */
export function useRequireAuth(message: string = "Please login to access this feature") {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      toast.error(message);
    }
  }, [user, loading, message]);

  return user;
}

/**
 * Function to check if user is authenticated before performing an action.
 * Shows a modal or toast if not authenticated.
 * 
 * Usage:
 * const { checkAuth } = useAuth();
 * 
 * const handlePremiumFeature = () => {
 *   if (!checkAuth("Login to use this premium feature")) {
 *     return;
 *   }
 *   // Continue with feature logic
 * };
 */
export function checkAuthWithToast(
  isAuthenticated: boolean,
  message: string = "Please login to access this feature"
): boolean {
  if (!isAuthenticated) {
    toast.error(message);
    return false;
  }
  return true;
}

