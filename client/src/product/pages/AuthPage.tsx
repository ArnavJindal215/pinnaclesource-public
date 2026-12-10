import React, { useEffect, useMemo, useState } from "react";
import { Mark } from "../../design/Mark";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../AuthProvider";
import { BirthDateField } from "../BirthDateField";
import { Button, Icons, Notice } from "../ui";
import "../product.css";
import { useProductGround } from "../useProductGround";
import { HoldToClimb } from "../HoldToClimb";
import { ADULT_AGE, PENDING_CONSENT_KEY, PRIVACY_PATH, PRIVACY_POLICY_VERSION, TERMS_PATH, ageFrom } from "../../legal/policy";
import "../../legal/legal.css";

const RIDGE = "M0 78 L14 58 L26 66 L42 30 L54 46 L66 24 L80 52 L92 40 L110 72 L120 62";

type Mode = "signin" | "signup";

interface FieldErrors { fullName?: string; email?: string; password?: string; birth?: string; guardian?: string }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const AuthPage: React.FC = () => {
  useProductGround();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { beginEmailSignIn, signUp, sendSignInEmail, signInWith, sendPasswordReset,
          recovering, setPassword: setAccountPassword, user, ready } = useAuth();
  const [emailSent, setEmailSent] = useState(false);
  const RESEND_SECONDS = 60;
  const [resendIn, setResendIn] = useState(0);

  const mode: Mode = params.get("mode") === "signup" ? "signup" : "signin";
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/app";

