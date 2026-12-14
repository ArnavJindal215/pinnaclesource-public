import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { gsap } from "gsap";
import { Mark } from "../../design/Mark";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, type CodePurpose } from "../AuthProvider";
import { BirthDateField } from "../BirthDateField";
import { Button, Icons, Notice } from "../ui";
import "../product.css";
import { useProductGround } from "../useProductGround";
import { HoldButton } from "../HoldButton";
import { CodeSlots } from "../CodeSlots";
import { Cairn } from "../Pinn";
import { PasswordField, type Meter } from "../PasswordField";
import { sfx } from "../sfx";
import { haptic } from "../haptics";
import { isCommon } from "../passwords";
import { ADULT_AGE, PENDING_CONSENT_KEY, PRIVACY_PATH, PRIVACY_POLICY_VERSION, TERMS_PATH, ageFrom } from "../../legal/policy";
import "../../legal/legal.css";

type Mode = "signin" | "signup";
type Step = "start" | "name" | "birth" | "email" | "password";

const FLOW: Record<Mode, Step[]> = {
  signin: ["email", "password"],
  signup: ["start", "name", "birth", "email", "password"],
};

interface FieldErrors { fullName?: string; email?: string; password?: string; birth?: string; guardian?: string }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface Check { label: string; ok: boolean; bad?: boolean }

const passwordChecks = (pw: string): Check[] => [
  { label: "8 or more characters", ok: pw.length >= 8 },
  { label: "A letter and a number", ok: /[a-zA-Z]/.test(pw) && /[0-9]/.test(pw) },
];
const allOk = (items: Check[]) => items.every((c) => c.ok);
const tooCommon = (pw: string) => pw.length >= 8 && isCommon(pw);
const TAKEN = "You already have an account with this email.";
const NO_ACCOUNT = "No account uses that address.";
const COMMON = "That password is too common. Pick another one.";

const meterFor = (pw: string, items: Check[], flag: boolean): Meter => {
  const common = tooCommon(pw);
  if (allOk(items) && !common) return { progress: 1, tone: "ok" };
  const tone = flag || common ? "bad" : "todo";
  const part = 0.56 * Math.min(pw.length, 8) / 8 + (/[a-zA-Z]/.test(pw) ? 0.18 : 0) + (/[0-9]/.test(pw) ? 0.18 : 0);
  return { progress: Math.min(0.9, part), tone };
};

const useCheckSounds = (items: Check[], bad: boolean, on: boolean) => {
  const met = items.filter((c) => c.ok).length;
  const all = met === items.length && !bad;
  const last = useRef({ met, bad });
  useEffect(() => {
    const was = last.current;
    last.current = { met, bad };
    if (!on) return;
    if (bad && !was.bad) sfx.caught();
    else if (met > was.met) (all ? sfx.sealed : sfx.ruleMet)();
  }, [met, bad, all, on]);
};

const Checks: React.FC<{ id: string; items: Check[]; flag?: boolean }> = ({ id, items, flag = false }) => (
  <ul className="pn-checks" id={id}>
    {items.map((c) => (
      <li key={c.label} className="pn-check" data-state={c.ok ? "ok" : flag || c.bad ? "bad" : "todo"}>
        <span className="pn-check-mark" aria-hidden="true" />
        {c.label}
        <span className="pn-sr">{c.ok ? ", done" : ", not yet"}</span>
      </li>
    ))}
  </ul>
);

const MARK = "M3 29 H29 V16.5 L3 23.5 Z M6 19.5 L29 13 V3 L6 10 Z";
const WAVE = "M-32 0 Q-24 -2.4 -16 0 T0 0 T16 0 T32 0 T48 0 V40 H-32 Z";
const SWELL = "M-32 -1.4 Q-24 1 -16 -1.4 T0 -1.4 T16 -1.4 T32 -1.4 T48 -1.4 V40 H-32 Z";

