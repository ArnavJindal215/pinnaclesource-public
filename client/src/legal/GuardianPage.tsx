import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { GuardianRequest, getGuardianRequest, readableError, respondGuardianRequest } from "../product/api";
import { CONTACT_EMAIL, PRIVACY_PATH, TERMS_PATH } from "./policy";
import "./legal.css";

const GuardianPage: React.FC = () => {
  useProductGround();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [request, setRequest] = useState<GuardianRequest | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<"granted" | "declined" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getGuardianRequest(token)
      .then((r) => { if (live) setRequest(r); })
      .catch(() => { if (live) setRequest({ status: "invalid" }); });
    return () => { live = false; };
  }, [token]);

  const respond = async (decision: "granted" | "declined") => {
    setBusy(true);
    setError(null);
    try {
      await respondGuardianRequest(token, decision);
      setAnswer(decision);
    } catch (e) {
      setError(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const child = request?.child || "your child";

  return (
    <div className="pn lg">
      <header className="lg-top">
        <Link to="/" className="lg-home"><Mark size={18} />Pinnacle</Link>
      </header>

      <main className="lg-doc">
        <p className="lg-eyebrow">Parental consent</p>

        {!request && <p>Loading…</p>}

        {request && request.status === "invalid" && (
          <>
            <h1>This link is not valid</h1>
            <p>It may have been replaced by a newer request, or copied incompletely. If you
              expected a request, ask for a new one to be sent from the account.</p>
          </>
        )}

        {request && request.status === "expired" && (
          <>
            <h1>This link has expired</h1>
            <p>Consent links work for seven days. Ask for a new request to be sent from the account.</p>
          </>
        )}

        {request && (request.status === "granted" || request.status === "declined") && !answer && (
          <>
            <h1>This request has been answered</h1>
            <p>You {request.status === "granted" ? "consented to" : "declined"} this account already. To
              change your answer, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
          </>
        )}

        {answer === "granted" && (
          <>
            <h1>Thank you</h1>
            <p>You have consented, and {child}’s account is now open. You can withdraw consent at
              any time by writing to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>; the
              account will then be closed and its data deleted.</p>
          </>
        )}

        {answer === "declined" && (
          <>
            <h1>You have declined</h1>
            <p>{child}’s account stays closed. If you would like the account and its data deleted
              now, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
          </>
        )}

        {request && request.status === "open" && !answer && (
          <>
            <h1>{child === "your child" ? "Your child" : child} would like to use Pinnacle</h1>
            <p>
              Pinnacle is an interactive platform for learning how to code. {child === "your child" ? "Your child" : child}{" "}
              has created an account and named you as their parent or guardian. Because
              they are under 18, the account cannot be used until a parent or legal
              guardian consents.
            </p>
            <ul>
              <li>To provide the service, Pinnacle keeps their name, email address, date of birth and learning activity, including the code they submit.</li>
              <li>Pinnacle does not show advertising, does not use tracking cookies, and does not use artificial intelligence on personal data.</li>
              <li>The account and all of its data can be deleted at any time, either by them from their Profile page or by you on request.</li>
            </ul>
            <p>
              Please read the <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms of Use</Link> and
              the <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link> before
              you decide.
            </p>

            <label className="lg-check" style={{ marginTop: "1.6rem" }}>
              <input type="checkbox" checked={confirmed} disabled={busy}
                     onChange={(e) => setConfirmed(e.target.checked)} />
              <span>
                I am this person’s parent or legal guardian, I am 18 or over, and I have
                read the Terms of Use and the Privacy Policy.
              </span>
            </label>

            <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap" }}>
              <button type="button" className="pn-btn pn-btn--primary pn-btn--lg"
                      disabled={!confirmed || busy} onClick={() => void respond("granted")}>
                I consent
              </button>
              <button type="button" className="pn-btn pn-btn--secondary pn-btn--lg"
                      disabled={busy} onClick={() => void respond("declined")}>
                I do not consent
              </button>
            </div>
          </>
        )}

        {error && <p role="alert" style={{ color: "var(--danger, #E5484D)", marginTop: "1rem" }}>{error}</p>}
      </main>
    </div>
  );
};

export default GuardianPage;
