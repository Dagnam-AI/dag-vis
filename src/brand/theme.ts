import { DAGNAM_TOKENS, deepFreeze } from "./tokens.js";

/**
 * The Dagnam.AI web app's theme as data: CSS custom properties, keyed by name
 * without `--`, values as the app's stylesheet writes them. `radius` is
 * `--radius`, the same in both themes. `dark` is what is in effect under
 * `.dark`: `light` with the dark values on top, so both hold the same keys.
 * The build writes this object to `dist/dagnam-tokens.json`.
 */
const light = {
  background: "oklch(1 0 0)",
  foreground: "oklch(0.1448 0 0)",
  card: "oklch(0.9851 0 0)",
  "card-foreground": "oklch(0.1448 0 0)",
  popover: "oklch(1 0 0)",
  "popover-foreground": "oklch(0.1448 0 0)",
  // White text on this deep red is 4.6:1 (WCAG AA).
  primary: "oklch(0.58 0.225 27)",
  "primary-foreground": "oklch(0.9851 0 0)",
  secondary: "oklch(0.7421 0.1769 52.929)",
  "secondary-foreground": "oklch(0.2046 0 0)",
  muted: "oklch(0.9702 0 0)",
  "muted-foreground": "oklch(0.5486 0 0)",
  accent: "oklch(0.8359 0 0)",
  "accent-foreground": "oklch(0.2046 0 0)",
  destructive: "oklch(0.583 0.2387 28.4765)",
  "destructive-foreground": "oklch(0.9702 0 0)",
  success: "oklch(0.627 0.17 149.214)",
  "success-foreground": "oklch(0.985 0 0)",
  warning: "oklch(0.666 0.179 58.318)",
  "warning-foreground": "oklch(0.985 0 0)",
  info: "oklch(0.546 0.245 262.881)",
  "info-foreground": "oklch(0.985 0 0)",
  "validation-error": "oklch(0.69 0.205 25.331)",
  "validation-error-foreground": "oklch(0.9851 0 0)",
  "validation-error-border": "oklch(0.577 0.245 27.325)",
  "validation-error-count": "oklch(0.396 0.141 25.723)",
  "validation-warning": "oklch(0.82 0.16 83.06)",
  "validation-warning-foreground": "oklch(0.2046 0 0)",
  "validation-warning-border": "oklch(0.681 0.162 75.834)",
  "validation-warning-count": "oklch(0.32 0.11 57.708)",
  "validation-info": "oklch(0.65 0.18 255.62)",
  "validation-info-foreground": "oklch(0.9851 0 0)",
  "validation-info-border": "oklch(0.546 0.245 262.881)",
  "validation-info-count": "oklch(0.379 0.146 265.522)",
  "validation-valid": "oklch(0.63 0.145 152.535)",
  "validation-valid-foreground": "oklch(0.9851 0 0)",
  "validation-valid-border": "oklch(0.527 0.154 150.069)",
  "validation-valid-count": "oklch(0.9851 0 0)",
  border: "oklch(0.9219 0 0)",
  input: "oklch(0.9219 0 0)",
  // Drawn at 50% alpha: this value keeps the focus ring at 3:1 or better.
  ring: "oklch(0.2 0 0)",
  "chart-1": "oklch(0.628 0.2577 29.2339)",
  "chart-2": "oklch(0.6933 0.2058 42.8784)",
  "chart-3": "oklch(0.7669 0.1748 63.0647)",
  "chart-4": "oklch(0.8575 0.1752 88.4887)",
  "chart-5": "oklch(0.9576 0.2068 108.2659)",
  "heat-1": "var(--chart-1)",
  "heat-2": "var(--chart-2)",
  "heat-3": "var(--chart-3)",
  "heat-4": "var(--chart-4)",
  "heat-5": "var(--chart-5)",
  // Light stops at orange so the lightest stop keeps contrast on light surfaces.
  "heat-text-from": "var(--heat-1)",
  "heat-text-via": "var(--heat-2)",
  "heat-text-to": "var(--heat-3)",
  // Categorical chart series: distinct hues, not the warm heat ramp.
  "series-1": "#ef4444",
  "series-2": "#3b82f6",
  "series-3": "#22c55e",
  "series-4": "#f59e0b",
  "series-5": "#8b5cf6",
  "series-6": "#ec4899",
  "brand-pink": DAGNAM_TOKENS.stripes[0],
  "brand-yellow": DAGNAM_TOKENS.stripes[1],
  "brand-green": DAGNAM_TOKENS.stripes[2],
  "brand-cyan": DAGNAM_TOKENS.stripes[3],
  sidebar: "oklch(100% 0.00011 271.152)",
  "sidebar-foreground": "oklch(0.1448 0 0)",
  "sidebar-primary": "oklch(0.2046 0 0)",
  "sidebar-primary-foreground": "oklch(0.9851 0 0)",
  "sidebar-accent": "oklch(0.9702 0 0)",
  "sidebar-accent-foreground": "oklch(0.2046 0 0)",
  "sidebar-border": "oklch(0.9219 0 0)",
  "sidebar-ring": "oklch(0.709 0 0)",
  "shadow-2xs": "0px 1px 0px 0px hsl(0 0% 0% / 0)",
  "shadow-xs": "0px 1px 0px 0px hsl(0 0% 0% / 0)",
  "shadow-sm":
    "0px 1px 0px 0px hsl(0 0% 0% / 0), 0px 1px 2px -1px hsl(0 0% 0% / 0)",
  shadow: "0px 1px 0px 0px hsl(0 0% 0% / 0), 0px 1px 2px -1px hsl(0 0% 0% / 0)",
  "shadow-md":
    "0px 1px 0px 0px hsl(0 0% 0% / 0), 0px 2px 4px -1px hsl(0 0% 0% / 0)",
  "shadow-lg":
    "0px 1px 0px 0px hsl(0 0% 0% / 0), 0px 4px 6px -1px hsl(0 0% 0% / 0)",
  "shadow-xl":
    "0px 1px 0px 0px hsl(0 0% 0% / 0), 0px 8px 10px -1px hsl(0 0% 0% / 0)",
  "shadow-2xl": "0px 1px 0px 0px hsl(0 0% 0% / 0)",
  "tracking-normal": "0em",
  spacing: "0.25rem",
  // The app names its own display face over this.
  "font-display": "var(--font-sans)",
  "font-sans":
    '"Unbounded Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  "font-serif": "var(--font-sans)",
  "font-mono":
    '"Cascadia Mono Variable", ui-monospace, "Cascadia Code", "Source Code Pro", monospace',
  // Diagram z-index scale, low to high: a later layer paints above an earlier one.
  "z-edge": "1",
  "z-edge-active": "2",
  "z-node": "10",
  "z-handle": "20",
  "z-node-adornment": "30",
  // Red used as text. In light mode that is the primary itself.
  "primary-text": "var(--primary)",
  link: "oklch(0.52 0.22 27)",
  "link-hover": "oklch(0.44 0.19 27)",
};

