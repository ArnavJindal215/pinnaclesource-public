import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { ApiError, getProfile, readableError } from "./api";
import { Profile } from "./types";
import { PRIVACY_POLICY_VERSION } from "../legal/policy";

interface AuthValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  ready: boolean;
  profileError: string | null;
  checkPassword(email: string, password: string): Promise<{ unconfirmed: boolean }>;
  signUp(input: {
    fullName: string; email: string; password: string;
    birthDate: string; guardianEmail?: string;
  }): Promise<{ needsConfirmation: boolean }>;
  emailTaken(email: string): Promise<boolean | null>;
  sendCode(email: string, purpose: CodePurpose): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signInWith(provider: "google" | "github"): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  recovering: boolean;
  setPassword(next: string): Promise<void>;
  signOut(): Promise<void>;
  refreshProfile(): Promise<void>;
  setProfile(next: Profile): void;
}

export type CodePurpose = "signin" | "signup";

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

  const checkPassword = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.rpc("check_password", { p_email: email.trim().toLowerCase(), p_password: password });
    if (error) throw new Error("We couldn't check your password. Please try again.");
    const result = data as { status?: string; unconfirmed?: boolean } | null;
    if (result?.status === "ok") return { unconfirmed: result.unconfirmed === true };
    if (result?.status === "locked") throw new Error("Too many wrong tries. Wait 15 minutes, or reset your password.");
    throw new Error("That password is wrong.");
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
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error("An account with that email already exists. Sign in instead.");
    }
    return { needsConfirmation: !data.session };
  }, []);

  const emailTaken = useCallback(async (email: string) => {
    const { data, error } = await supabase.rpc("email_registered", { p_email: email.trim().toLowerCase() });
    return error ? null : data === true;
  }, []);

  const sendCode = useCallback(async (email: string, purpose: CodePurpose) => {
    const address = email.trim().toLowerCase();
    const { error } = purpose === "signup"
      ? await supabase.auth.resend({ type: "signup", email: address })
      : await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
    if (!error) return;
    if (/for (this|that) email|after \d+ seconds?|only request this/i.test(error.message)) return;
    if (/rate|limit/i.test(error.message)) {
      throw new Error("We're sending a lot of emails right now. Please try again in an hour.");
    }
    if (/not found|signups|not allowed/i.test(error.message)) throw new Error("No account uses that address.");
    if (/invalid/i.test(error.message) && /email/i.test(error.message)) {
      throw new Error("We couldn't send the email. Please try again later, or write to support@climbpinnacle.org.");
    }
    throw new Error(error.message);
  }, []);

  const verifyCode = useCallback(async (email: string, code: string) => {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type: "email" });
    if (!error) return;
    if (/password first/i.test(error.message)) throw new Error("Please enter your password again.");
    throw new Error(
      /expired|invalid|not found/i.test(error.message)
        ? "That code is wrong or has expired."
        : /rate|limit|many/i.test(error.message)
        ? "Too many tries. Wait a minute, then try again."
        : error.message
    );
  }, []);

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
    checkPassword,
    signUp,
    emailTaken,
    sendCode,
    verifyCode,
    signInWith,
    sendPasswordReset,
    recovering,
    setPassword,
    signOut,
    refreshProfile,
    setProfile: setProfileState,
  }), [session, profile, ready, profileError, checkPassword, signUp, emailTaken, sendCode, verifyCode, sendPasswordReset, recovering, setPassword,
       signInWith, signOut, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
