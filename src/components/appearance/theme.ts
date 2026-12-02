export const THEME_KEY = "prompt-notebook:appearance:v1";
export const DEFAULT_THEME = "paper";
export type Theme = "paper" | "classic";

export function normalizeTheme(value: unknown): Theme {
  return value === "classic" ? "classic" : DEFAULT_THEME;
}

// Static first-party script, no interpolation of user or request data.
// Apply the stored preference before either navigation or the page is painted.
export const themeBootstrap = `try{document.documentElement.dataset.theme=localStorage.getItem(${JSON.stringify(THEME_KEY)})==="classic"?"classic":"paper"}catch{}`;
