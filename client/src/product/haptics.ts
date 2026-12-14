const KEY = "pinnacle.haptics.off";

export type Feel = "tap" | "success" | "error" | "heavy" | "win" | "lose" | "alarm";

const PATTERNS: Record<Feel, number | number[]> = {
  tap: 8,
  success: [12, 60, 18],
  error: [28, 50, 28],
  heavy: 24,
  win: [14, 50, 14, 50, 36],
  lose: 70,
  alarm: [120, 80, 120, 80, 220],
};

const isOff = (): boolean => {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
};

const canVibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
const touch = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

let toggle: HTMLLabelElement | null = null;

const tickSwitch = () => {
  if (!toggle) {
    toggle = document.createElement("label");
    toggle.setAttribute("aria-hidden", "true");
    toggle.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.tabIndex = -1;
    input.setAttribute("switch", "");
    toggle.appendChild(input);
    toggle.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(toggle);
  }
  toggle.click();
};

const activated = () => {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua ? ua.hasBeenActive : true;
};

export const haptic = (feel: Feel | number | number[]) => {
  if (!touch || isOff() || !activated()) return;
  const pattern = typeof feel === "string" ? PATTERNS[feel] : feel;
  try {
    if (canVibrate) navigator.vibrate(pattern);
    else tickSwitch();
  } catch {  }
};
