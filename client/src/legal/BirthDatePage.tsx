
import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { BirthDateRequest, confirmBirthDateChange, getBirthDateRequest, readableError } from "../product/api";
import { CONTACT_EMAIL } from "./policy";
import "./legal.css";

const inWords = (day: string): string => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
};

type State = BirthDateRequest | "invalid" | null;

const BirthDatePage: React.FC = () => {
  useProductGround();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [request, setRequest] = useState<State>(null);
  const [applied, setApplied] = useState<{ needs_guardian: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getBirthDateRequest(token)
      .then((r) => { if (live) setRequest(r); })
      .catch(() => { if (live) setRequest("invalid"); });
    return () => { live = false; };
  }, [token]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      setApplied(await confirmBirthDateChange(token));
    } catch (e) {
      setError(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const open = request && request !== "invalid" && !request.confirmed && !request.expired;

  return (
    <div className="pn lg">
      <header className="lg-top">
        <Link to="/" className="lg-home"><Mark size={18} />Pinnacle</Link>
      </header>

      <main className="lg-doc">
        <p className="lg-eyebrow">Date of birth</p>

        {!request && <p>Loading…</p>}

        {request === "invalid" && (
          <>
            <h1>This link is not valid</h1>
            <p>It may have been replaced by a newer request, or copied incompletely. You
              can ask for a new one from your Profile page.</p>
            <p><Link to="/app/profile">Go to your profile</Link></p>
          </>
        )}

        {request && request !== "invalid" && request.expired && !request.confirmed && (
          <>
            <h1>This link has expired</h1>
            <p>Confirmation links work for seven days. Ask for a new one from your
              Profile page. Your date of birth has not changed.</p>
            <p><Link to="/app/profile">Go to your profile</Link></p>
          </>
        )}

        {request && request !== "invalid" && request.confirmed && !applied && (
          <>
            <h1>This change is already confirmed</h1>
            <p>Your date of birth is recorded as {inWords(request.new_birth_date)}. To
              correct it again, start from your Profile page.</p>
            <p><Link to="/app/profile">Go to your profile</Link></p>
          </>
        )}

        {applied && (
          <>
            <h1>Your date of birth is updated</h1>
            {applied.needs_guardian ? (
              <>
                <p>
                  It is now {request && request !== "invalid" ? inWords(request.new_birth_date) : "the date you confirmed"}.
                  Because that is under 18, your account needs a parent's or legal
                  guardian's consent before it can be used again. The next time you
                  sign in you will be asked for their email address, and they will get
                  a link to consent.
                </p>
                <p><Link to="/app">Sign in and ask a parent</Link></p>
              </>
            ) : (
              <>
                <p>
                  It is now {request && request !== "invalid" ? inWords(request.new_birth_date) : "the date you confirmed"}.
                  Nothing else about your account has changed, and your progress is
                  exactly where you left it.
                </p>
                <p><Link to="/app">Back to the climb</Link></p>
              </>
            )}
          </>
        )}

        {open && !applied && (
          <>
            <h1>Confirm your new date of birth</h1>
            <p>
              A change was requested on the account this link was sent to. Nothing has
              happened yet. Check the date below. If it is right, confirm it. If it is
              not, close this page and ask again from your Profile.
            </p>

            <p className="lg-stamp">{inWords((request as BirthDateRequest).new_birth_date)}</p>

            {(request as BirthDateRequest).needs_guardian && (
              <p>
                <strong>This date makes the account a minor's.</strong> Confirming it
                will close the account until a parent or legal guardian consents. You
                will be asked for their email address the next time you sign in. That
                is the same check every account under 18 goes through.
              </p>
            )}

            <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap", marginTop: "1.6rem" }}>
              <button type="button" className="pn-btn pn-btn--primary pn-btn--lg"
                      disabled={busy} onClick={() => void confirm()}>
                Confirm this date
              </button>
              <Link to="/app/profile" className="pn-btn pn-btn--secondary pn-btn--lg">
                Not now
              </Link>
            </div>

            <p className="lg-note">
              If you did not ask for this, ignore it and the date stays as it is. If
              these keep arriving, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </p>
          </>
        )}

        {error && <p role="alert" style={{ color: "var(--danger, #E5484D)", marginTop: "1rem" }}>{error}</p>}
      </main>
    </div>
  );
};

export default BirthDatePage;