const dark: typeof light = {
  ...light,
  background: "oklch(0.1448 0 0)",
  foreground: "oklch(0.9851 0 0)",
  card: "oklch(0.1448 0 0)",
  "card-foreground": "oklch(0.9851 0 0)",
  popover: "oklch(0.2686 0 0)",
  "popover-foreground": "oklch(0.9851 0 0)",
  primary: DAGNAM_TOKENS.mark,
  "primary-foreground": "oklch(0.9851 0 0)",
  secondary: "oklch(0.6399 0.1478 54.0603)",
  "secondary-foreground": "oklch(0.9851 0 0)",
  muted: "oklch(0.2686 0 0)",
  "muted-foreground": "oklch(0.709 0 0)",
  accent: "oklch(0.3904 0 0)",
  "accent-foreground": "oklch(0.9851 0 0)",
  destructive: "oklch(0.7022 0.1892 22.2279)",
  "destructive-foreground": "oklch(0.2686 0 0)",
  success: "oklch(0.792 0.209 149.579)",
  "success-foreground": "oklch(0.205 0 0)",
  warning: "oklch(0.828 0.189 84.429)",
  "warning-foreground": "oklch(0.205 0 0)",
  info: "oklch(0.707 0.165 254.624)",
  "info-foreground": "oklch(0.205 0 0)",
  "validation-error": "oklch(0.258 0.092 26.042)",
  "validation-error-foreground": "oklch(0.936 0.032 17.717)",
  "validation-error-count": "oklch(0.808 0.114 19.571)",
  "validation-warning": "oklch(0.286 0.066 53.813)",
  "validation-warning-foreground": "oklch(0.973 0.071 103.193)",
  "validation-warning-count": "oklch(0.879 0.169 91.605)",
  "validation-info": "oklch(0.282 0.091 267.935)",
  "validation-info-foreground": "oklch(0.932 0.032 255.585)",
  "validation-info-count": "oklch(0.809 0.105 251.813)",
  "validation-valid": "oklch(0.266 0.065 152.934)",
  "validation-valid-foreground": "oklch(0.962 0.044 156.743)",
  "validation-valid-border": "oklch(0.596 0.145 163.225)",
  "validation-valid-count": "oklch(0.871 0.15 154.449)",
  border: "oklch(0.3407 0 0)",
  input: "oklch(0.4386 0 0)",
  ring: "oklch(0.85 0 0)",
  "heat-text-via": "var(--heat-3)",
  "heat-text-to": "var(--heat-5)",
  sidebar: "oklch(0.1448 0 0)",
  "sidebar-foreground": "oklch(0.9851 0 0)",
  "sidebar-primary": "oklch(0.9851 0 0)",
  "sidebar-primary-foreground": "oklch(0.2046 0 0)",
  "sidebar-accent": "oklch(0.2686 0 0)",
  "sidebar-accent-foreground": "oklch(0.9851 0 0)",
  "sidebar-border": "oklch(0.3407 0 0)",
  "sidebar-ring": "oklch(0.4386 0 0)",
  "primary-text": "oklch(0.64 0.2 27)",
  link: "oklch(0.74 0.165 25)",
  "link-hover": "oklch(0.82 0.12 25)",
};

export const THEME: Readonly<{
  light: Readonly<Record<string, string>>;
  dark: Readonly<Record<string, string>>;
  radius: string;
}> = deepFreeze({ light, dark, radius: "0rem" });

/** The text of `dist/dagnam-tokens.json`. */
export function tokensJson(): string {
  return `${JSON.stringify(THEME, null, 2)}\n`;
}