  const [fullName, setFullName] = useState("");
  const [birth, setBirth] = useState("");
  const [guardian, setGuardian] = useState("");
  const age = birth ? ageFrom(birth) : null;
  const minor = age !== null && age >= 0 && age < ADULT_AGE;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (ready && user && !recovering) navigate(redirectTo, { replace: true });
  }, [ready, user, recovering, navigate, redirectTo]);

  const setMode = (next: Mode, keepNotice = false) => {
    setParams(next === "signup" ? { mode: "signup" } : {}, { replace: true });
    setErrors({});
    setFormError(null);
    if (!keepNotice) setNotice(null);
  };

  const validate = useMemo(() => (): FieldErrors => {
    const next: FieldErrors = {};
    if (mode === "signup" && fullName.trim().length < 2) next.fullName = "Enter your name.";
    if (mode === "signup") {
      if (!birth || age === null || age < 0 || birth < "1900-01-01") next.birth = "Enter your date of birth.";
      else if (minor) {
        if (!EMAIL_RE.test(guardian.trim())) next.guardian = "Enter your parent's or guardian's email address.";
        else if (guardian.trim().toLowerCase() === email.trim().toLowerCase()) {
          next.guardian = "Use your parent's or guardian's own address, not yours.";
        }
      }
    }
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address.";
    if (mode === "signup") {
      if (password.length < 8) {
        next.password = "At least 8 characters.";
      } else if (!(/[a-zA-Z]/.test(password) && /[0-9]/.test(password))) {
        next.password = "Use at least one letter and one number.";
      }
    } else if (!password) {
      next.password = "Enter your password.";
    }
    return next;
  }, [mode, fullName, email, password, birth, age, minor, guardian]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setInterval(() => setResendIn((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [resendIn]);

  const providerSignIn = async (provider: "google" | "github") => {
    setFormError(null);
    if (mode === "signup") {
      if (!agreed) { setFormError("Please agree to the Privacy Policy to create an account."); return; }
      try { sessionStorage.setItem(PENDING_CONSENT_KEY, PRIVACY_POLICY_VERSION); } catch {  }
    }
    try { await signInWith(provider); }
    catch (e) { setFormError(e instanceof Error ? e.message : "Could not start sign-in."); }
  };

  const onSetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (newPassword.length < 8) { setFormError("Passwords need at least eight characters."); return; }
    if (newPassword !== confirmPassword) { setFormError("Those two do not match."); return; }
    setBusy(true);
    try {
      await setAccountPassword(newPassword);
      navigate("/app", { replace: true });
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not set that password.");
    } finally { setBusy(false); }
  };

  const onForgot = async () => {
    setFormError(null);
    setErrors({});
    if (!EMAIL_RE.test(email.trim())) {
      setErrors({ email: "Enter your email address first, then press this." });
      return;
    }
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setResetSent(true);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not send the link.");
    } finally { setBusy(false); }
  };

  const onSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setFormError(null);
    setNotice(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    if (mode === "signup" && !agreed) {
      setFormError("Please agree to the Privacy Policy to create an account.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { needsConfirmation } = await signUp({
          fullName, email, password,
          birthDate: birth,
          guardianEmail: minor ? guardian : undefined,
        });
        if (needsConfirmation) {
          try {
            await sendSignInEmail(email, true);
            setEmailSent(true);
            setResendIn(RESEND_SECONDS);
            setNotice(null);
          } catch (e) {
            setNotice(null);
            setFormError(e instanceof Error ? e.message : "Could not send the email.");
          }
          setPassword("");
          return;
        }
      } else {
        await beginEmailSignIn(email, password);
        setEmailSent(true);
        setResendIn(RESEND_SECONDS);
        setNotice(null);
        setPassword("");
        return;
      }
      navigate(redirectTo, { replace: true });
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pn pn-auth-page">
      <aside className="pn-auth-stage" aria-hidden="true">
        <svg className="pn-auth-ridge" viewBox="0 0 120 90" preserveAspectRatio="none">
          <path className="pn-auth-ridge-fill" d={`${RIDGE} L120 90 L0 90 Z`}
                fill="var(--accent)" />
          <path className="pn-auth-ridge-line" d={RIDGE}
                fill="none" stroke="var(--accent)" strokeWidth="0.9"
                strokeLinecap="round" strokeLinejoin="round"
                pathLength={1} />
        </svg>

        <div className="pn-auth-stage-in">
          <p className="pn-auth-claim">
            Learn Python<br />by writing it.
          </p>
          <p className="pn-auth-sub">
            Short lessons, real code and quick feedback. Pick up where you
            left off on any device.
          </p>

        </div>
      </aside>

      <div className="pn-auth">
        <div className="pn-auth-card pn-in">
          <Link to="/" className="pn-auth-mark pn-auth-mark--sm"><Mark size={18} />Pinnacle</Link>

          <h1 className="pn-auth-title">
            {mode === "signup" ? "Create your account" : "Welcome back"}
          </h1>
          <p className="pn-lede" style={{ marginBottom: "1.4rem" }}>
            {mode === "signup"
              ? "Create an account to start learning. Your progress is saved as you go."
              : "Sign in to pick up where you stopped."}
          </p>

          {recovering ? (
            <form onSubmit={onSetPassword} noValidate>
              <div className="pn-stack" style={{ ["--gap" as string]: "0.9rem" }}>
                <h1 className="pn-auth-title">Choose a new password</h1>
                <p className="pn-lede">
                  You are signed in on this link. Set a password and it takes
                  effect straight away.
                </p>

                {formError && <Notice tone="error">{formError}</Notice>}

                <label className="pn-field">
                  <span className="pn-label">New password</span>
                  <input className="pn-input" type="password" autoComplete="new-password"
                         value={newPassword} disabled={busy} autoFocus
                         onChange={(e) => setNewPassword(e.target.value)} />
                </label>

                <label className="pn-field">
                  <span className="pn-label">Confirm password</span>
                  <input className="pn-input" type="password" autoComplete="new-password"
                         value={confirmPassword} disabled={busy}
                         onChange={(e) => setConfirmPassword(e.target.value)} />
                </label>

                <Button type="submit" variant="primary" block busy={busy}
                        disabled={newPassword.length < 8 || newPassword !== confirmPassword}>
                  Set password and continue{!busy && <Icons.ArrowRight />}
                </Button>
              </div>
            </form>
          ) : resetSent ? (
            <div className="pn-inbox">
              <span className="pn-inbox-mark" aria-hidden="true"><Icons.Inbox /></span>
              <h1 className="pn-auth-title">Check your email</h1>
              <p className="pn-lede">
                If an account uses <strong className="pn-inbox-addr">{email.trim()}</strong>,
                a link to set a new password is on its way.
              </p>
              <p className="pn-inbox-note">
                It can take a minute, and it is worth a look in spam.
              </p>
              <div className="pn-row">
                <span className="pn-grow" />
                <button type="button" className="pn-auth-link"
                        onClick={() => { setResetSent(false); setFormError(null); }}>
                  Back to sign in
                </button>
              </div>
            </div>
          ) : emailSent ? (
            <div className="pn-inbox">
              <span className="pn-inbox-mark" aria-hidden="true"><Icons.Inbox /></span>

              <h1 className="pn-auth-title">Please check your email</h1>
              <p className="pn-lede">
                We have sent a link to <strong className="pn-inbox-addr">{email.trim()}</strong>.
                Open it on this device and you will be signed straight in.
              </p>

              {formError && <Notice tone="error">{formError}</Notice>}

              <p className="pn-inbox-note">
                It can take a minute to arrive, and it is worth a look in spam.
              </p>

              <div className="pn-row">
                <button type="button" className="pn-auth-link"
                        disabled={resendIn > 0 || busy}
                        onClick={async () => {
                          setFormError(null);
                          try {
                            await sendSignInEmail(email, mode === "signup");
                            setResendIn(RESEND_SECONDS);
                          } catch (e) {
                            setFormError(e instanceof Error ? e.message : "Could not resend.");
                          }
                        }}>
                  {resendIn > 0 ? `Send again in ${resendIn}s` : "Send it again"}
                </button>
                <span className="pn-grow" />
                <button type="button" className="pn-auth-link"
                        onClick={() => { setEmailSent(false); setNotice(null); setFormError(null); }}>
                  Use a different address
                </button>
              </div>
            </div>
          ) : (
          <>
          <div className="pn-auth-tabs" role="tablist" style={{ marginBottom: "1.3rem" }}>
            <button type="button" role="tab" className="pn-auth-tab"
                    aria-selected={mode === "signin"} onClick={() => setMode("signin")}>
              Sign in
            </button>
            <button type="button" role="tab" className="pn-auth-tab"
                    aria-selected={mode === "signup"} onClick={() => setMode("signup")}>
              Create account
            </button>
          </div>
          {mode === "signup" && (
            <label className="lg-check pn-auth-consent">
              <input type="checkbox" checked={agreed} disabled={busy}
                     onChange={(e) => { setAgreed(e.target.checked); setFormError(null); }} />
              <span>
                I have read and agree to the{" "}
                <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms of Use</Link> and the{" "}
                <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link>.
              </span>
            </label>
          )}

          <div className="pn-providers">
            <button type="button" className="pn-provider"
                    disabled={busy || (mode === "signup" && !agreed)}
                    onClick={() => providerSignIn("google")}>
              <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
                <path fill="#4285F4" d="M17.6 9.2c0-.6-.05-1.2-.16-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/>
                <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/>
                <path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8l3-2.3z"/>
                <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/>
              </svg>
              Continue with Google
            </button>
            <button type="button" className="pn-provider"
                    disabled={busy || (mode === "signup" && !agreed)}
                    onClick={() => providerSignIn("github")}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
              </svg>
              Continue with GitHub
            </button>
          </div>

          <div className="pn-or"><span>or use your email</span></div>

          <form onSubmit={onSubmit} noValidate>
            <div className="pn-stack" style={{ ["--gap" as string]: "0.9rem" }}>
              {notice && <Notice tone="success">{notice}</Notice>}
              {formError && <Notice tone="error">{formError}</Notice>}

              {mode === "signup" && (
                <label className="pn-field">
                  <span className="pn-label">Name</span>
                  <input
                    className={`pn-input${errors.fullName ? " pn-input--bad" : ""}`}
                    value={fullName} onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name" placeholder="Your name" disabled={busy}
                    aria-invalid={!!errors.fullName}
                  />
                  {errors.fullName && <span className="pn-err">{errors.fullName}</span>}
                </label>
              )}

              {mode === "signup" && (
                <BirthDateField label="Date of birth" value={birth} disabled={busy}
                                error={errors.birth} onChange={setBirth} />
              )}

              {mode === "signup" && minor && (
                <label className="pn-field">
                  <span className="pn-label">Parent or guardian’s email</span>
                  <input
                    className={`pn-input${errors.guardian ? " pn-input--bad" : ""}`}
                    type="email" value={guardian} autoComplete="off"
                    placeholder="parent@example.com" disabled={busy}
                    onChange={(e) => setGuardian(e.target.value)}
                    aria-invalid={!!errors.guardian}
                  />
                  <span className="pn-faint" style={{ fontSize: "0.78rem", lineHeight: 1.5 }}>
                    Because you are under 18, we will ask them to consent before
                    your account can be used.
                  </span>
                  {errors.guardian && <span className="pn-err">{errors.guardian}</span>}
                </label>
              )}

              <label className="pn-field">
                <span className="pn-label">Email</span>
                <input
                  className={`pn-input${errors.email ? " pn-input--bad" : ""}`}
                  type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email" placeholder="you@example.com" disabled={busy}
                  aria-invalid={!!errors.email}
                />
                {errors.email && <span className="pn-err">{errors.email}</span>}
              </label>

              <label className="pn-field">
                <span className="pn-label pn-label--split">
                  Password
                  {mode === "signin" && (
                    <button type="button" className="pn-auth-link pn-label-link"
                            disabled={busy} onClick={() => void onForgot()}>
                      Forgot it?
                    </button>
                  )}
                </span>
                <input
                  className={`pn-input${errors.password ? " pn-input--bad" : ""}`}
                  type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                  disabled={busy} aria-invalid={!!errors.password}
                />
                {errors.password && <span className="pn-err">{errors.password}</span>}
              </label>

              <HoldToClimb
                busy={busy}
                disabled={mode === "signup" && !agreed}
                label={mode === "signup" ? "Create account" : "Sign in"}
                onConfirm={() => { void onSubmit(); }}
              />
            </div>
          </form>
          </>
          )}

          {!emailSent && (
          <p className="pn-faint" style={{ fontSize: "0.8rem", marginTop: "1.3rem", textAlign: "center" }}>
            {mode === "signup" ? "Already have an account? " : "No account yet? "}
            <button
              type="button"
              onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
              style={{
                background: "none", border: "none", padding: 0, font: "inherit",
                color: "var(--accent)", cursor: "pointer", textDecoration: "underline",
              }}
            >
              {mode === "signup" ? "Sign in" : "Create one"}
            </button>
          </p>
          )}

          <p className="pn-auth-legal">
            {mode === "signup"
              ? <>An account can only be created after agreeing to the </>
              : <>By signing in, you agree to the </>}
            <Link to={TERMS_PATH}>Terms of Use</Link> and the{" "}
            <Link to={PRIVACY_PATH}>Privacy Policy</Link>. We never see your
            password.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
