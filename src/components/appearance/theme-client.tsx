"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_THEME, normalizeTheme, THEME_KEY, type Theme } from "./theme";

const changed = "notebook-appearance-change";
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(changed));
}

export function chooseTheme(theme: Theme) {
  try { window.localStorage.setItem(THEME_KEY, theme); } catch { /* Still usable in this page. */ }
  apply(theme);
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  return () => window.removeEventListener(changed, listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribe,
    () => normalizeTheme(document.documentElement.dataset.theme), () => DEFAULT_THEME);
}

export function ThemeSync() {
  useEffect(() => {
    function refresh() {
      try { apply(normalizeTheme(window.localStorage.getItem(THEME_KEY))); } catch { /* Storage is optional. */ }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_KEY || event.key === null) refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", refresh);
    refresh();
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return null;
}
