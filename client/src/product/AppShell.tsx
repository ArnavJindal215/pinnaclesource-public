import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { page } from "./motion";
import { CheckIn, checkIn, getRecord, getRoute, updateProfile } from "./api";
import { StreakPopup } from "./Streak";
import { LevelUpLayer } from "./LevelUp";
import { Rail } from "./Nav";
import { Palette } from "./Palette";
import { Cursor } from "./Cursor";
import { RecordData, RouteModules } from "./types";
import { Tutorial } from "./Tutorial";
import { useAuth } from "./AuthProvider";
import { useProductGround } from "./useProductGround";

interface ProgressValue {
  record: RecordData | null;
  route: RouteModules | null;
  loading: boolean;
  refresh: () => Promise<void>;
}
const ProgressContext = createContext<ProgressValue>({
  record: null, route: null, loading: true, refresh: async () => {},
});
export const useProgress = () => useContext(ProgressContext);

const AppShell: React.FC = () => {
  const { pathname } = useLocation();
  const { user, profile, setProfile } = useAuth();
  useProductGround();
  const [record, setRecord] = useState<RecordData | null>(null);
  const [route, setRoute] = useState<RouteModules | null>(null);
  const [loading, setLoading] = useState(true);
  const [tutorial, setTutorial] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [rec, rt] = await Promise.all([getRecord(), getRoute()]);
      setRecord(rec);
      setRoute(rt);
    } catch {  }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const [streak, setStreak] = useState<CheckIn | null>(null);
  const checked = useRef(false);
  useEffect(() => {
    if (!user?.id || checked.current) return;
    checked.current = true;
    checkIn()
      .then((c) => { if (c.event !== "same_day") { setStreak(c); void refresh(); } })
      .catch(() => {  });
  }, [user?.id, refresh]);

  const autoOpened = useRef(false);
  useEffect(() => {
    if (!user?.id || !profile || autoOpened.current) return;
    autoOpened.current = true;
    if (pathname !== "/app") return;
    if (!profile.tutorial_seen_at) setTutorial(true);
  }, [user?.id, profile, pathname]);

  const closeTutorial = useCallback(() => {
    setTutorial(false);
    if (!profile || profile.tutorial_seen_at) return;
    const at = new Date().toISOString();
    setProfile({ ...profile, tutorial_seen_at: at });
    void updateProfile({ tutorial_seen_at: at }).catch(() => {});
  }, [profile, setProfile]);

  useEffect(() => {
    const open = () => setTutorial(true);
    window.addEventListener("pinnacle:tutorial", open);
    return () => window.removeEventListener("pinnacle:tutorial", open);
  }, []);

  const value = useMemo<ProgressValue>(() => ({ record, route, loading, refresh }), [record, route, loading, refresh]);

  return (
    <ProgressContext.Provider value={value}>
      <div className="pn">
        <div className="pn-frame">
          <motion.main key={pathname} className="pn-main"
                       variants={page} initial="hidden" animate="show">
            <Outlet />
          </motion.main>
        </div>
        <Rail altitude={record?.altitude.altitude ?? null} level={route?.level ?? null} />
        <Palette route={route} />
        <Cursor />

        <AnimatePresence>
          {tutorial && (
            <Tutorial onClose={closeTutorial} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {streak && !tutorial && <StreakPopup check={streak} onClose={() => setStreak(null)} />}
        </AnimatePresence>
        <LevelUpLayer />
      </div>
    </ProgressContext.Provider>
  );
};

export default AppShell;
