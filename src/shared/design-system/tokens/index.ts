/**
 * HomeCircle Design System — semantic tokens
 * CSS variables are the source of truth (see app/globals.css).
 * Use Tailwind semantic classes in components: bg-background, text-foreground, etc.
 */

export const semanticTokens = {
  background: "var(--background)",
  foreground: "var(--foreground)",
  surface: "var(--surface)",
  card: "var(--card)",
  cardForeground: "var(--card-foreground)",
  popover: "var(--popover)",
  popoverForeground: "var(--popover-foreground)",
  border: "var(--border)",
  input: "var(--input)",
  ring: "var(--ring)",
  primary: "var(--primary)",
  primaryForeground: "var(--primary-foreground)",
  primaryHover: "var(--primary-hover)",
  secondary: "var(--secondary)",
  secondaryForeground: "var(--secondary-foreground)",
  muted: "var(--muted)",
  mutedForeground: "var(--muted-foreground)",
  accent: "var(--accent)",
  accentForeground: "var(--accent-foreground)",
  destructive: "var(--destructive)",
  destructiveForeground: "var(--destructive-foreground)",
  success: "var(--success)",
  successForeground: "var(--success-foreground)",
  warning: "var(--warning)",
  warningForeground: "var(--warning-foreground)",
  danger: "var(--danger)",
  dangerForeground: "var(--danger-foreground)",
} as const;

export const colors = {
  light: {
    background: "#FFFFFF",
    surface: "#F8FAFC",
    card: "#FFFFFF",
    border: "#E5E7EB",
    foreground: "#111827",
    mutedForeground: "#6B7280",
    primary: "#16A34A",
    primaryHover: "#15803D",
  },
  dark: {
    background: "#09090B",
    surface: "#27272A",
    card: "#18181B",
    border: "#3F3F46",
    foreground: "#FAFAFA",
    mutedForeground: "#A1A1AA",
    primary: "#22C55E",
    primaryHover: "#16A34A",
  },
} as const;

export const typography = {
  display: {
    "2xl": { fontSize: "4rem", lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: 600 },
    xl: { fontSize: "3.25rem", lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: 600 },
    lg: { fontSize: "2.75rem", lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: 600 },
  },
  heading: {
    xl: { fontSize: "2rem", lineHeight: "1.25", fontWeight: 700 },
    lg: { fontSize: "1.75rem", lineHeight: "1.3", fontWeight: 700 },
    md: { fontSize: "1.375rem", lineHeight: "1.35", fontWeight: 700 },
    sm: { fontSize: "1.125rem", lineHeight: "1.4", fontWeight: 600 },
  },
  body: {
    lg: { fontSize: "1.125rem", lineHeight: "1.6" },
    md: { fontSize: "1rem", lineHeight: "1.6" },
    sm: { fontSize: "0.875rem", lineHeight: "1.5" },
  },
  caption: { fontSize: "0.75rem", lineHeight: "1.4" },
  overline: { fontSize: "0.6875rem", lineHeight: "1.3", letterSpacing: "0.08em" },
} as const;

export const spacing = {
  0: "0px",
  px: "1px",
  0.5: "2px",
  1: "4px",
  1.5: "6px",
  2: "8px",
  2.5: "10px",
  3: "12px",
  3.5: "14px",
  4: "16px",
  5: "20px",
  6: "24px",
  7: "28px",
  8: "32px",
  9: "36px",
  10: "40px",
  11: "44px",
  12: "48px",
  14: "56px",
  16: "64px",
  20: "80px",
  24: "96px",
  28: "112px",
  32: "128px",
} as const;

export const radius = {
  none: "0px",
  xs: "0.375rem",
  sm: "0.5rem",
  md: "0.75rem",
  lg: "0.5rem",
  xl: "0.75rem",
  "2xl": "1rem",
  full: "9999px",
} as const;

export const elevation = {
  0: "none",
  1: "var(--elevation-1)",
  2: "var(--elevation-2)",
  3: "var(--elevation-3)",
  4: "var(--elevation-4)",
  5: "var(--elevation-5)",
} as const;

export const THEME_STORAGE_KEY = "homecircle-theme" as const;

export type ElevationLevel = keyof typeof elevation;
export type TypographyVariant =
  | "display-2xl"
  | "display-xl"
  | "display-lg"
  | "heading-xl"
  | "heading-lg"
  | "heading-md"
  | "heading-sm"
  | "body-lg"
  | "body-md"
  | "body-sm"
  | "caption"
  | "overline";
