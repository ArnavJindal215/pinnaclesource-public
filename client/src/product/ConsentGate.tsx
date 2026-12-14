import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { acceptPrivacyPolicy, readableError } from "./api";
import { useAuth } from "./AuthProvider";
import { Mark } from "../design/Mark";
import { PENDING_CONSENT_KEY, PRIVACY_PATH, PRIVACY_POLICY_VERSION, TERMS_PATH } from "../legal/policy";
import "../legal/legal.css";

export const ConsentGate: React.FC = () => {
  const { setProfile, signOut } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const accept = async () => {
    if (started.current) return;
    started.current = true;
    setSaving(true);
    setError(null);
    try {
      setProfile(await acceptPrivacyPolicy());
    } catch (e) {
      started.current = false;
      setError(readableError(e));
      setSaving(false);
    }
  };

  useEffect(() => {
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(PENDING_CONSENT_KEY);
      sessionStorage.removeItem(PENDING_CONSENT_KEY);
    } catch {  }
    if (pending === PRIVACY_POLICY_VERSION) void accept();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pn pn-langgate" role="dialog" aria-modal="true" aria-labelledby="pn-consent-h">
      <div className="pn-langgate-in">
        <Mark size={26} className="pn-langgate-mark" />
        <p className="pn-mono pn-langgate-eyebrow">Before you continue</p>
        <h1 id="pn-consent-h" className="pn-langgate-h">Terms and privacy</h1>

        <p className="lg-consent-copy">
          Please read our <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms
          of Use</Link> and <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy
          Policy</Link>. They set out the rules for using Pinnacle, what personal
          data it collects and why, who it is shared with, and how you can delete it.
        </p>

        <label className="lg-check">
          <input type="checkbox" checked={agreed} disabled={saving}
                 onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            I have read and agree to the{" "}
            <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms of Use</Link> and the{" "}
            <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link>.
          </span>
        </label>

        <button type="button" className="pn-btn pn-btn--primary pn-btn--lg"
                style={{ width: "100%" }}
                disabled={!agreed || saving} onClick={() => void accept()}>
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

export default ConsentGate;
