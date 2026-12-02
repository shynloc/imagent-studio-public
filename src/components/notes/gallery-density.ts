"use client";

import { useSyncExternalStore } from "react";

const key = "prompt-notebook:gallery-density:v1";
const changeEvent = "notebook-gallery-density-change";
export const columnOptions = ["3", "4", "5", "6"] as const;
type Density = "auto" | typeof columnOptions[number];
let temporary: Density | undefined;

function normalize(value: string | null): Density {
  return columnOptions.find(option => option === value) ?? "auto";
}

function snapshot(): Density {
  if (temporary !== undefined) return temporary;
  try { return normalize(window.localStorage.getItem(key)); } catch { return "auto"; }
}

function subscribe(notify: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    temporary = undefined;
    notify();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, notify);
  };
}

export function chooseGalleryDensity(value: string) {
  const density = normalize(value);
  try {
    if (density === "auto") window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, density);
    temporary = undefined;
  } catch { temporary = density; } // Keep the control usable when storage is blocked.
  window.dispatchEvent(new Event(changeEvent));
}

export function useGalleryDensity() {
  return useSyncExternalStore(subscribe, snapshot, () => "auto" as const);
}