const WaterMark: React.FC<{ level: number }> = ({ level }) => {
  const tilt = useRef<SVGGElement>(null);
  const was = useRef(level);
  const full = level >= 0.999;
  useEffect(() => {
    const g = tilt.current;
    const rose = level - was.current;
    was.current = level;
    if (!g || !rose || still() || typeof g.animate !== "function") return;
    const s = Math.sign(rose) * Math.min(1, 0.35 + Math.abs(rose) * 5);
    g.animate(
      [{ transform: "rotate(0deg)" }, { transform: `rotate(${-8 * s}deg)` }, { transform: `rotate(${4.5 * s}deg)` },
       { transform: `rotate(${-1.6 * s}deg)` }, { transform: "rotate(0deg)" }],
      { duration: 820, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [level]);
  const y = 31 - Math.max(0, Math.min(1, level)) * 30;
  return (
    <svg className="pn-water" viewBox="0 0 32 32" aria-hidden="true" data-full={full || undefined}>
      <defs><clipPath id="pn-water-clip"><path d={MARK} /></clipPath></defs>
      <path className="pn-water-shell" d={MARK} />
      <g clipPath="url(#pn-water-clip)">
        <g ref={tilt} className="pn-water-tilt">
          <g className="pn-water-level" style={{ transform: `translateY(${y}px)` }}>
            <path className="pn-water-back" d={SWELL} />
            <path className="pn-water-front" d={WAVE} />
          </g>
        </g>
      </g>
      <path className="pn-water-edge" d={MARK} />
    </svg>
  );
};

const part = (n: number, of: number) => Math.max(0, Math.min(1, n / of));

let played = false;

const REACH = 120;

const CODE_LENGTH = 6;

const DotField: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const base = document.createElement("canvas");
    const bed = base.getContext("2d");
    const halo = document.createElement("canvas");
    const glow = halo.getContext("2d");
    if (!canvas || !ctx || !bed || !glow) return;
    const calm = still();
    let w = 0, h = 0, dpr = 1, gap = 26, ox = 0, oy = 0, cols = 0, rows = 0, raf = 0, last = 0, alive = true;
    let px = -1e4, py = -1e4;
    let room = new Float32Array(0), heat = new Float32Array(0);
    const live = new Set<number>();
    const fit = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      gap = w < 640 ? 22 : 26;
      canvas.width = base.width = Math.round(w * dpr);
      canvas.height = base.height = Math.round(h * dpr);
      halo.width = halo.height = Math.round(20 * dpr);
      const g = glow.createRadialGradient(halo.width / 2, halo.width / 2, 0, halo.width / 2, halo.width / 2, halo.width / 2);
      g.addColorStop(0, "rgba(242, 241, 238, 0.8)");
      g.addColorStop(1, "rgba(242, 241, 238, 0)");
      glow.fillStyle = g;
      glow.fillRect(0, 0, halo.width, halo.width);
      cols = Math.ceil(w / gap) + 1; rows = Math.ceil(h / gap) + 1;
      ox = (w - (cols - 1) * gap) / 2; oy = (h - (rows - 1) * gap) / 2;
      room = new Float32Array(cols * rows); heat = new Float32Array(cols * rows); live.clear();
      bed.setTransform(dpr, 0, 0, dpr, 0, 0);
      bed.fillStyle = "#F2F1EE";
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = ox + i * gap, y = oy + j * gap;
          const far = Math.min(1, Math.hypot((x - w / 2) / (w * 0.62), (y - h / 2) / (h * 0.62)));
          const v = 1 - 0.5 * far * far;
          room[j * cols + i] = v;
          bed.globalAlpha = 0.2 * v;
          bed.beginPath();
          bed.arc(x, y, 1, 0, Math.PI * 2);
          bed.fill();
        }
      }
    };
    const frame = (now: number) => {
      raf = 0;
      if (!alive) return;
      const dt = last ? Math.min(now - last, 64) : 16.7;
      last = now;
      const want = new Map<number, number>();
      const i0 = Math.max(0, Math.floor((px - REACH - ox) / gap)), i1 = Math.min(cols - 1, Math.ceil((px + REACH - ox) / gap));
      const j0 = Math.max(0, Math.floor((py - REACH - oy) / gap)), j1 = Math.min(rows - 1, Math.ceil((py + REACH - oy) / gap));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(ox + i * gap - px, oy + j * gap - py);
          if (d >= REACH) continue;
          const n = j * cols + i;
          const t = 1 - d / REACH;
          want.set(n, t * t * (3 - 2 * t));
          live.add(n);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#F2F1EE";
      live.forEach((n) => {
        const goal = want.get(n) ?? 0;
        const cur = heat[n];
        const k = calm ? 1 : 1 - Math.pow(goal > cur ? 0.93 : 0.955, dt / 16.7);
        const next = cur + (goal - cur) * k;
        if (goal === 0 && next < 0.003) { heat[n] = 0; live.delete(n); return; }
        heat[n] = next;
        const x = ox + (n % cols) * gap, y = oy + Math.floor(n / cols) * gap;
        ctx.globalAlpha = next * 0.12;
        ctx.drawImage(halo, x - 10, y - 10, 20, 20);
        ctx.globalAlpha = Math.min(1, 0.2 * room[n] + next * 0.4);
        ctx.beginPath();
        ctx.arc(x, y, 1 + next * 1.9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (live.size) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => { if (!raf && alive) raf = requestAnimationFrame(frame); };
    const away = () => { px = py = -1e4; wake(); };
    const onMove = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest(".pn-auth-card, .pn-auth-home, .pn-auth-foot")) { away(); return; }
      px = e.clientX; py = e.clientY;
      wake();
    };
    const onUp = (e: PointerEvent) => { if (e.pointerType !== "mouse") away(); };
    const onResize = () => { fit(); wake(); };
    fit();
    wake();
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", away, { passive: true });
    document.documentElement.addEventListener("pointerleave", away);
    window.addEventListener("blur", away);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", away);
      document.documentElement.removeEventListener("pointerleave", away);
      window.removeEventListener("blur", away);
    };
  }, []);
  return <canvas ref={ref} className="pn-auth-dots" />;
};

const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const DOMAINS = ["gmail.com", "outlook.com", "icloud.com", "yahoo.com", "hotmail.com"];

