import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { readableError, reloadOwnProfile, requestGuardianConsent, setBirthDate } from "./api";
import { useAuth } from "./AuthProvider";
import { BirthDateField } from "./BirthDateField";
import { Mark } from "../design/Mark";
import { PRIVACY_PATH, TERMS_PATH } from "../legal/policy";
import "../legal/legal.css";

export const AgeGate: React.FC = () => {
  const { setProfile, signOut } = useAuth();
  const [birth, setBirth] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!birth) { setError("Enter your date of birth."); return; }
    setSaving(true);
    setError(null);
    try {
      setProfile(await setBirthDate(birth));
    } catch (e) {
      setError(readableError(e));
      setSaving(false);
    }
  };

  return (
    <div className="pn pn-langgate" role="dialog" aria-modal="true" aria-labelledby="pn-age-h">
      <div className="pn-langgate-in">
        <Mark size={26} className="pn-langgate-mark" />
        <p className="pn-mono pn-langgate-eyebrow">Before you continue</p>
        <h1 id="pn-age-h" className="pn-langgate-h">Your date of birth</h1>
        <p className="lg-consent-copy">
          Pinnacle asks everyone for their date of birth. If you are under 18, a
          parent or guardian will be asked to consent before your account can be
          used. If you get it wrong, you can correct it later from your Profile.
        </p>

        <BirthDateField label="Date of birth" value={birth} disabled={saving}
                        style={{ marginBottom: "1.2rem", textAlign: "left" }}
                        onChange={(v) => { setBirth(v); setError(null); }} />

        <button type="button" className="pn-btn pn-btn--primary pn-btn--lg" style={{ width: "100%" }}
                disabled={!birth || saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Continue"}
        </button>

        {error && <p className="pn-langgate-err" role="alert">{error}</p>}

        <button type="button" className="pn-langgate-out" onClick={() => void signOut()}>
          Sign out instead
        </button>
      </div>
    </div>
  );
};

const RESEND_SECONDS = 60;

export const GuardianGate: React.FC = () => {
  const { profile, setProfile, signOut } = useAuth();
  const [email, setEmail] = useState(profile?.guardian_email ?? "");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const declined = profile?.guardian_status === "declined";

  useEffect(() => {
    if (wait <= 0) return;
    const id = setInterval(() => setWait((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [wait]);

  useEffect(() => {
    if (!sentTo) return;
    const id = setInterval(async () => {
      try { setProfile(await reloadOwnProfile()); } catch {  }
    }, 20000);
    return () => clearInterval(id);
  }, [sentTo, setProfile]);

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      await requestGuardianConsent(email);
      setSentTo(email.trim().toLowerCase());
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The request could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const checkAgain = async () => {
    setError(null);
    try {
      const next = await reloadOwnProfile();
      setProfile(next);
      if (next.guardian_status !== "granted") setError("No answer yet. Ask them to check their inbox, and their spam folder.");
    } catch (e) { setError(readableError(e)); }
  };

  return (
    <div className="pn pn-langgate" role="dialog" aria-modal="true" aria-labelledby="pn-guardian-h">
      <div className="pn-langgate-in">
        <Mark size={26} className="pn-langgate-mark" />
        <p className="pn-mono pn-langgate-eyebrow">Parental consent</p>
        <h1 id="pn-guardian-h" className="pn-langgate-h">Ask a parent or guardian</h1>

        {declined && !sentTo && (
          <p className="lg-consent-copy"><strong>Your parent or guardian declined the last request.</strong> If
            that was a mistake, you can send them a new one.</p>
        )}

        {sentTo ? (
          <>
            <p className="lg-consent-copy">
              A request has been sent to <strong>{sentTo}</strong>. Your account opens as soon as they say yes, and this page will update
              by itself. Their link works for seven days.
            </p>
            <button type="button" className="pn-btn pn-btn--primary pn-btn--lg" style={{ width: "100%" }}
                    onClick={() => void checkAgain()}>
              Check again
            </button>
            <button type="button" className="pn-langgate-out" disabled={wait > 0}
                    onClick={() => { setSentTo(null); setError(null); }}>
              {wait > 0 ? `Send again or change the address in ${wait}s` : "Send again or change the address"}
            </button>
          </>
        ) : (
          <>
            <p className="lg-consent-copy">
              Because you are under 18, a parent or legal guardian needs to
              consent before you can use Pinnacle. Enter their email address and
              we will send them a link, with the{" "}
              <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms of Use</Link> and the{" "}
              <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link>.
            </p>
            <label className="pn-field" style={{ marginBottom: "1.2rem" }}>
              <span className="pn-label">Parent or guardian’s email</span>
              <input className="pn-input" type="email" autoComplete="off" value={email}
                     placeholder="parent@example.com" disabled={sending}
                     onChange={(e) => { setEmail(e.target.value); setError(null); }} />
            </label>
            <button type="button" className="pn-btn pn-btn--primary pn-btn--lg" style={{ width: "100%" }}
                    disabled={!email.trim() || sending} onClick={() => void send()}>
              {sending ? "Sending…" : "Send the request"}
            </button>
          </>
        )}

        {error && <p className="pn-langgate-err" role="alert">{error}</p>}

        <button type="button" className="pn-langgate-out" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  );
};
