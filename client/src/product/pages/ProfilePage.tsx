import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lanyard } from "../Lanyard";
import { HoldButton } from "../HoldButton";
import { DotFigure } from "../DotFigure";
import { BossModel, themeFor } from "../bosses";
import { guideFor } from "../gods";
import { PassData, drawBack, drawFront, drawStrap } from "../pass";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../AuthProvider";
import { BirthDateField } from "../BirthDateField";
import { useProgress } from "../AppShell";
import { deleteOwnAccount, readableError, requestBirthDateChange, updateProfile } from "../api";
import { Button, ErrorState, Icons, Notice } from "../ui";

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
  const { record, route } = useProgress();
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

  const shown = profile?.full_name || user?.email?.split("@")[0] || "Climber";
  const sinceDate = profile?.created_at ? new Date(profile.created_at) : null;
  const passData: PassData = {
    name: shown, handle: profile?.username ?? null, level: route?.level?.level ?? null,
    altitude: record?.altitude.altitude ?? 0, camp: record?.altitude.camp?.name ?? null,
    since: sinceDate ? sinceDate.toLocaleDateString(undefined, { month: "short", year: "numeric" }) : null,
    id: user?.id ?? "",
  };
  const passKey = JSON.stringify(passData);
  const [art, setArt] = useState<{ front: string; back: string; strap: string } | null>(null);
  useEffect(() => {
    const data = JSON.parse(passKey) as PassData;
    if (!data.id) return;
    let live = true;
    void Promise.all([drawFront(data), drawBack(), drawStrap()])
      .then(([front, back, strap]) => { if (live) setArt({ front, back, strap }); });
    return () => { live = false; };
  }, [passKey]);

  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !deleting) setEditing(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, deleting]);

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

  const streak = record?.streak?.current ?? 0;
  const longest = Math.max(record?.streak?.longest ?? 0, streak);
  const beads = Math.min(21, Math.max(7, longest));
  const week = record?.week;
  const mods = route?.modules ?? [];
  const gods = mods.filter((m) => m.game).map((m, i) => {
    const g = m.game!;
    const guide = guideFor(g.slug, g.name, i);
    return { key: g.id, god: guide.god, figure: guide.figure, played: g.unlocked && g.runs > 0 };
  });
  const monsters = mods.filter((m) => m.boss).map((m) => {
    const b = m.boss!;
    return { key: b.id, theme: themeFor(b.slug, b.name), down: (b.times_defeated ?? 0) > 0 };
  });

  return (
    <div className="pn-wide pn-pf">
      <section className="pn-pf-top">
        <div className="pn-pf-pass">
          {art && (
            <Lanyard frontImage={art.front} backImage={art.back} strapImage={art.strap} cardColor="#0C0C0E"
                     strapColor="#101012" metal="gold" finish="glossy" size={0.62} strapLength={0.42}
                     breeze={0.35} label={`Climber pass for ${shown}`} />
          )}
        </div>
        <div className="pn-pf-side">
          <button type="button" className="pn-pf-edit" onClick={() => setEditing(true)}>
            <Icons.Settings width={15} height={15} /><span>Edit profile</span>
          </button>
          {profile?.bio && <p className="pn-pf-bio">{profile.bio}</p>}
          <div className="pn-pf-tile pn-pf-streak" style={{ ["--n" as string]: beads }}>
            <span className="pn-mono pn-pf-cap">Streak</span>
            <strong className="pn-pf-big">{streak}<small>{streak === 1 ? "day" : "days"}</small></strong>
            <span className="pn-pf-beads" aria-hidden="true">
              {Array.from({ length: beads }, (_, k) => (
                <i key={k} data-on={k < streak || undefined} data-best={k === longest - 1 || undefined}
                   style={{ ["--k" as string]: k }} />
              ))}
            </span>
            <span className="pn-mono pn-pf-cap">Best {longest}</span>
          </div>
          {week && (
            <dl className="pn-pf-tile pn-pf-week">
              <span className="pn-mono pn-pf-cap">This week</span>
              <div><dd>{week.runs_passed}</dd><dt>runs passed</dt></div>
              <div><dd>{week.questions_right}</dd><dt>answers right</dt></div>
              <div><dd>{week.bosses_fought}</dd><dt>monsters fought</dt></div>
            </dl>
          )}
        </div>
      </section>

      {gods.length > 0 && (
        <section className="pn-pf-hall">
          <h2 className="pn-mono pn-pf-cap pn-pf-hall-h">Pantheon <span>{gods.filter((g) => g.played).length} / {gods.length}</span></h2>
          <ul className="pn-pf-row">
            {gods.map((g) => (
              <li key={g.key} data-on={g.played || undefined}>
                <DotFigure id={g.figure} height={150} tone={g.played ? "gold" : "shadow"} pad={14} />
                <span className="pn-mono">{g.god}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {monsters.length > 0 && (
        <section className="pn-pf-hall pn-pf-hall--dark">
          <h2 className="pn-mono pn-pf-cap pn-pf-hall-h">Tartarus <span>{monsters.filter((m) => m.down).length} / {monsters.length}</span></h2>
          <ul className="pn-pf-row">
            {monsters.map((m) => (
              <li key={m.key} data-on={m.down || undefined} style={{ ["--bc" as string]: m.theme.colour }}>
                <BossModel theme={m.theme} pose={m.down ? "idle" : "shadow"} size={150} />
                <span className="pn-mono">{m.down ? m.theme.name : "?"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AnimatePresence>
        {editing && (
          <motion.div className="pn-pf-veil" key="veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      onClick={(e) => { if (e.target === e.currentTarget && !deleting) setEditing(false); }}>
            <motion.aside className="pn-pf-sheet" role="dialog" aria-modal="true" aria-label="Edit profile"
                          initial={{ x: 48, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 48, opacity: 0 }}
                          transition={{ type: "spring", stiffness: 380, damping: 34 }}>
              <header className="pn-pf-sheet-top">
                <div>
                  <h2 className="pn-pf-h">Edit profile</h2>
                  <p className="pn-mono pn-pf-mail">{address}</p>
                </div>
                <button type="button" className="pn-pf-x" aria-label="Close" disabled={deleting} onClick={() => setEditing(false)}>
                  <Icons.X width={16} height={16} />
                </button>
              </header>

              <form className="pn-pf-block" onSubmit={onSave}>
                {saved && <Notice tone="success">Profile saved.</Notice>}
                {formError && <Notice tone="error">{formError}</Notice>}
                <label className="pn-field">
                  <span className="pn-label">Name</span>
                  <input className={`pn-input${errors.fullName ? " pn-input--bad" : ""}`} autoFocus
                         value={fullName} onChange={(e) => setFullName(e.target.value)}
                         disabled={saving || !profile} autoComplete="name" />
                  {errors.fullName && <span className="pn-err">{errors.fullName}</span>}
                </label>
                <label className="pn-field">
                  <span className="pn-label">Username <span className="pn-faint">(optional)</span></span>
                  <input className={`pn-input${errors.username ? " pn-input--bad" : ""}`}
                         value={username} onChange={(e) => setUsername(e.target.value)}
                         disabled={saving || !profile} placeholder="climber" autoComplete="username" />
                  {errors.username && <span className="pn-err">{errors.username}</span>}
                </label>
                <label className="pn-field">
                  <span className="pn-label">Bio <span className="pn-faint">(optional)</span></span>
                  <textarea className={`pn-area pn-area--short${errors.bio ? " pn-area--bad" : ""}`}
                            value={bio} onChange={(e) => setBio(e.target.value)} disabled={saving || !profile}
                            placeholder="Say something about yourself" />
                  <span className="pn-mono pn-pf-count">{bio.length} / 280</span>
                  {errors.bio && <span className="pn-err">{errors.bio}</span>}
                </label>
                <Button type="submit" variant="primary" busy={saving} disabled={!dirty}>Save</Button>
              </form>

              <div className="pn-pf-block">
                <h3 className="pn-mono pn-pf-cap">Date of birth</h3>
                {dobSent ? (
                  <p className="pn-pf-note">
                    A link confirming <strong>{dateInWords(dob)}</strong> is on its way to your inbox.
                    Nothing changes until you follow it. It works once, for seven days.
                  </p>
                ) : !dobOpen ? (
                  <div className="pn-pf-line">
                    <span>{recorded ? dateInWords(recorded) : "–"}</span>
                    <Button variant="secondary" size="sm" disabled={!recorded || !address}
                            onClick={() => { setDobOpen(true); setDob(recorded ?? ""); setDobError(null); }}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <div className="pn-stack" style={{ ["--gap" as string]: "0.9rem" }}>
                    <BirthDateField label="New date of birth" value={dob} disabled={dobBusy}
                                    onChange={(v) => { setDob(v); setDobError(null); }} />
                    {wantedAge !== null && wantedAge < 18 && !dobBad && (
                      <Notice tone="warn">
                        That date makes you {wantedAge}. Confirming it closes your account until a
                        parent or legal guardian consents. We will ask for their email address.
                      </Notice>
                    )}
                    {dobError && <Notice tone="error">{dobError}</Notice>}
                    <div className="pn-row">
                      <Button variant="primary" size="sm" busy={dobBusy} disabled={!!dobBad}
                              onClick={() => void handleBirthDateLink()}>
                        {!dobBusy && <Icons.Inbox />}Email me a link
                      </Button>
                      <Button variant="ghost" size="sm" disabled={dobBusy}
                              onClick={() => { setDobOpen(false); setDob(""); setDobError(null); }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pn-pf-block">
                <h3 className="pn-mono pn-pf-cap">Password</h3>
                {pwSent ? (
                  <p className="pn-pf-note">A link to set a new password is on its way to your inbox.</p>
                ) : (
                  <>
                    {pwError && <Notice tone="error">{pwError}</Notice>}
                    <div className="pn-pf-line">
                      <span className="pn-pf-dots" aria-hidden="true">••••••••</span>
                      <Button variant="secondary" size="sm" busy={pwBusy} disabled={!address} onClick={() => void handlePasswordLink()}>
                        Email me a link
                      </Button>
                    </div>
                  </>
                )}
              </div>

              <div className="pn-pf-block pn-pf-acts">
                <Button variant="ghost" size="sm" onClick={() => { setEditing(false); window.dispatchEvent(new Event("pinnacle:tutorial")); }}>
                  Show me around again
                </Button>
                <Button variant="ghost" size="sm" busy={signingOut} onClick={handleSignOut}>
                  {!signingOut && <Icons.SignOut />}Sign out
                </Button>
              </div>

              <div className="pn-pf-block pn-pf-danger">
                <h3 className="pn-mono pn-pf-cap">Delete account</h3>
                {!confirming ? (
                  <div className="pn-pf-line">
                    <span className="pn-pf-note">Your account and progress go for good. <a href="/privacy#retention">How backups work</a></span>
                    <Button variant="danger" size="sm" onClick={() => { setConfirming(true); setDeleteError(null); }}>Delete</Button>
                  </div>
                ) : (
                  <div className="pn-danger-confirm">
                    <label className="pn-danger-label" htmlFor="pn-del-confirm">
                      Type <strong>{address}</strong> to confirm
                    </label>
                    <input id="pn-del-confirm" className="pn-input pn-danger-input" type="email" autoComplete="off"
                           spellCheck={false} value={typed} disabled={deleting}
                           onChange={(e) => setTyped(e.target.value)} placeholder={address} />
                    {deleteError && <p className="pn-danger-err" role="alert">{deleteError}</p>}
                    <div className="pn-danger-acts">
                      <HoldButton tone="danger" holdTime={2000} resetAfter={2500} busy={deleting} busyLabel="Deleting…"
                                  disabled={!matches} doneLabel="Deleting…" onHold={() => void handleDelete()}>
                        Hold to delete forever
                      </HoldButton>
                      <Button variant="ghost" size="sm" disabled={deleting}
                              onClick={() => { setConfirming(false); setTyped(""); setDeleteError(null); }}>
                        Keep it
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProfilePage;