const domainsFor = (value: string) => {
  const at = value.indexOf("@");
  if (at < 1 || value.indexOf("@", at + 1) !== -1 || /\s/.test(value)) return [];
  const typed = value.slice(at + 1).toLowerCase();
  return DOMAINS.filter((d) => d.startsWith(typed) && d !== typed).slice(0, 4);
};

const MICROSOFT = (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <rect x="1" y="1" width="8.5" height="8.5" fill="#F25022" /><rect x="10.5" y="1" width="8.5" height="8.5" fill="#7FBA00" />
    <rect x="1" y="10.5" width="8.5" height="8.5" fill="#00A4EF" /><rect x="10.5" y="10.5" width="8.5" height="8.5" fill="#FFB900" />
  </svg>
);

const MAIL_MARKS: Record<string, React.ReactNode> = {
  "gmail.com": (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z" />
    </svg>
  ),
  "outlook.com": MICROSOFT,
  "hotmail.com": MICROSOFT,
  "icloud.com": (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#5AA9F7" d="M13.762 4.29a6.51 6.51 0 0 0-5.669 3.332 3.571 3.571 0 0 0-1.558-.36 3.571 3.571 0 0 0-3.516 3A4.918 4.918 0 0 0 0 14.796a4.918 4.918 0 0 0 4.92 4.914 4.93 4.93 0 0 0 .617-.045h14.42c2.305-.272 4.041-2.258 4.043-4.589v-.009a4.594 4.594 0 0 0-3.727-4.508 6.51 6.51 0 0 0-6.511-6.27z" />
    </svg>
  ),
  "yahoo.com": (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <text x="12" y="18.5" textAnchor="middle" fill="#8C52FF" fontSize="19" fontWeight="800" fontFamily="Archivo, Arial, sans-serif">Y!</text>
    </svg>
  ),
};

