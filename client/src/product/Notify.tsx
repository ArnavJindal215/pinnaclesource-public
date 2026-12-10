import React, {
  createContext, useCallback, useContext, useMemo, useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Icons } from "./ui";

export type ToastTone = "info" | "good" | "warn" | "bad";

interface Toast {
  id: number;
  tone: ToastTone;
  text: string;
  detail?: string;
  accent?: string;
}

export interface Moment {
  kicker: string;
  title: string;
  body?: string;
  accent?: string;
  stats?: Array<{ label: string; value: string }>;
  action?: { label: string; onClick: () => void };
  secondary?: { label: string; onClick: () => void };
}

interface NotifyValue {
  toast: (t: Omit<Toast, "id">) => void;
  moment: (m: Moment) => void;
  dismiss: () => void;
}

const NotifyContext = createContext<NotifyValue>({
  toast: () => {}, moment: () => {}, dismiss: () => {},
});

export const useNotify = () => useContext(NotifyContext);

let seq = 0;

export const NotifyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [held, setHeld] = useState<Moment | null>(null);
  const reduced = useReducedMotion();

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = ++seq;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4200);
  }, []);

  const moment = useCallback((m: Moment) => setHeld(m), []);
  const dismiss = useCallback(() => setHeld(null), []);

  const value = useMemo<NotifyValue>(() => ({ toast, moment, dismiss }), [toast, moment, dismiss]);

  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 380, damping: 30 };

  return (
    <NotifyContext.Provider value={value}>
      {children}

      <div className="pn-toasts" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id} className="pn-toast" data-tone={t.tone}
              style={t.accent ? ({ ["--nc" as string]: t.accent }) : undefined}
              initial={{ opacity: 0, x: 28, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.97, transition: { duration: 0.18 } }}
              transition={spring}
              layout
            >
              <span className="pn-toast-mark">
                {t.tone === "good" ? <Icons.Check width={13} height={13} />
                  : t.tone === "bad" ? <Icons.X width={13} height={13} />
                  : <Icons.Alert width={13} height={13} />}
              </span>
              <span className="pn-grow">
                <span className="pn-toast-text">{t.text}</span>
                {t.detail && <span className="pn-toast-detail">{t.detail}</span>}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {held && (
          <motion.div
            className="pn-moment-veil" role="dialog" aria-modal="true"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={dismiss}
          >
            <motion.div
              className="pn-moment"
              style={held.accent ? ({ ["--nc" as string]: held.accent }) : undefined}
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.2 } }}
              transition={reduced ? { duration: 0 }
                : { type: "spring", stiffness: 300, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
            >
              {!reduced && (
                <svg className="pn-moment-rings" viewBox="0 0 200 200" aria-hidden="true">
                  {[34, 54, 74, 94].map((r, i) => (
                    <motion.circle
                      key={r} cx="100" cy="100" r={r} fill="none"
                      stroke="var(--nc, var(--accent))" strokeWidth="1"
                      initial={{ opacity: 0, scale: 0.75 }}
                      animate={{ opacity: 0.16 - i * 0.03, scale: 1 }}
                      transition={{ duration: 0.7, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: "100px 100px", transformBox: "view-box" }}
                    />
                  ))}
                </svg>
              )}

              <div className="pn-moment-in">
                <p className="pn-mono pn-moment-kicker">{held.kicker}</p>
                <h2 className="pn-moment-title">{held.title}</h2>
                {held.body && <p className="pn-moment-body">{held.body}</p>}

                {!!held.stats?.length && (
                  <div className="pn-moment-stats">
                    {held.stats.map((s, i) => (
                      <motion.div key={s.label}
                        initial={reduced ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.18 + i * 0.07, duration: 0.4 }}>
                        <p className="pn-moment-stat-v">{s.value}</p>
                        <p className="pn-mono">{s.label}</p>
                      </motion.div>
                    ))}
                  </div>
                )}

                <div className="pn-row pn-wrap" style={{ marginTop: "1.6rem" }}>
                  {held.action && (
                    <button className="pn-btn pn-btn--primary"
                            onClick={() => { held.action!.onClick(); dismiss(); }}>
                      {held.action.label}<Icons.ArrowRight />
                    </button>
                  )}
                  <button className="pn-btn pn-btn--ghost"
                          onClick={() => { held.secondary?.onClick(); dismiss(); }}>
                    {held.secondary?.label ?? "Close"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </NotifyContext.Provider>
  );
};
