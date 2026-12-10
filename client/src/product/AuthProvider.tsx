import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, supabaseNoStore } from "../lib/supabase";
import { ApiError, getProfile, readableError } from "./api";
import { Profile } from "./types";
import { PRIVACY_POLICY_VERSION } from "../legal/policy";

interface AuthValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  ready: boolean;
  profileError: string | null;
  beginEmailSignIn(email: string, password: string): Promise<void>;
  signUp(input: {
    fullName: string; email: string; password: string;
    birthDate: string; guardianEmail?: string;
  }): Promise<{ needsConfirmation: boolean }>;
  sendSignInEmail(email: string, isNewAccount: boolean): Promise<void>;
  signInWith(provider: "google" | "github"): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  recovering: boolean;
  setPassword(next: string): Promise<void>;
  signOut(): Promise<void>;
  refreshProfile(): Promise<void>;
  setProfile(next: Profile): void;
}

const AuthContext = createContext<AuthValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const loadedFor = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      setProfileError(null);
      const row = await getProfile(userId);
      setProfileState(row);
      loadedFor.current = userId;
    } catch (error) {
      setProfileState(null);
      setProfileError(error instanceof ApiError ? error.message : readableError(error));
    }
  }, []);

  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session ?? null);
      if (data.session?.user) {
        void loadProfile(data.session.user.id).finally(() => alive && setReady(true));
      } else {
        setReady(true);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (!alive) return;
      setSession(next ?? null);

      if (event === "PASSWORD_RECOVERY") setRecovering(true);

      if (!next?.user) {
        setProfileState(null);
        loadedFor.current = null;
        setReady(true);
        return;
      }
      if (event !== "TOKEN_REFRESHED" && loadedFor.current !== next.user.id) {
        setTimeout(() => { void loadProfile(next.user.id).finally(() => setReady(true)); }, 0);
      } else {
        setReady(true);
      }
    });

    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const beginEmailSignIn = useCallback(async (email: string, password: string) => {
    const address = email.trim().toLowerCase();

    const { error } = await supabaseNoStore.auth.signInWithPassword({ email: address, password });
    if (error) {
      throw new Error(
        error.message.match(/invalid login credentials/i)
          ? "That email and password do not match an account."
          : error.message.match(/email not confirmed/i)
          ? "Confirm your email first. Check your inbox for the code."
          : error.message
      );
    }
    await supabaseNoStore.auth.signOut({ scope: "local" });

    await mailerRef.current(address, false);
  }, []);

  const signUp = useCallback(async (input: {
    fullName: string; email: string; password: string;
    birthDate: string; guardianEmail?: string;
  }) => {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/app`,
        data: {
          full_name: input.fullName.trim(),
          first_name: input.fullName.trim().split(/\s+/)[0] ?? "",
          last_name: input.fullName.trim().split(/\s+/).slice(1).join(" "),
          policy_version: PRIVACY_POLICY_VERSION,
          birth_date: input.birthDate,
          guardian_email: input.guardianEmail?.trim().toLowerCase() || undefined,
        },
      },
    });
    if (error) {
      throw new Error(
        error.message.match(/already registered|already exists/i)
          ? "An account with that email already exists. Sign in instead."
          : error.message.match(/password/i)
          ? "That password is too short. Use at least 8 characters."
          : error.message
      );
    }
    return { needsConfirmation: !data.session };
  }, []);

  const mailerRef = useRef<(email: string, isNew: boolean) => Promise<void>>(
    async () => {}
  );

  const sendSignInEmail = useCallback(async (email: string, isNewAccount: boolean) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: isNewAccount,
        emailRedirectTo: `${window.location.origin}/app`,
      },
    });
    if (error) {
      if (/invalid/i.test(error.message) && /email/i.test(error.message)) {
        throw new Error(
          "We couldn't send the email. Please try again later, or write to support@climbpinnacle.org."
        );
      }
      if (/rate|limit|seconds/i.test(error.message)) {
        throw new Error(
          /for (this|that) email|after \d+ seconds?/i.test(error.message)
            ? "We just sent a link to this address. Wait a minute before asking for another."
            : "We're sending a lot of emails right now. Please try again in an hour."
        );
      }
      if (/not found|signups/i.test(error.message)) {
        throw new Error("No account uses that address.");
      }
      throw new Error(error.message);
    }
  }, []);

  mailerRef.current = sendSignInEmail;

  const sendPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}/auth?recover=1` },
    );
    if (error && /rate|limit|seconds/i.test(error.message)) {
      throw new Error("A reset link has just been sent to this address. Give it a minute.");
    }
  }, []);

  const setPassword = useCallback(async (next: string) => {
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) {
      throw new Error(
        /should be different|same as the old/i.test(error.message)
          ? "That is already your password. Choose a different one."
          : /at least|too short|6 characters/i.test(error.message)
          ? "Passwords need at least eight characters."
          : /weak|pwned|compromised|breach/i.test(error.message)
          ? "That password has appeared in a known breach. Choose another."
          : error.message,
      );
    }
    setRecovering(false);

    void supabase.functions.invoke("password-changed").catch(() => {});
  }, []);

  const signInWith = useCallback(async (provider: "google" | "github") => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/app` },
    });
    if (error) {
      throw new Error(
        /not enabled|provider/i.test(error.message)
          ? `${provider === "google" ? "Google" : "GitHub"} sign-in is not enabled on this project yet.`
          : error.message
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    setProfileState(null);
    loadedFor.current = null;
    const { error } = await supabase.auth.signOut();
    if (error && !error.message.match(/session|missing/i)) throw new Error(error.message);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) await loadProfile(session.user.id);
  }, [session, loadProfile]);

  const value = useMemo<AuthValue>(() => ({
    user: session?.user ?? null,
    session,
    profile,
    ready,
    profileError,
    beginEmailSignIn,
    signUp,
    sendSignInEmail,
    signInWith,
    sendPasswordReset,
    recovering,
    setPassword,
    signOut,
    refreshProfile,
    setProfile: setProfileState,
  }), [session, profile, ready, profileError, beginEmailSignIn, signUp, sendSignInEmail, sendPasswordReset, recovering, setPassword,
       signInWith, signOut, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function displayName(profile: Profile | null, user: User | null): string {
  return profile?.full_name?.trim() || profile?.username?.trim()
    || user?.email?.split("@")[0] || "Climber";
}
