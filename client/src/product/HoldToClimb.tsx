import React, { useCallback, useEffect, useRef, useState } from "react";
import { SUMMIT_ALTITUDE } from "../services/summitService";

const CLIMB_MS = 1050;

const RATCHET = [0.22, 0.42, 0.60, 0.75, 0.88, 1.0];

const buzz = (pattern: number | number[]) => {
  try { navigator.vibrate?.(pattern); } catch {  }
};
const FALL_MS = 420;

export const HoldToClimb: React.FC<{
  onConfirm: () => void;
  busy?: boolean;
  disabled?: boolean;
  label: string;
}> = ({ onConfirm, busy, disabled, label }) => {
  const [p, setP] = useState(0);
  const [held, setHeld] = useState(false);
  const [detent, setDetent] = useState(0);

  const anchorAt = useRef(0);
  const anchorP = useRef(0);
  const value = useRef(0);
  const holding = useRef(false);
  const raf = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticks = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const fired = useRef(false);
  const done = useRef(onConfirm);
  done.current = onConfirm;

  const settle = useCallback((v: number) => { value.current = v; setP(v); }, []);

  const valueAt = (now: number) => {
    const dt = now - anchorAt.current;
    return holding.current
      ? Math.min(1, anchorP.current + dt / CLIMB_MS)
      : Math.max(0, anchorP.current - dt / FALL_MS);
  };

  const stop = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
  }, []);

  const clearTicks = useCallback(() => {
    ticks.current.forEach(clearTimeout);
    ticks.current = [];
  }, []);

  const summit = useCallback(() => {
    if (fired.current) return;
    fired.current = true;
    holding.current = false;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    clearTicks();
    buzz([16, 26, 22]);
    setDetent((n) => n + 1);
    setHeld(false);
    settle(1);
    done.current();
  }, [settle, clearTicks]);

  const tick = useCallback(() => {
    const v = valueAt(performance.now());
    settle(v);
    if (v >= 1) { summit(); stop(); return; }
    if (!holding.current && v <= 0) { stop(); return; }
    raf.current = requestAnimationFrame(tick);
  }, [settle, stop, summit]);

  const run = useCallback(() => {
    if (raf.current == null) raf.current = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => stop, [stop]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    ticks.current.forEach(clearTimeout);
  }, []);

  const grab = () => {
    if (busy || disabled || holding.current) return;

    if (fired.current) { fired.current = false; settle(0); }

    anchorP.current = value.current;
    anchorAt.current = performance.now();
    holding.current = true;
    setHeld(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(summit, Math.max(0, (1 - value.current) * CLIMB_MS));

    buzz(9);
    clearTicks();
    for (const at of RATCHET) {
      if (at <= value.current || at >= 1) continue;
      ticks.current.push(setTimeout(() => { buzz(7); setDetent((n) => n + 1); },
                                     (at - value.current) * CLIMB_MS));
    }

    run();
  };

  const release = () => {
    if (!holding.current) return;
    const now = performance.now();
    anchorP.current = valueAt(now);
    anchorAt.current = now;
    holding.current = false;
    setHeld(false);
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    clearTicks();
    run();
  };

  const altitude = Math.round(p * SUMMIT_ALTITUDE);
  const atTop = p >= 1;

  return (
    <button
      type="button"
      className="pn-climb"
      data-held={held || undefined}
      data-top={atTop || undefined}
      disabled={busy || disabled}
      style={{ ["--p" as string]: p.toFixed(4) }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grab(); }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); grab(); }
      }}
      onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") release(); }}
      onBlur={release}
      aria-label={`${label}. Press and hold.`}
    >
      <span className="pn-climb-fill" aria-hidden="true" />

      {detent > 0 && <span key={detent} className="pn-climb-detent" aria-hidden="true" />}

      <span className="pn-climb-face">
        <span className="pn-climb-label">
          {busy ? "Checking…" : atTop ? label : held ? "Keep going" : `Hold to ${label.toLowerCase()}`}
        </span>
        <span className="pn-climb-alt pn-mono" aria-hidden="true">
          {altitude.toLocaleString()} m
        </span>
      </span>
    </button>
  );
};

export default HoldToClimb;
