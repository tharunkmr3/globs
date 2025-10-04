"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import type { User, Session, AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { Database } from "@/types/database.types";

type UserProfile = Database["public"]["Tables"]["user_profiles"]["Row"];

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Create a stable supabase instance
  const supabase = useMemo(() => createClient(), []);

  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const PROFILE_CACHE_KEY = "glob_creator__profile_cache";

  const readProfileCache = useCallback((): Record<string, UserProfile> => {
    if (typeof window === "undefined") {
      return {};
    }

    try {
      const raw = window.localStorage.getItem(PROFILE_CACHE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw) as Record<string, UserProfile>;
      return parsed ?? {};
    } catch (error) {
      console.warn("⚠️ AuthContext: Failed to read profile cache", error);
      return {};
    }
  }, []);

  const writeProfileCache = useCallback((cache: Record<string, UserProfile>) => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(cache));
    } catch (error) {
      console.warn("⚠️ AuthContext: Failed to write profile cache", error);
    }
  }, []);

  const getCachedProfile = useCallback(
    (userId: string) => {
      const cache = readProfileCache();
      return cache[userId] ?? null;
    },
    [readProfileCache]
  );

  const cacheProfile = useCallback(
    (userId: string, profileData: UserProfile) => {
      const cache = readProfileCache();
      cache[userId] = profileData;
      writeProfileCache(cache);
    },
    [readProfileCache, writeProfileCache]
  );

  const fetchProfile = useCallback(async (userId: string) => {
    console.log('👤 AuthContext: Fetching profile for user:', userId);
    // Create fresh client for data fetching
    const client = createClient();
    const { data, error } = await client
      .from("user_profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("❌ AuthContext: Error fetching profile:", error);
      return null;
    }

    console.log('✅ AuthContext: Profile data received:', data);
    cacheProfile(userId, data);
    return data;
  }, [cacheProfile]);

  const refreshProfile = useCallback(async () => {
    // Use a function to get the latest user state
    setUser((currentUser) => {
      console.log('🔄 AuthContext: refreshProfile called, user:', currentUser?.id);
      if (currentUser) {
        fetchProfile(currentUser.id)
          .then((profileData) => {
            console.log('✅ AuthContext: Profile fetched:', profileData);
            setProfile(profileData);
            console.log('✅ AuthContext: Profile state updated');
          })
          .catch((error) => {
            console.error('❌ AuthContext: Error refreshing profile:', error);
          });
      } else {
        console.warn('⚠️ AuthContext: No user to refresh profile for');
      }
      return currentUser; // Return unchanged user
    });
  }, [fetchProfile]);

  const syncSession = useCallback(async () => {
    try {
      const {
        data: { session: latestSession },
      } = await supabase.auth.getSession();

      if (!isMountedRef.current) {
        return;
      }

      const activeSession = latestSession ?? null;
      setSession(activeSession);
      setUser(activeSession?.user ?? null);

      if (!activeSession?.user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const cachedProfile = getCachedProfile(activeSession.user.id);

      if (cachedProfile) {
        setProfile(cachedProfile);
        setLoading(false);
      } else {
        setProfile(null);
        setLoading(true);
      }

      const profileData = await fetchProfile(activeSession.user.id);

      if (!isMountedRef.current) {
        return;
      }

      if (profileData) {
        setProfile(profileData);
      } else if (!cachedProfile) {
        setProfile(null);
      }

      setLoading(false);
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      console.error('❌ AuthContext: Error syncing session:', error);
      setLoading(false);
    }
  }, [supabase, fetchProfile, getCachedProfile]);

  useEffect(() => {
    syncSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, _session) => {
      console.log('🔐 Auth state changed:', _event, _session?.user?.id);
      syncSession();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, syncSession]);

  const signOut = useCallback(async () => {
    const signOutStartedAt = typeof performance !== 'undefined' ? performance.now() : null;
    try {
      console.log('🚪 Starting signout...');

      type SignOutResult =
        | { timedOut: false; error: AuthError | null }
        | { timedOut: true; error: null };

      const clearAuthState = () => {
        setUser(null);
        setSession(null);
        setProfile(null);
        setLoading(false);
      };

      let timeoutId: number | undefined;
      const signOutPromise = supabase.auth.signOut({ scope: 'local' });

      const result = await Promise.race<SignOutResult>([
        signOutPromise.then(({ error }) => {
          if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
            timeoutId = undefined;
          }
          return { error, timedOut: false as const };
        }),
        new Promise<SignOutResult>((resolve) => {
          timeoutId = window.setTimeout(() => {
            timeoutId = undefined;
            resolve({ error: null, timedOut: true });
          }, 5000);
        }),
      ]);

      if (result.timedOut) {
        const elapsed = signOutStartedAt !== null ? performance.now() - signOutStartedAt : undefined;
        console.warn(
          `⏱️ Supabase signOut timed out${elapsed !== undefined ? ` after ${Math.round(elapsed)}ms` : ''}; clearing local auth state manually.`
        );
        clearAuthState();

        signOutPromise
          .then(({ error }) => {
            if (error) {
              console.error('Supabase signOut eventually returned an error:', error);
            } else {
              const eventualElapsed =
                signOutStartedAt !== null ? Math.round(performance.now() - signOutStartedAt) : null;
              console.log(
                `✅ Supabase signOut eventually completed after timeout${
                  eventualElapsed !== null ? ` (${eventualElapsed}ms total)` : ''
                }.`
              );
            }
          })
          .catch((err) => {
            console.error('Supabase signOut eventually rejected:', err);
          });

        return;
      }

      if (result.error) {
        console.error('Supabase signOut error:', result.error);
        throw result.error;
      }

      const successElapsed =
        signOutStartedAt !== null ? Math.round(performance.now() - signOutStartedAt) : null;
      console.log(
        `✅ Signout successful${successElapsed !== null ? ` (${successElapsed}ms)` : ''}`
      );
      clearAuthState();
    } catch (error) {
      const failureElapsed =
        signOutStartedAt !== null ? Math.round(performance.now() - signOutStartedAt) : null;
      if (failureElapsed !== null) {
        console.error(`Sign out failed after ${failureElapsed}ms:`, error);
      } else {
        console.error('Sign out failed:', error);
      }
      throw error;
    }
  }, [supabase]);

  // Memoize the context value to prevent unnecessary re-renders
  const contextValue = useMemo(() => ({
    user,
    session,
    profile,
    loading,
    signOut,
    refreshProfile,
    refreshSession: syncSession,
  }), [user, session, profile, loading, signOut, refreshProfile, syncSession]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
