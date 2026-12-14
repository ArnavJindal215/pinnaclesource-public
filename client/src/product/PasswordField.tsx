import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icons } from "./ui";
import { Cairn } from "./Pinn";

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const suggestPassword = (): string => {
  const pick = (n: number) => {
    const bytes = new Uint32Array(n);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  };
  for (;;) {
    const pw = [pick(4), pick(4), pick(4)].join("-");
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw)) return pw;
  }
};

const DUCK = {
  y: [null, -3, 21, 27, 25], scaleX: [null, 1.06, 0.93, 1.08, 1], scaleY: [null, 0.92, 1.1, 0.9, 1],
  transition: { duration: 0.42, times: [0, 0.18, 0.55, 0.78, 1], ease: "easeInOut" as const },
};
const PEEK = {
  y: [null, 6, 6, -4, 2, 1], scaleX: [null, 1, 1, 0.94, 1.04, 1], scaleY: [null, 1, 1, 1.08, 0.96, 1],
  transition: { duration: 0.6, times: [0, 0.26, 0.46, 0.72, 0.87, 1], ease: "easeInOut" as const },
};

export interface Meter { progress: number; tone: "todo" | "ok" | "bad" }

export const PasswordField: React.FC<{
  id: string;
  value: string;
  onChange: (next: string) => void;
  autoComplete: "new-password" | "current-password";
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  describedBy?: string;
  meter?: Meter;
  suggest?: boolean;
  peek?: boolean;
  radius?: number;
}> = ({ id, value, onChange, autoComplete, disabled, invalid, autoFocus, placeholder, describedBy, meter, suggest, peek, radius = 3 }) => {
  const [shown, setShown] = useState(false);
  const [flips, setFlips] = useState(0);
  const [copied, setCopied] = useState(false);
  const [len, setLen] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<number>(0);
  const metered = !!meter;
  const calm = useReducedMotion();

  useEffect(() => {
    const el = wrap.current;
    if (!metered || !el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setLen(width && height ? 2 * (width + height) - 8 * radius + 2 * Math.PI * radius : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [metered, radius]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  useEffect(() => { if (!value) setCopied(false); }, [value]);

  const show = (next: boolean) => {
    if (next === shown) return;
    setShown(next);
    setFlips((n) => n + 1);
  };

  const fill = () => {
    onChange(suggestPassword());
    show(true);
    input.current?.focus();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {  }
  };

  const offer = suggest && !value;
  const tools = offer ? "offer" : shown && value ? "two" : "one";
  const progress = meter ? Math.max(0, Math.min(1, meter.progress)) : 0;

  return (
    <div ref={wrap} className="pn-pw" data-shown={shown || undefined} data-filled={value ? true : undefined}
         data-tone={meter?.tone} data-tools={tools}
         data-flip={flips ? (flips % 2 ? "a" : "b") : undefined}>
      {peek && (
        <span className="pn-pw-pinn" aria-hidden="true">
          <motion.span className="pn-pw-pinn-body" initial={false} style={{ originY: 1 }}
                       animate={calm ? { y: shown ? 25 : 1, transition: { duration: 0 } } : shown ? DUCK : PEEK}>
            <Cairn size={58} shut={shown} />
          </motion.span>
        </span>
      )}
      <input
        ref={input}
        id={id}
        className={`pn-input pn-pw-input${invalid && !meter ? " pn-input--bad" : ""}`}
        type={shown ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
      />
      {meter && len > 0 && (
        <svg className="pn-pw-ring" aria-hidden="true">
          <rect x="0" y="0" width="100%" height="100%" rx={radius}
                style={{ strokeDasharray: `${len.toFixed(1)} ${len.toFixed(1)}`, strokeDashoffset: Number(((1 - progress) * len).toFixed(1)) }} />
        </svg>
      )}
      <span className="pn-pw-tools">
        {offer ? (
          <button type="button" className="pn-pw-btn pn-pw-btn--text" onClick={fill} disabled={disabled}>
            <Icons.Key width={14} height={14} />Suggest one
          </button>
        ) : (
          <>
            {shown && value && (
              <button type="button" className="pn-pw-btn pn-pw-copy" onClick={() => void copy()} disabled={disabled}
                      aria-label={copied ? "Copied" : "Copy password"} data-done={copied || undefined}>
                <span className="pn-pw-swap"><Icons.Copy width={15} height={15} /></span>
                <span className="pn-pw-swap"><Icons.Check width={15} height={15} /></span>
              </button>
            )}
            <button type="button" className="pn-pw-btn" onClick={() => show(!shown)} disabled={disabled}
                    aria-pressed={shown} aria-label={shown ? "Hide password" : "Show password"}>
              {shown ? <Icons.EyeOff width={16} height={16} /> : <Icons.Eye width={16} height={16} />}
            </button>
          </>
        )}
      </span>
    </div>
  );
};

export default PasswordField;
