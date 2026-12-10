import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../AuthProvider";
import { BirthDateField } from "../BirthDateField";
import { useProgress } from "../AppShell";
import { Cairn } from "../Tutorial";
import { Tag } from "../ui";
import { deleteOwnAccount, readableError, requestBirthDateChange, updateProfile } from "../api";
import { Button, ErrorState, Icons, Notice, Panel, Skeleton } from "../ui";

const USERNAME_RE = /^[a-z0-9_]{3,24}$/i;

const asDay = (day: string): Date => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const dateInWords = (day: string): string =>
  asDay(day).toLocaleDateString(undefined, {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
const ageOn = (day: string): number => {
  const [y, m, d] = day.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
};

const ProfilePage: React.FC = () => {
  const { profile, user, setProfile, refreshProfile, profileError, signOut,
          sendPasswordReset } = useAuth();
  const { record } = useProgress();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setUsername(profile.username ?? "");
    setBio(profile.bio ?? "");
  }, [profile]);

  const dirty = !!profile && (
    fullName !== (profile.full_name ?? "") ||
    username !== (profile.username ?? "") ||
    bio !== (profile.bio ?? "")
  );

  const onSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSaved(false);

    const found: Record<string, string> = {};
    if (fullName.trim().length < 2) found.fullName = "Enter your name.";
    if (username.trim() && !USERNAME_RE.test(username.trim())) {
      found.username = "3–24 characters: letters, numbers and underscores.";
    }
    if (bio.length > 280) found.bio = "Keep it under 280 characters.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const next = await updateProfile({
        full_name: fullName.trim(),
        username: username.trim() || null,
        bio: bio.trim(),
      });
      setProfile(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 3200);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const address = (profile?.email ?? user?.email ?? "").trim();
  const matches = typed.trim().toLowerCase() === address.toLowerCase() && address.length > 0;

  const handleDelete = async () => {
    if (!matches || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteOwnAccount();
      await signOut();
      navigate("/", { replace: true });
    } catch (e) {
      setDeleteError(readableError(e));
      setDeleting(false);
    }
  };

  const [pwSent, setPwSent] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const [dobOpen, setDobOpen] = useState(false);
  const [dob, setDob] = useState("");
  const [dobBusy, setDobBusy] = useState(false);
  const [dobSent, setDobSent] = useState(false);
  const [dobError, setDobError] = useState<string | null>(null);

  const recorded = profile?.birth_date ?? null;
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const wantedAge = dob ? ageOn(dob) : null;
  const dobBad =
    !dob ? "Choose a date." :
    dob > todayValue ? "That date is in the future." :
    Number(dob.slice(0, 4)) < 1900 ? "Enter a valid date of birth." :
    dob === recorded ? "That is already the date on your account." : null;

  const handleBirthDateLink = async () => {
    if (dobBad) { setDobError(dobBad); return; }
    setDobError(null);
    setDobBusy(true);
    try {
      await requestBirthDateChange(dob);
      setDobSent(true);
    } catch (e) {
      setDobError(readableError(e));
    } finally { setDobBusy(false); }
  };

  const handlePasswordLink = async () => {
    setPwError(null);
    setPwBusy(true);
    try {
      await sendPasswordReset(address);
      setPwSent(true);
    } catch (e) {
      setPwError(readableError(e));
    } finally { setPwBusy(false); }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  if (profileError && !profile) {
    return <ErrorState message={profileError} onRetry={() => void refreshProfile()} />;
  }

  return (
    <div className="pn-slim pn-in">
      <header className="pn-head">
        <h1>Profile</h1>
        <p>Your account and settings.</p>
      </header>

      <section className="pn-standing">
        <div className="pn-standing-mark">
          <span className="pn-standing-avatar">
            {profile?.avatar_url
              ? <img src={profile.avatar_url} alt="" />
              : (profile?.full_name ?? user?.email ?? "?").slice(0, 2).toUpperCase()}
          </span>
        </div>
        <div className="pn-grow" style={{ minWidth: 0 }}>
          <p className="pn-standing-name">{profile?.full_name || user?.email?.split("@")[0]}</p>
          <p className="pn-mono" style={{ textTransform: "none", letterSpacing: "0.02em",
                                           overflowWrap: "anywhere" }}>{user?.email}</p>
          <div className="pn-row pn-wrap" style={{ marginTop: "0.7rem" }}>
            {record?.altitude.camp && <Tag tone="done">{record.altitude.camp.name}</Tag>}
            <Tag>{record?.altitude.altitude ?? 0} m</Tag>
            <Tag>{record?.altitude.challenges_completed ?? 0} challenges</Tag>
          </div>
        </div>
      </section>

      {!!record?.skills.length && (
        <section className="pn-panel pn-panel-body pn-sect pn-hide-phone">
          <div className="pn-row" style={{ marginBottom: "1rem" }}>
            <h2 className="pn-h2 pn-grow" style={{ fontSize: "0.92rem" }}>Skills</h2>
            <span className="pn-mono">mastery / 100</span>
          </div>
          <div className="pn-stack" style={{ ["--gap" as string]: "0.85rem" }}>
            {record.skills.map((sk) => (
              <div key={sk.id} style={{ ["--nc" as string]: sk.accent } as React.CSSProperties}>
                <div className="pn-row" style={{ marginBottom: "0.3rem" }}>
                  <span className="pn-grow pn-truncate"
                        style={{ fontSize: "0.86rem", color: "var(--text)" }}>{sk.name}</span>
                  <span className="pn-mono" style={{ color: sk.accent }}>{sk.mastery}</span>
                </div>
                <div className="pn-meter">
                  <div className="pn-meter-fill"
                       style={{ width: `${sk.mastery}%`, background: sk.accent }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <Panel title="Profile">
        {!profile ? (
          <div className="pn-stack">
            <Skeleton w="30%" h={11} /><Skeleton h={38} />
            <Skeleton w="30%" h={11} /><Skeleton h={38} />
          </div>
        ) : (
          <form onSubmit={onSave}>
            <div className="pn-stack" style={{ ["--gap" as string]: "1rem" }}>
              {saved && <Notice tone="success">Profile saved.</Notice>}
              {formError && <Notice tone="error">{formError}</Notice>}

              <label className="pn-field">
                <span className="pn-label">Name</span>
                <input className={`pn-input${errors.fullName ? " pn-input--bad" : ""}`}
                       value={fullName} onChange={(e) => setFullName(e.target.value)}
                       disabled={saving} autoComplete="name" />
                {errors.fullName && <span className="pn-err">{errors.fullName}</span>}
              </label>

              <label className="pn-field">
                <span className="pn-label">Username <span className="pn-faint">(optional)</span></span>
                <input className={`pn-input${errors.username ? " pn-input--bad" : ""}`}
                       value={username} onChange={(e) => setUsername(e.target.value)}
                       disabled={saving} placeholder="climber" autoComplete="username" />
                {errors.username && <span className="pn-err">{errors.username}</span>}
              </label>

              <label className="pn-field">
                <span className="pn-label">Bio <span className="pn-faint">(optional)</span></span>
                <textarea className={`pn-area pn-area--short${errors.bio ? " pn-area--bad" : ""}`}
                          value={bio} onChange={(e) => setBio(e.target.value)} disabled={saving}
                          placeholder="Say something about yourself" />
                <span className="pn-mono" style={{ color: "var(--text-faint)", marginTop: "0.3rem" }}>
                  {bio.length} / 280
                </span>
                {errors.bio && <span className="pn-err">{errors.bio}</span>}
              </label>

              <div className="pn-row">
                <Button type="submit" variant="primary" busy={saving} disabled={!dirty}>
                  Save changes
                </Button>
                {dirty && !saving && <span className="pn-faint" style={{ fontSize: "0.83rem" }}>Unsaved changes</span>}
              </div>
            </div>
          </form>
        )}
      </Panel>

      <Panel title="Account" className="pn-sect">
        <div className="pn-stack" style={{ ["--gap" as string]: "0.7rem" }}>
          <div className="pn-row">
            <span className="pn-mono pn-kv-key">Email</span>
            <span>{user?.email}</span>
          </div>
          <div className="pn-row">
            <span className="pn-mono pn-kv-key">Member since</span>
            <span>
              {profile?.created_at
                ? new Date(profile.created_at).toLocaleDateString(undefined, {
                    year: "numeric", month: "long", day: "numeric",
                  })
                : "—"}
            </span>
          </div>
          <div className="pn-row">
            <span className="pn-mono pn-kv-key">Account ID</span>
            <span className="pn-mono pn-truncate" style={{ fontSize: "0.7rem" }}>{user?.id}</span>
          </div>
        </div>
      </Panel>

      <div className="pn-actions">
        <div className="pn-action">
          <span className="pn-action-icon"><Cairn size={30} /></span>
          <div className="pn-grow">
            <p className="pn-action-title">Replay the walkthrough</p>
            <p className="pn-action-note">
              Pinn shows you around again: the Ascent, the trials and
              Tartarus.
            </p>
          </div>
          <Button variant="secondary" size="sm"
            onClick={() => {
              window.dispatchEvent(new Event("pinnacle:tutorial"));
            }}>
            Show me<Icons.ArrowRight />
          </Button>
        </div>
      </div>

      <Panel title="Date of birth" className="pn-sect">
        {dobSent ? (
          <div className="pn-row pn-row--top">
            <span className="pn-inbox-mark" aria-hidden="true"><Icons.Inbox /></span>
            <div className="pn-grow">
              <p className="pn-action-title">Check your email</p>
              <p className="pn-action-note">
                A link confirming <strong>{dateInWords(dob)}</strong> is on its way to{" "}
                <strong className="pn-inbox-addr">{address}</strong>. Your date of birth
                does not change until you follow it. The link works once, and for seven days.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="pn-row" style={{ marginBottom: "0.9rem" }}>
              <span className="pn-mono pn-kv-key">Recorded</span>
              <span>{recorded ? dateInWords(recorded) : "—"}</span>
            </div>

            {!dobOpen ? (
              <>
                <p className="pn-faint" style={{ fontSize: "0.88rem", marginBottom: "0.9rem" }}>
                  Mistyped it when you signed up? Enter the right one and we email you a
                  link to confirm it. Nothing changes until you follow the link.
                </p>
                <Button variant="secondary" disabled={!recorded || !address}
                        onClick={() => { setDobOpen(true); setDob(recorded ?? ""); setDobError(null); }}>
                  <Icons.Inbox />Change date of birth
                </Button>
              </>
            ) : (
              <div className="pn-stack" style={{ ["--gap" as string]: "0.9rem" }}>
                <BirthDateField label="New date of birth" value={dob} disabled={dobBusy}
                                style={{ maxWidth: "24rem" }}
                                onChange={(v) => { setDob(v); setDobError(null); }} />

                {wantedAge !== null && wantedAge < 18 && !dobBad && (
                  <Notice tone="warn">
                    That date makes you {wantedAge}. Confirming it will close your
                    account until a parent or legal guardian consents. You will be
                    asked for their email address, and they will get a link.
                  </Notice>
                )}
                {dobError && <Notice tone="error">{dobError}</Notice>}

                <div className="pn-row">
                  <Button variant="primary" busy={dobBusy} disabled={!!dobBad}
                          onClick={() => void handleBirthDateLink()}>
                    {!dobBusy && <Icons.Inbox />}Email me a link
                  </Button>
                  <Button variant="ghost" disabled={dobBusy}
                          onClick={() => { setDobOpen(false); setDob(""); setDobError(null); }}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Panel>

      <Panel title="Password" className="pn-sect">
        {pwSent ? (
          <div className="pn-row pn-row--top">
            <span className="pn-inbox-mark" aria-hidden="true"><Icons.Inbox /></span>
            <div className="pn-grow">
              <p className="pn-action-title">Check your email</p>
              <p className="pn-action-note">
                A link to set a new password is on its way to{" "}
                <strong className="pn-inbox-addr">{address}</strong>. It works
                once, and not for long.
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="pn-faint" style={{ fontSize: "0.88rem", marginBottom: "0.9rem" }}>
              We'll email you a link to set a new password. You'll stay signed in here.
            </p>
            {pwError && <div style={{ marginBottom: "0.9rem" }}><Notice tone="error">{pwError}</Notice></div>}
            <Button variant="secondary" busy={pwBusy} disabled={!address}
                    onClick={() => void handlePasswordLink()}>
              {!pwBusy && <Icons.Inbox />}Change password
            </Button>
          </>
        )}
      </Panel>

      <Panel title="Session" className="pn-sect">
        <p className="pn-faint" style={{ fontSize: "0.88rem", marginBottom: "0.9rem" }}>
          Sign out of this device. Your progress stays on your account.
        </p>
        <Button variant="danger" busy={signingOut} onClick={handleSignOut}>
          {!signingOut && <Icons.SignOut />}Sign out
        </Button>
      </Panel>

      <Panel title="Delete account" className="pn-sect pn-danger">
        <p className="pn-faint" style={{ fontSize: "0.88rem", marginBottom: "0.9rem" }}>
          This deletes your account and all your progress right away. You can't
          undo it. The{" "}
          <a href="/privacy#retention">Privacy Policy</a> explains how long
          residual copies can remain in our providers’ backups and logs.
        </p>

        {!confirming ? (
          <Button variant="danger" onClick={() => { setConfirming(true); setDeleteError(null); }}>
            Delete my account
          </Button>
        ) : (
          <div className="pn-danger-confirm">
            <label className="pn-danger-label" htmlFor="pn-del-confirm">
              Type <strong>{address}</strong> to confirm
            </label>
            <input
              id="pn-del-confirm"
              className="pn-input pn-danger-input"
              type="email"
              autoComplete="off"
              spellCheck={false}
              value={typed}
              disabled={deleting}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={address}
            />

            {deleteError && <p className="pn-danger-err" role="alert">{deleteError}</p>}

            <div className="pn-danger-acts">
              <Button variant="danger" busy={deleting} disabled={!matches}
                      onClick={() => void handleDelete()}>
                Delete forever
              </Button>
              <Button variant="ghost" disabled={deleting}
                      onClick={() => { setConfirming(false); setTyped(""); setDeleteError(null); }}>
                Keep my account
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default ProfilePage;
