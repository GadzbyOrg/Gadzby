import { render } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { ThemeProvider } from "../theme-provider";

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    // Hors saison : en décembre, le thème de Noël prend le dessus.
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 15) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("applies theme from localStorage on mount", () => {
    localStorage.setItem("gadzby-theme", "ocean");
    render(<ThemeProvider />);
    expect(document.documentElement.getAttribute("data-theme")).toBe("ocean");
  });

  it("does nothing when localStorage has no theme set", () => {
    render(<ThemeProvider />);
    expect(document.documentElement.getAttribute("data-theme")).toBeNull();
  });

  it("ignores an unrecognised theme key in localStorage", () => {
    localStorage.setItem("gadzby-theme", "hacked-theme");
    render(<ThemeProvider />);
    expect(document.documentElement.getAttribute("data-theme")).toBeNull();
  });
});
