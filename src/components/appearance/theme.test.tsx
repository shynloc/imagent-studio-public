import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppearancePicker } from "./appearance-picker";
import { ThemeSync } from "./theme-client";
import { normalizeTheme, THEME_KEY, themeBootstrap } from "./theme";
import { activeDestination, destinations, groups } from "../app-shell/navigation";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("notebook appearance", () => {
  it.each([null, "unexpected", "paper", "classic"])("applies %s consistently before hydration", value => {
    if (value !== null) localStorage.setItem(THEME_KEY, value);
    new Function("document", "localStorage", themeBootstrap)(document, localStorage);
    expect(document.documentElement.dataset.theme).toBe(normalizeTheme(value));
  });

  it("lets a user switch even if persistence is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    render(<><ThemeSync /><AppearancePicker /></>);
    const classic = screen.getByRole("radio", { name: /经典手札/ });
    fireEvent.click(classic);
    expect(classic).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe("classic");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it("restores a preference, ignores unrelated keys and handles another tab clearing storage", () => {
    localStorage.setItem(THEME_KEY, "classic");
    render(<><ThemeSync /><AppearancePicker /></>);
    expect(screen.getByRole("radio", { name: /经典手札/ })).toBeChecked();
    localStorage.clear();
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: "other" })));
    expect(document.documentElement.dataset.theme).toBe("classic");
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: null })));
    expect(screen.getByRole("radio", { name: /纸间画廊/ })).toBeChecked();
  });

  it("includes every classic destination exactly once in the new directory", () => {
    const routes = groups.flatMap(([, items]) => [...items]);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.toSorted()).toEqual([...destinations.map(([, href]) => href), "/profile"].sort());
    expect(activeDestination("/")).toBe("/notes");
    expect(activeDestination("/notes/new")).toBe("/notes/new");
    expect(activeDestination("/tags/123")).toBe("/tags");
    expect(activeDestination("/notes-example")).toBeUndefined();
  });
});
