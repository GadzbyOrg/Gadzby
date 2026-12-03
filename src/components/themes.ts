export const THEMES = [
  { key: "",       name: "Ambre",  darkBg: "#1e293b", darkSidebar: "#0f172a", lightBg: "#fffbf0", lightSidebar: "#f2eddc", accent: "#f59e0b" },
  { key: "ocean",  name: "Ocean",  darkBg: "#192b44", darkSidebar: "#0a1628", lightBg: "#eff6ff", lightSidebar: "#dde8f5", accent: "#06b6d4" },
  { key: "forest", name: "Forest", darkBg: "#122b1e", darkSidebar: "#071a0e", lightBg: "#f0fdf4", lightSidebar: "#d8f0e2", accent: "#84cc16" },
  { key: "sunset", name: "Sunset", darkBg: "#2d1810", darkSidebar: "#1c0d07", lightBg: "#fff7ed", lightSidebar: "#f5e8d5", accent: "#f97316" },
  { key: "galaxy", name: "Galaxy", darkBg: "#1e1332", darkSidebar: "#100a1e", lightBg: "#faf5ff", lightSidebar: "#e5dff5", accent: "#8b5cf6" },
  { key: "rose",   name: "Rose",   darkBg: "#28111e", darkSidebar: "#17080f", lightBg: "#fff1f2", lightSidebar: "#f5dde2", accent: "#f43f5e" },
] as const;

/** Thème saisonnier : absent du sélecteur, il s'active seul (voir theme-state.ts). */
export const CHRISTMAS_THEME = {
  key: "noel", name: "Noël", darkBg: "#3d1020", darkSidebar: "#1f0610", lightBg: "#e6eff3", lightSidebar: "#d3e2e9", accent: "#ffbd45",
} as const;
