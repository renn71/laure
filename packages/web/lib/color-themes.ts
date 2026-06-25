export type ColorThemeId = "default" | "blue" | "violet" | "green" | "orange" | "rose" | "teal";

interface ColorVars {
  "--primary": string;
  "--primary-foreground": string;
  "--ring": string;
  "--sidebar-primary": string;
  "--sidebar-primary-foreground": string;
}

export const COLOR_THEMES: Record<ColorThemeId, { label: string; hex: string; vars: ColorVars | null }> = {
  default: { label: "Default", hex: "#1a1a1a", vars: null },
  blue: {
    label: "Azul",
    hex: "#3b7ed4",
    vars: {
      "--primary": "oklch(0.546 0.245 264.376)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.546 0.245 264.376)",
      "--sidebar-primary": "oklch(0.546 0.245 264.376)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
  violet: {
    label: "Violeta",
    hex: "#8b5cf6",
    vars: {
      "--primary": "oklch(0.585 0.265 303.9)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.585 0.265 303.9)",
      "--sidebar-primary": "oklch(0.585 0.265 303.9)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
  green: {
    label: "Verde",
    hex: "#22c55e",
    vars: {
      "--primary": "oklch(0.627 0.194 142.5)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.627 0.194 142.5)",
      "--sidebar-primary": "oklch(0.627 0.194 142.5)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
  orange: {
    label: "Naranja",
    hex: "#f97316",
    vars: {
      "--primary": "oklch(0.65 0.22 41.116)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.65 0.22 41.116)",
      "--sidebar-primary": "oklch(0.65 0.22 41.116)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
  rose: {
    label: "Rosa",
    hex: "#f43f5e",
    vars: {
      "--primary": "oklch(0.645 0.246 16.439)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.645 0.246 16.439)",
      "--sidebar-primary": "oklch(0.645 0.246 16.439)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
  teal: {
    label: "Teal",
    hex: "#14b8a6",
    vars: {
      "--primary": "oklch(0.696 0.17 162.48)",
      "--primary-foreground": "oklch(0.985 0 0)",
      "--ring": "oklch(0.696 0.17 162.48)",
      "--sidebar-primary": "oklch(0.696 0.17 162.48)",
      "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    },
  },
};

const COLOR_VAR_KEYS: (keyof ColorVars)[] = [
  "--primary",
  "--primary-foreground",
  "--ring",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
];

export function applyColorTheme(colorId: string) {
  const root = document.documentElement;
  const theme = COLOR_THEMES[colorId as ColorThemeId];

  // Remove previous overrides
  COLOR_VAR_KEYS.forEach((key) => root.style.removeProperty(key));

  if (theme?.vars) {
    Object.entries(theme.vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }
}