const MailField: React.FC<{
  label: string; value: string; onChange: (v: string) => void; disabled: boolean;
  autoComplete: string; error?: React.ReactNode; hint?: React.ReactNode;
}> = ({ label, value, onChange, disabled, autoComplete, error, hint }) => {
  const input = useRef<HTMLInputElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const list = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [fits, setFits] = useState(true);
  const calm = useReducedMotion();
  const picks = open && !disabled ? domainsFor(value) : [];
  const local = value.slice(0, value.indexOf("@"));
  const typed = value.slice(value.indexOf("@") + 1);
  const sel = picks.length ? Math.min(active, picks.length - 1) : -1;
  const rest = sel >= 0 ? picks[sel].slice(typed.length) : "";

  useLayoutEffect(() => {
    const el = input.current, g = shadow.current;
    if (el && g) setFits(g.offsetWidth <= el.clientWidth - 30);
  }, [value, rest]);

  const pick = (d: string) => {
    onChange(`${local}@${d}`);
    setActive(0);
    haptic("tap");
    input.current?.focus();
  };

  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (sel < 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((sel + (e.key === "ArrowDown" ? 1 : -1) + picks.length) % picks.length);
    } else if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) {
      e.preventDefault();
      pick(picks[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="pn-field pn-float pn-mail-field" data-open={sel >= 0 || undefined}
         onFocus={() => setOpen(true)}
         onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <label className="pn-float-box">
        <input ref={input} className={`pn-input${error ? " pn-input--bad" : ""}`}
               type="email" value={value} autoComplete={autoComplete} placeholder=" " disabled={disabled}
               onChange={(e) => { onChange(e.target.value); setActive(0); setOpen(true); }} onKeyDown={keys}
               role="combobox" aria-autocomplete="both" aria-expanded={sel >= 0} aria-controls={list}
               aria-activedescendant={sel >= 0 ? `${list}-${sel}` : undefined} aria-invalid={!!error} />
        <span className="pn-float-label">{label}</span>
        {sel >= 0 && (
          <span className="pn-mail-ghost" data-hide={fits ? undefined : ""} aria-hidden="true">
            <span ref={shadow}><i>{value}</i>{rest}</span>
          </span>
        )}
      </label>
      <AnimatePresence>
        {sel >= 0 && (
          <motion.ul key="list" id={list} role="listbox" aria-label="Email suggestions" className="pn-mail-list"
                     initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                     exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: calm ? 0 : 0.1 } }}
                     transition={{ duration: calm ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}>
            {picks.map((d, i) => (
              <li key={d} id={`${list}-${i}`} role="option" aria-selected={i === sel} className="pn-mail-opt"
                  onMouseDown={(e) => e.preventDefault()} onMouseMove={() => { if (i !== sel) setActive(i); }}
                  onClick={() => pick(d)}>
                {i === sel && (
                  <motion.span layoutId={`${list}-hl`} className="pn-mail-hl"
                               transition={calm ? { duration: 0 } : { type: "spring", stiffness: 700, damping: 44 }} />
                )}
                <span className="pn-mail-mark">{MAIL_MARKS[d]}</span>
                <span className="pn-mail-dom"><i>@</i>{d}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      {error ? <span className="pn-err">{error}</span> : hint}
    </div>
  );
};

const Providers: React.FC<{ disabled: boolean; onPick: (p: "google" | "github") => void }> = ({ disabled, onPick }) => (
  <div className="pn-auth-providers">
    <button type="button" className="pn-auth-provider" disabled={disabled} onClick={() => onPick("google")}
            aria-label="Continue with Google" title="Continue with Google">
      <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
        <path fill="#4285F4" d="M17.6 9.2c0-.6-.05-1.2-.16-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/>
        <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/>
        <path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8l3-2.3z"/>
        <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/>
      </svg>
    </button>
    <button type="button" className="pn-auth-provider" disabled={disabled} onClick={() => onPick("github")}
            aria-label="Continue with GitHub" title="Continue with GitHub">
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
      </svg>
    </button>
  </div>
);

const RESET_LINK_FAILED = "That reset link did not work. Each link works once, and only in the browser you asked for it from. Enter your email to get a new one.";

const AuthPage: React.FC = () => {
  useProductGround();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const calm = useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [flown] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.vt === "up");
  const [entering, setEntering] = useState(() => !still() && !flown);
  const enter = useRef(!still());
  const { checkPassword, signUp, emailTaken, sendCode, verifyCode, signInWith, sendPasswordReset,
          recovering, setPassword: setAccountPassword, user, ready } = useAuth();
  const [codeFor, setCodeFor] = useState<CodePurpose | null>(null);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const slot = typeof window !== "undefined" && window.innerWidth < 420 ? 42 : 50;
  const [sent, setSent] = useState(false);
  const lastSent = useRef({ at: 0, to: "" });
  const sentTimer = useRef(0);

  const mode: Mode = params.get("mode") === "signup" ? "signup" : "signin";
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/app";
  const flow = FLOW[mode];
  const [pos, setPos] = useState<{ mode: Mode; at: number; dir: number }>({ mode, at: 0, dir: 1 });
  const at = pos.mode === mode ? Math.min(pos.at, flow.length - 1) : 0;
  const dir = pos.mode === mode ? pos.dir : 1;
  const step = flow[at];
  const moved = useRef(false);
  const box = useRef<HTMLDivElement | null>(null);
  const sizer = useRef<ResizeObserver | null>(null);
  const [tall, setTall] = useState<number | null>(null);
  const [snap, setSnap] = useState(false);

  const [fullName, setFullName] = useState("");
  const [birth, setBirth] = useState("");
  const [guardian, setGuardian] = useState("");
  const age = birth ? ageFrom(birth) : null;
  const minor = age !== null && age >= 0 && age < ADULT_AGE;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (ready && user && !recovering) navigate(redirectTo, { replace: true });
  }, [ready, user, recovering, navigate, redirectTo]);

  useEffect(() => {
    if (!ready || user || params.get("recover") !== "1") return;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const failed = params.has("code") || params.has("error") || params.has("error_description")
      || hash.has("error") || hash.has("error_description");
    if (failed) setFormError(RESET_LINK_FAILED);
  }, [ready, user, params]);

  const setMode = (next: Mode) => {
    setParams(next === "signup" ? { mode: "signup" } : {}, { replace: true });
    setPos({ mode: next, at: 0, dir: 1 });
    setErrors({});
    setFormError(null);
  };

  const toSignIn = () => {
    setParams({}, { replace: true });
    setPos({ mode: "signin", at: FLOW.signin.indexOf("password"), dir: 1 });
    setErrors({});
    setFormError(null);
    setPassword("");
    haptic("tap");
  };

  const errorsFor = useCallback((s: Step): FieldErrors => {
    const e: FieldErrors = {};
    if (s === "name" && fullName.trim().length < 2) e.fullName = "Enter your name.";
    if (s === "birth") {
      if (!birth || age === null || age < 0 || birth < "1900-01-01") e.birth = "Enter your date of birth.";
      else if (minor && !EMAIL_RE.test(guardian.trim())) e.guardian = "Enter your parent's or guardian's email address.";
    }
    if (s === "email") {
      if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email address.";
      else if (mode === "signup" && minor && guardian.trim().toLowerCase() === email.trim().toLowerCase()) {
        e.email = "Use your own email here, not your parent's or guardian's.";
      }
    }
    if (s === "password") {
      if (mode === "signup" && tooCommon(password)) e.password = COMMON;
      else if (mode === "signup" && !allOk(passwordChecks(password))) e.password = "Pick a password that ticks every rule below it.";
      if (mode === "signin" && !password) e.password = "Enter your password.";
    }
    return e;
  }, [mode, fullName, birth, age, minor, guardian, email, password]);

  useEffect(() => {
    setErrors((prev) => {
      const keys = Object.keys(prev) as Array<keyof FieldErrors>;
      if (!keys.length) return prev;
      const now = errorsFor(step);
      const next: FieldErrors = {};
      keys.forEach((k) => { if (now[k]) next[k] = now[k]; });
      return Object.keys(next).length === keys.length && keys.every((k) => next[k] === prev[k]) ? prev : next;
    });
  }, [errorsFor, step]);

  const pwChecks = passwordChecks(password);
  const newChecks = passwordChecks(newPassword);
  useCheckSounds(pwChecks, tooCommon(password), mode === "signup" && step === "password" && !recovering);
  useCheckSounds(newChecks, tooCommon(newPassword), recovering);

  useEffect(() => () => window.clearTimeout(sentTimer.current), []);

  const nudge = () => {
    haptic("error");
    const el = box.current;
    if (!el || calm || typeof el.animate !== "function") return;
    el.animate(
      [{ transform: "translateX(0)", easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
       { transform: "translateX(-16px) scaleX(1.012)", offset: 0.22, easing: "cubic-bezier(0.5, 0, 0.4, 1)" },
       { transform: "translateX(4px)", offset: 0.56, easing: "ease-in-out" },
       { transform: "translateX(-1.2px)", offset: 0.8, easing: "ease-in-out" },
       { transform: "translateX(0)" }],
      { duration: 560, easing: "linear" },
    );
  };

  const jump = (to: number) => {
    moved.current = true;
    haptic("tap");
    setPos({ mode, at: Math.max(0, Math.min(flow.length - 1, to)), dir: to >= at ? 1 : -1 });
    setErrors({});
    setFormError(null);
  };

  const focusIn = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    box.current = el;
    sizer.current?.disconnect();
    if (typeof ResizeObserver !== "undefined") {
      let known = false;
      sizer.current = new ResizeObserver(() => { setSnap(known); known = true; setTall(el.offsetHeight); });
      sizer.current.observe(el);
    }
    if (!moved.current) return;
    moved.current = false;
    window.setTimeout(() => {
      el.querySelector<HTMLElement>("input:not([type=checkbox]):not(:disabled)")?.focus({ preventScroll: true });
    }, 40);
  }, []);

  useEffect(() => () => sizer.current?.disconnect(), []);

  useLayoutEffect(() => {
    const el = card.current, root = page.current;
    if (!enter.current || !el || !root) return;
    const first = !played;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: () => { played = true; } });
      if (flown) return;
      const arrive = first ? 0.15 : 0.05;
      tl.fromTo(el, { y: first ? 30 : 16, scale: 0.965, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: first ? 0.7 : 0.42, ease: "power3.out", clearProps: "transform,opacity" }, arrive)
        .call(() => setEntering(false), undefined, arrive + 0.1);
    }, root);
    return () => ctx.revert();
  }, [flown]);

  const providerSignIn = async (provider: "google" | "github") => {
    setFormError(null);
    if (mode === "signup") {
      if (!agreed) { setFormError("Please agree to the Terms of Use and Privacy Policy first."); nudge(); return; }
      try { sessionStorage.setItem(PENDING_CONSENT_KEY, PRIVACY_POLICY_VERSION); } catch {  }
    }
    haptic("tap");
    try { await signInWith(provider); }
    catch (e) { setFormError(e instanceof Error ? e.message : "Could not start sign-in."); }
  };

  const onSetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!allOk(newChecks) || tooCommon(newPassword)) {
      setFormError(tooCommon(newPassword) ? COMMON : "Pick a password that ticks every rule below it.");
      nudge();
      return;
    }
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
      jump(0);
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

  const submit = async () => {
    if (busy) return;
    setFormError(null);
    if (mode === "signup" && !agreed) { jump(0); return; }
    for (let i = 0; i < flow.length; i++) {
      const found = errorsFor(flow[i]);
      if (!Object.keys(found).length) continue;
      if (i !== at) jump(i);
      setErrors(found);
      nudge();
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
          markSent();
          openCode("signup");
          return;
        }
      } else {
        const { unconfirmed } = await checkPassword(email, password);
        const purpose = unconfirmed ? "signup" : "signin";
        await sendCode(email, purpose);
        markSent();
        openCode(purpose);
        return;
      }
      haptic("success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Something went wrong.";
      if (mode === "signup" && /already exists/i.test(message)) {
        setPassword("");
        jump(flow.indexOf("email"));
        setErrors({ email: TAKEN });
        nudge();
      } else if (mode === "signin" && /password is wrong/i.test(message)) {
        setErrors({ password: message });
        nudge();
      } else {
        setFormError(message);
        haptic("error");
      }
    } finally {
      setBusy(false);
    }
  };

  const openCode = (purpose: CodePurpose) => {
    setCode("");
    setSent(false);
    setPassword("");
    setErrors({});
    setFormError(null);
    setCodeFor(purpose);
    haptic("success");
  };

  const markSent = () => { lastSent.current = { at: Date.now(), to: email.trim().toLowerCase() }; };
  const sentLately = () =>
    lastSent.current.to === email.trim().toLowerCase() && Date.now() - lastSent.current.at < 60000;

  const verify = async (value: string) => {
    if (busy || value.length !== CODE_LENGTH) return;
    setFormError(null);
    setBusy(true);
    try {
      await verifyCode(email, value);
      setVerified(true);
      haptic("success");
    } catch (e) {
      const message = e instanceof Error ? e.message : "That code did not work.";
      setCode("");
      if (codeFor === "signin" && /password again/i.test(message)) {
        setCodeFor(null);
        setPos({ mode: "signin", at: FLOW.signin.indexOf("password"), dir: -1 });
        setErrors({ password: message });
        haptic("error");
      } else {
        setFormError(message);
        nudge();
      }
    } finally { setBusy(false); }
  };

  const resend = async () => {
    if (sent || !codeFor) return;
    setFormError(null);
    setSent(true);
    haptic("tap");
    window.clearTimeout(sentTimer.current);
    sentTimer.current = window.setTimeout(() => setSent(false), 2600);
    if (sentLately()) return;
    try {
      await sendCode(email, codeFor);
      markSent();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not send the code.");
    }
  };

  const otherEmail = () => {
    setCodeFor(null);
    setCode("");
    setFormError(null);
    setPos({ mode, at: flow.indexOf("email"), dir: -1 });
  };

  const next = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setFormError(null);
    if (step === "start") {
      if (!agreed) { setFormError("Please agree to the Terms of Use and Privacy Policy first."); nudge(); return; }
      jump(at + 1);
      return;
    }
    const found = errorsFor(step);
    setErrors(found);
    if (Object.keys(found).length) { nudge(); return; }
    if (step === "password") { void submit(); return; }
    if (step === "email") { void checkEmail(); return; }
    jump(at + 1);
  };

  const checkEmail = async () => {
    setBusy(true);
    const known = await emailTaken(email).catch(() => null);
    setBusy(false);
    if (mode === "signup" && known) { setErrors({ email: TAKEN }); nudge(); return; }
    if (mode === "signin" && known === false) { setErrors({ email: NO_ACCOUNT }); nudge(); return; }
    jump(at + 1);
  };

  const total = mode === "signup" ? flow.length - 1 : flow.length;
  const mailPart = EMAIL_RE.test(email.trim()) ? 1 : 0.85 * part(email.trim().length, 22);
  const level = codeFor || resetSent ? 1
    : recovering ? (allOk(newChecks) && !tooCommon(newPassword) ? 1 : 0.85 * part(newPassword.length, 10))
    : mode === "signin" ? 0.5 * mailPart + 0.5 * part(password.length, 8)
    : 0.2 * (agreed ? 1 : 0) + 0.2 * part(fullName.trim().length, 3)
      + 0.2 * (errorsFor("birth").birth || errorsFor("birth").guardian ? 0 : 1) + 0.2 * mailPart
      + 0.2 * (allOk(pwChecks) && !tooCommon(password) ? 1 : 0.85 * part(password.length, 10));
  const shown = mode === "signup" ? at : at + 1;
  const slide = calm ? 0 : 34;
  const cont = (
    <Button type="submit" variant="primary" block busy={busy}>
      Continue
    </Button>
  );

  const or = <div className="pn-auth-or"><span>or</span></div>;

  const body = (s: Step) => {
    switch (s) {
      case "start":
        return (
          <>
            <h1 className="pn-auth-title">Create your account</h1>
            <label className="pn-auth-consent">
              <input type="checkbox" checked={agreed} disabled={busy}
                     onChange={(e) => { setAgreed(e.target.checked); setFormError(null); if (e.target.checked) haptic("tap"); }} />
              <span className="pn-auth-box" aria-hidden="true">
                <svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6 9.6 3.6" pathLength={1} /></svg>
              </span>
              <span>
                I agree to the{" "}
                <Link to={TERMS_PATH} target="_blank" rel="noopener">Terms of Use</Link> and the{" "}
                <Link to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link>
              </span>
            </label>
            <Button type="submit" variant="primary" block busy={busy} disabled={!agreed}>
              Continue with email
            </Button>
            {or}
            <Providers disabled={busy || !agreed} onPick={(p) => void providerSignIn(p)} />
          </>
        );
      case "name":
        return (
          <>
            <h1 className="pn-auth-title">What should we call you?</h1>
            <label className="pn-field pn-float">
              <span className="pn-float-box">
                <input className={`pn-input${errors.fullName ? " pn-input--bad" : ""}`}
                       value={fullName} onChange={(e) => setFullName(e.target.value)}
                       autoComplete="name" placeholder=" " disabled={busy}
                       aria-invalid={!!errors.fullName} />
                <span className="pn-float-label">Name</span>
              </span>
              {errors.fullName && <span className="pn-err">{errors.fullName}</span>}
            </label>
            {cont}
          </>
        );
      case "birth":
        return (
          <>
            <h1 className="pn-auth-title">When were you born?</h1>
            <BirthDateField label="Date of birth" value={birth} disabled={busy}
                            error={errors.birth} onChange={setBirth} />
            <AnimatePresence initial={false}>
              {minor && (
                <motion.div key="guardian" className="pn-auth-reveal"
                            initial={{ height: 0, opacity: 0, overflow: "hidden" }}
                            animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
                            exit={{ height: 0, opacity: 0, overflow: "hidden" }} transition={{ duration: calm ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}>
                  <MailField label="Parent or guardian’s email" value={guardian} onChange={setGuardian}
                             autoComplete="off" disabled={busy} error={errors.guardian}
                             hint={<span className="pn-auth-hint">You are under 18, so they need to agree too.</span>} />
                </motion.div>
              )}
            </AnimatePresence>
            {cont}
          </>
        );
      case "email":
        return (
          <>
            <h1 className="pn-auth-title">{mode === "signin" ? "Sign in to Pinnacle" : "What is your email?"}</h1>
            <MailField label="Email" value={email} onChange={setEmail} autoComplete="email" disabled={busy}
                       error={errors.email === TAKEN
                         ? <>{TAKEN} <button type="button" className="pn-auth-link" onClick={toSignIn}>Sign in</button></>
                         : errors.email === NO_ACCOUNT
                         ? <>{NO_ACCOUNT} <button type="button" className="pn-auth-link" onClick={() => setMode("signup")}>Create one</button></>
                         : errors.email} />
            {cont}
            {mode === "signin" && <>{or}<Providers disabled={busy} onPick={(p) => void providerSignIn(p)} /></>}
          </>
        );
      case "password":
        return (
          <>
            <h1 className="pn-auth-title">{mode === "signin" ? "Enter your password" : "Pick a password"}</h1>
            {mode === "signin" && (
              <button type="button" className="pn-auth-who" disabled={busy} onClick={() => jump(0)}
                      aria-label={`Signing in as ${email.trim()}. Change email`}>
                <span className="pn-auth-who-dot" aria-hidden="true">{email.trim().charAt(0).toUpperCase()}</span>
                <span className="pn-auth-who-mail">{email.trim()}</span>
                <span className="pn-auth-who-edit">Change</span>
              </button>
            )}
            <div className="pn-field pn-float">
              <span className="pn-float-box">
                <PasswordField
                  id="pn-pw" value={password} onChange={setPassword}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder=" "
                  disabled={busy} invalid={!!errors.password}
                  describedBy={mode === "signup" ? "pn-pw-checks" : undefined}
                  meter={mode === "signup" ? meterFor(password, pwChecks, !!errors.password) : undefined}
                  suggest={mode === "signup"} peek radius={12}
                />
                <label className="pn-float-label" htmlFor="pn-pw">Password</label>
              </span>
              {mode === "signup" && <Checks id="pn-pw-checks" items={pwChecks} flag={!!errors.password && !tooCommon(password)} />}
              {mode === "signup" && tooCommon(password)
                ? <span className="pn-err" role="alert">{COMMON}</span>
                : mode === "signin" && errors.password && <span className="pn-err" role="alert">{errors.password}</span>}
              {mode === "signin" && (
                <button type="button" className="pn-auth-link pn-auth-forgot"
                        disabled={busy} onClick={() => void onForgot()}>
                  Forgot password?
                </button>
              )}
            </div>
            <button type="submit" className="pn-sr" tabIndex={-1} aria-hidden="true">
              {mode === "signup" ? "Create account" : "Sign in"}
            </button>
            <HoldButton
              wide size="lg" busy={busy} busyLabel="Checking…"
              disabled={mode === "signup" && !agreed}
              ready={Object.keys(errorsFor("password")).length === 0}
              doneLabel={mode === "signup" ? "Creating your account" : "Signing in"}
              onStart={() => sfx.ratchet(0)}
              onHold={() => { sfx.summit(); void submit(); }}
            >
              {mode === "signup" ? "Hold to create account" : "Hold to sign in"}
            </HoldButton>
          </>
        );
    }
  };

  const flowing = !recovering && !resetSent && !codeFor;

  return (
    <div className="pn pn-auth-page" ref={page} data-enter={entering || undefined} data-flown={flown || undefined}>
      <div className="pn-auth-sky" aria-hidden="true"><DotField /></div>

      <Link to="/" className="pn-auth-home"><Icons.ArrowLeft /><span>Back</span></Link>

      <main className="pn-auth">
        <div className="pn-auth-card" ref={card}>
          <Link to="/" className="pn-auth-logo" aria-label="Pinnacle home" data-small={codeFor || resetSent ? "" : undefined}><WaterMark level={level} /></Link>
          {recovering ? (
            <form onSubmit={onSetPassword} noValidate>
              <div className="pn-stack" style={{ ["--gap" as string]: "0.9rem" }} ref={box}>
                <h1 className="pn-auth-title">Choose a new password</h1>
                <p className="pn-lede">
                  You are signed in on this link. Set a password and it takes
                  effect straight away.
                </p>

                {formError && <Notice tone="error">{formError}</Notice>}

                <div className="pn-field">
                  <label className="pn-label" htmlFor="pn-new-pw">New password</label>
                  <PasswordField id="pn-new-pw" value={newPassword} onChange={setNewPassword}
                                 autoComplete="new-password" disabled={busy} autoFocus
                                 describedBy="pn-new-checks" meter={meterFor(newPassword, newChecks, false)}
                                 suggest peek radius={14} />
                  <Checks id="pn-new-checks" items={newChecks} />
                  {tooCommon(newPassword) && <span className="pn-err" role="alert">{COMMON}</span>}
                </div>

                <Button type="submit" variant="primary" block busy={busy}
                        disabled={!allOk(newChecks) || tooCommon(newPassword)}>
                  Set password and continue{!busy && <Icons.ArrowRight />}
                </Button>
              </div>
            </form>
          ) : resetSent ? (
            <div className="pn-inbox">
              <span className="pn-inbox-pinn" aria-hidden="true"><Cairn size={88} mood="cheer" /></span>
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
          ) : codeFor ? (
            <form className="pn-inbox" noValidate onSubmit={(e) => { e.preventDefault(); void verify(code); }}>
              <span className="pn-inbox-pinn" aria-hidden="true"><Cairn size={88} mood="cheer" /></span>
              <h1 className="pn-auth-title">Check your email</h1>
              <p className="pn-lede">
                Enter the code we sent to <strong className="pn-inbox-addr">{email.trim()}</strong>
              </p>
              <div className="pn-code-wrap" ref={(el) => { if (el) box.current = el; }}>
                <CodeSlots value={code} disabled={busy && !verified} autoFocus slotSize={slot}
                           status={verified ? "success" : formError ? "error" : "idle"} ariaLabel="Code from your email"
                           onChange={(v) => { setCode(v); if (v && formError) setFormError(null); if (v.length > code.length) haptic("tap"); }}
                           onComplete={(v) => void verify(v)} />
                {formError && <span className="pn-err" role="alert">{formError}</span>}
              </div>
              <button type="submit" className="pn-sr" tabIndex={-1} aria-hidden="true">Continue</button>
              <p className="pn-inbox-note">It can take a minute to arrive, and it is worth a look in spam.</p>
              <div className="pn-row">
                <button type="button" className="pn-auth-link pn-resend" onClick={() => void resend()}
                        aria-live="polite" data-sent={sent || undefined}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={sent ? "sent" : "again"} className="pn-resend-label"
                                 initial={calm ? false : { y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                                 exit={calm ? { opacity: 0 } : { y: -6, opacity: 0 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                      {sent ? <><Icons.Check />Sent</> : "Send again"}
                    </motion.span>
                  </AnimatePresence>
                </button>
                <span className="pn-grow" />
                <button type="button" className="pn-auth-link" onClick={otherEmail}>
                  Use a different email
                </button>
              </div>
            </form>
          ) : (
            <>
              {at > 0 && (
                <button type="button" className="pn-auth-back" disabled={busy} onClick={() => jump(at - 1)} aria-label="Back">
                  <Icons.ArrowLeft />
                </button>
              )}
              {mode === "signup" && (
                <div className="pn-auth-steps" data-hidden={shown < 1 || undefined} aria-hidden="true">
                  <i style={{ transform: `scaleX(${Math.max(0, shown) / total})` }} />
                </div>
              )}
              <span className="pn-sr" aria-live="polite">Step {Math.max(1, shown)} of {total}</span>
              <form onSubmit={next} noValidate className="pn-auth-body" style={tall ? { height: tall, transition: snap ? "none" : undefined } : undefined}>
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <motion.div
                    key={`${mode}-${step}`}
                    ref={focusIn}
                    className="pn-stack pn-auth-step"
                    style={{ ["--gap" as string]: "0.95rem" }}
                    custom={dir}
                    variants={{
                      in: (d: number) => ({ x: d * slide, opacity: 0 }),
                      on: { x: 0, opacity: 1, transition: { type: "spring", stiffness: 380, damping: 32, mass: 0.8 } },
                      out: (d: number) => ({ x: -d * slide * 0.6, opacity: 0, transition: { duration: calm ? 0 : 0.14, ease: "easeIn" } }),
                    }}
                    initial="in" animate="on" exit="out"
                  >
                    {formError && <Notice tone="error">{formError}</Notice>}
                    {body(step)}
                  </motion.div>
                </AnimatePresence>
              </form>
            </>
          )}

          {flowing && (
            <p className="pn-auth-switch">
              {mode === "signup" ? "Already have an account? " : "No account yet? "}
              <button type="button" className="pn-auth-link" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>
                {mode === "signup" ? "Sign in" : "Create one"}
              </button>
            </p>
          )}
        </div>

      </main>

      <footer className="pn-auth-foot">
        <div className="pn-auth-foot-row">
          <Link to="/" className="pn-auth-foot-brand"><Mark size={14} /><span>Pinnacle</span></Link>
          <nav className="pn-auth-foot-links" aria-label="Footer">
            <Link to="/">Home</Link>
            <Link to={TERMS_PATH}>Terms</Link>
            <Link to={PRIVACY_PATH}>Privacy</Link>
            <a href="mailto:support@climbpinnacle.org">Contact</a>
          </nav>
        </div>
        <p className="pn-auth-legal">
          {mode === "signin" ? "By signing in, you agree to the " : "Accounts follow the "}
          <Link to={TERMS_PATH}>Terms of Use</Link> and <Link to={PRIVACY_PATH}>Privacy Policy</Link>.
        </p>
        <p className="pn-auth-copy">© 2026 Pinnacle</p>
      </footer>
    </div>
  );
};

export default AuthPage;
