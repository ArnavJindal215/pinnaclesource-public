import React, { useEffect, useId, useMemo, useRef, useState } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const FIRST_YEAR = 1900;

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function compose(day: string, month: number | null, year: string): { iso: string; problem: string | null } {
  if (!day || month === null || year.length < 4) return { iso: "", problem: null };
  const d = Number(day), y = Number(year);
  const thisYear = new Date().getFullYear();
  if (y < FIRST_YEAR || y > thisYear) return { iso: "", problem: `Enter a year between ${FIRST_YEAR} and ${thisYear}.` };
  const most = daysIn(y, month);
  if (d < 1 || d > most) {
    return { iso: "", problem: d > most && d <= 31
      ? `${MONTHS[month - 1]} ${y} has ${most} days.`
      : "Enter a day between 1 and 31." };
  }
  const iso = `${y}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (iso > todayIso) return { iso: "", problem: "That date has not happened yet." };
  return { iso, problem: null };
}

const ageOn = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
};

const parse = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? { day: m[3], month: Number(m[2]), year: m[1] } : null;
};

export const BirthDateField: React.FC<{
  label: string;
  value: string;
  onChange: (iso: string) => void;
  disabled?: boolean;
  error?: string | null;
  style?: React.CSSProperties;
}> = ({ label, value, onChange, disabled = false, error, style }) => {
  const labelId = useId();
  const menuId = useId();
  const start = parse(value);
  const [day, setDay] = useState(start?.day ?? "");
  const [month, setMonth] = useState<number | null>(start?.month ?? null);
  const [year, setYear] = useState(start?.year ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLButtonElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const typed = useRef<{ digits: string; at: number }>({ digits: "", at: 0 });

  const { iso, problem } = useMemo(() => compose(day, month, year), [day, month, year]);

  const emitted = useRef(value);
  const update = (d: string, m: number | null, y: string) => {
    setDay(d); setMonth(m); setYear(y);
    const next = compose(d, m, y).iso;
    if (next !== emitted.current) { emitted.current = next; onChange(next); }
  };

  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    const p = parse(value);
    if (p) { setDay(p.day); setMonth(p.month); setYear(p.year); }
    else { setDay(""); setMonth(null); setYear(""); }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const pick = (m: number) => {
    update(day, m, year);
    setOpen(false);
    requestAnimationFrame(() => yearRef.current?.focus());
  };

  const openMenu = () => {
    setActive(month ? month - 1 : 0);
    setOpen(true);
  };

  const typeMonth = (key: string) => {
    if (/^\d$/.test(key)) {
      const now = Date.now();
      const run = now - typed.current.at < 900 ? typed.current.digits + key : key;
      typed.current = { digits: run, at: now };
      const n = Number(run);
      if (run.length === 2 && n >= 10 && n <= 12) { pick(n); return true; }
      if (n >= 2 && n <= 9) { pick(n); return true; }
      if (n === 1) { update(day, 1, year); return true; }
      return true;
    }
    if (/^[a-z]$/i.test(key)) {
      const k = key.toLowerCase();
      const from = month ?? 0;
      for (let i = 0; i < 12; i++) {
        const m = ((from + i) % 12) + 1;
        if (MONTHS[m - 1].toLowerCase().startsWith(k)) { update(day, m, year); return true; }
      }
      return true;
    }
    return false;
  };

  const onMonthKey = (e: React.KeyboardEvent) => {
    if (open) {
      const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
      if (e.key in step) { e.preventDefault(); setActive((a) => Math.min(11, Math.max(0, a + step[e.key]))); return; }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active + 1); return; }
      if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
      if (e.key === "Tab") { setOpen(false); return; }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openMenu(); return; }
    if (e.key === "Backspace") { e.preventDefault(); if (month !== null) update(day, null, year); else dayRef.current?.focus(); return; }
    if (!e.metaKey && !e.ctrlKey && !e.altKey && typeMonth(e.key)) e.preventDefault();
  };

  const onlyDigits = (v: string) => v.replace(/\D/g, "");
  const added = (now: string, before: string) => {
    if (now.startsWith(before)) return now.slice(before.length);
    if (now.endsWith(before)) return now.slice(0, now.length - before.length);
    return now.slice(-1);
  };
  const typeOver = (e: React.ChangeEvent<HTMLInputElement>, before: string, n: number, max?: number) => {
    const now = onlyDigits(e.target.value);
    if (now.length <= before.length) return now.slice(0, n);
    const ev = e.nativeEvent as InputEvent;
    const typed = (typeof ev.data === "string" ? onlyDigits(ev.data) : "") || added(now, before);
    const joined = now.slice(0, n);
    const restart = before.length >= n || now.length > n || (max !== undefined && Number(joined) > max);
    return restart ? typed.slice(0, n) : joined;
  };
  const justIn = useRef<HTMLInputElement | null>(null);
  const arrive = (e: React.FocusEvent<HTMLInputElement>) => {
    const el = e.target;
    justIn.current = el;
    el.select();
  };
  const keepSelection = (e: React.MouseEvent<HTMLInputElement>) => {
    if (justIn.current === e.currentTarget) { e.preventDefault(); justIn.current = null; }
  };

  let read: React.ReactNode = <span className="pn-dob-hint">Day, month and year, for example 14 March 2008.</span>;
  let bad = false;
  if (error) { read = error; bad = true; }
  else if (problem) { read = problem; bad = true; }
  else if (iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const age = ageOn(iso);
    read = <><b>{d} {MONTHS[m - 1]} {y}</b> · {age} year{age === 1 ? "" : "s"} old</>;
  }

  return (
    <div className="pn-field pn-dob-field" style={style}>
      <span className="pn-label" id={labelId}>{label}</span>
      <div className="pn-dob" role="group" aria-labelledby={labelId} ref={boxRef}
           data-bad={bad || undefined} data-disabled={disabled || undefined}>
        <input ref={dayRef} className="pn-input pn-dob-day" inputMode="numeric" autoComplete="bday-day"
               placeholder="DD" aria-label="Day" value={day} disabled={disabled}
               onFocus={arrive} onMouseUp={keepSelection}
               onChange={(e) => {
                 const v = typeOver(e, day, 2, 31);
                 update(v, month, year);
                 if (v.length === 2 || (v.length === 1 && Number(v) > 3)) monthRef.current?.focus();
               }}
               onBlur={(e) => {
                 const v = e.target.value;
                 if (v.length === 1 && v !== "0") update(`0${v}`, month, year);
               }} />

        <button ref={monthRef} type="button" role="combobox" className="pn-input pn-dob-month" disabled={disabled}
                aria-label={`Month${month ? `: ${MONTHS[month - 1]}` : ""}`}
                aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? menuId : undefined}
                aria-activedescendant={open ? `${menuId}-${active}` : undefined}
                data-empty={month === null || undefined}
                onClick={() => (open ? setOpen(false) : openMenu())} onKeyDown={onMonthKey}>
          <span>{month ? MONTHS[month - 1] : "Month"}</span>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <input ref={yearRef} className="pn-input pn-dob-year" inputMode="numeric" autoComplete="bday-year"
               placeholder="YYYY" aria-label="Year" value={year} disabled={disabled}
               onFocus={arrive} onMouseUp={keepSelection}
               onChange={(e) => update(day, month, typeOver(e, year, 4))}
               onKeyDown={(e) => { if (e.key === "Backspace" && !year) { e.preventDefault(); monthRef.current?.focus(); } }} />

        {open && (
          <div className="pn-dob-menu" id={menuId} role="listbox" aria-label="Month">
            {MONTHS.map((name, i) => (
              <button key={name} id={`${menuId}-${i}`} type="button" role="option" tabIndex={-1} className="pn-dob-opt"
                      aria-selected={month === i + 1} data-active={active === i || undefined}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(i + 1)}>
                {name.slice(0, 3)}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className={`pn-dob-read${bad ? " pn-err" : ""}`} aria-live="polite">{read}</p>
    </div>
  );
};
