export const brand = {
  colors: {
    bg: "#0B0D12",
    panel: "rgba(16,18,26,0.84)",
    panelSoft: "rgba(255,255,255,0.04)",
    border: "rgba(255,255,255,0.10)",
    borderStrong: "rgba(255,255,255,0.18)",
    text: "rgba(255,255,255,0.92)",
    muted: "rgba(255,255,255,0.65)",
    primary: "#EC4899",
    secondary: "#5DE0E6",
    accent: "#60A5FA",
    success: "#22C55E",
    warning: "#F59E0B",
    danger: "#F43F5E",
  },
  gradient: "linear-gradient(135deg, rgba(236,72,153,1), rgba(96,165,250,1))",
  gradientHover: "linear-gradient(135deg, rgba(219,39,119,1), rgba(59,130,246,1))",
  gradientSoft:
    "linear-gradient(135deg, rgba(236,72,153,0.08), rgba(96,165,250,0.12), rgba(255,255,255,0.03))",
  glow:
    "radial-gradient(900px circle at 20% 10%, rgba(236,72,153,0.16), transparent 42%)," +
    "radial-gradient(760px circle at 85% 32%, rgba(93,224,230,0.14), transparent 45%)," +
    "radial-gradient(900px circle at 50% 90%, rgba(96,165,250,0.10), transparent 55%)",
  shadow: "0 24px 70px rgba(0,0,0,0.55)",
  glass: {
    backgroundColor: "rgba(16,18,26,0.84)",
    border: "1px solid rgba(255,255,255,0.10)",
    borderRadius: 4,
    backdropFilter: "blur(10px)",
    boxShadow: "0 24px 70px rgba(0,0,0,0.55)",
    overflow: "hidden",
  },
  glassSoft: {
    backgroundColor: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.10)",
    borderRadius: 3,
    overflow: "hidden",
  },
} as const;
