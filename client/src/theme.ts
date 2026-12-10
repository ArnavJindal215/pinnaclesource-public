import { createTheme } from "@mui/material/styles";
import { brand } from "./styles/brand";
import { typography as designTypography, borderRadius as designBorderRadius } from "./styles/designSystem";

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: brand.colors.primary },
    secondary: { main: brand.colors.secondary },
    info: { main: brand.colors.accent },
    success: { main: brand.colors.success },
    warning: { main: brand.colors.warning },
    error: { main: brand.colors.danger },
    background: {
      default: brand.colors.bg,
      paper: brand.colors.panel,
    },
    text: {
      primary: brand.colors.text,
      secondary: brand.colors.muted,
    },
    divider: brand.colors.border,
  },
  shape: { borderRadius: designBorderRadius.lg },
  typography: {
    fontFamily: designTypography.fontFamily,
    h1: { fontWeight: designTypography.fontWeights.black, letterSpacing: designTypography.letterSpacing.tighter, fontSize: designTypography.fontSizes["5xl"], lineHeight: designTypography.lineHeights.tight },
    h2: { fontWeight: designTypography.fontWeights.black, letterSpacing: designTypography.letterSpacing.tight, fontSize: designTypography.fontSizes["4xl"], lineHeight: designTypography.lineHeights.tight },
    h3: { fontWeight: designTypography.fontWeights.black, letterSpacing: designTypography.letterSpacing.tight, fontSize: designTypography.fontSizes["3xl"], lineHeight: designTypography.lineHeights.snug },
    h4: { fontWeight: designTypography.fontWeights.black, letterSpacing: designTypography.letterSpacing.tight, fontSize: designTypography.fontSizes["2xl"], lineHeight: designTypography.lineHeights.snug },
    h5: { fontWeight: designTypography.fontWeights.extrabold, fontSize: designTypography.fontSizes.xl, lineHeight: designTypography.lineHeights.snug },
    h6: { fontWeight: designTypography.fontWeights.bold, fontSize: designTypography.fontSizes.lg, lineHeight: designTypography.lineHeights.normal },
    body1: { fontSize: designTypography.fontSizes.base, lineHeight: designTypography.lineHeights.relaxed },
    body2: { fontSize: designTypography.fontSizes.sm, lineHeight: designTypography.lineHeights.normal },
    button: { textTransform: "none", fontWeight: designTypography.fontWeights.extrabold, letterSpacing: 0.2 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "*, *::before, *::after": { boxSizing: "border-box" },
        body: {
          backgroundColor: brand.colors.bg,
          color: brand.colors.text,
        },
        "::selection": {
          backgroundColor: "rgba(236,72,153,0.35)",
          color: "#fff",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: brand.colors.panel,
          border: `1px solid ${brand.colors.border}`,
          boxShadow: "0 14px 30px rgba(0,0,0,0.15)",
          borderRadius: 14,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: "none",
          fontWeight: 800,
          transition: "background-color 160ms ease, border-color 160ms ease, color 160ms ease, transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)",
          "&:active": { transform: "translateY(1px)" },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          color: brand.colors.text,
          backgroundColor: "rgba(255,255,255,0.04)",
          borderRadius: 12,
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: brand.colors.border,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: brand.colors.borderStrong,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(236,72,153,0.75)",
            boxShadow: "0 0 0 3px rgba(236,72,153,0.14)",
          },
        },
        input: {
          color: brand.colors.text,
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { color: brand.colors.muted },
      },
    },
    MuiSelect: {
      styleOverrides: {
        icon: { color: brand.colors.primary },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 700,
          borderColor: brand.colors.border,
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        bar: {
          transition: "transform 760ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          transition: "background-color 160ms ease, border-color 160ms ease, transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)",
          "&:active": { transform: "scale(0.96)" },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: brand.colors.panel,
          border: `1px solid ${brand.colors.border}`,
          boxShadow: brand.shadow,
          backdropFilter: "blur(12px)",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: "rgba(16,18,26,0.96)",
          border: `1px solid ${brand.colors.border}`,
          boxShadow: brand.shadow,
          backdropFilter: "blur(12px)",
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: "rgba(15,17,24,0.95)",
          border: `1px solid ${brand.colors.border}`,
          fontSize: 12,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: brand.colors.border,
        },
      },
    },
    MuiLink: {
      styleOverrides: {
        root: {
          color: brand.colors.primary,
        },
      },
    },
  },
});
