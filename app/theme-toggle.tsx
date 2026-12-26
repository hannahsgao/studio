"use client";

import { useLayoutEffect, useState } from "react";
import { themePreference } from "./theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useLayoutEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    function onStorage(event: StorageEvent) {
      if (event.key !== themePreference && event.key !== null) return;
      document.documentElement.dataset.theme = event.newValue === "dark" ? "dark" : "light";
      sync();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function toggle() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem(themePreference, theme); } catch { /* Still works on this page. */ }
  }

  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
        strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="moon" d="M20.5 14.1A9 9 0 0 1 9.9 3.5 8.85 8.85 0 1 0 20.5 14.1Z" />
        <g className="sun">
          <circle cx="12" cy="12" r="4.25" />
          <path d="M12 1.75V4m0 16v2.25M1.75 12H4m16 0h2.25M4.75 4.75l1.6 1.6m11.3 11.3 1.6 1.6m0-14.5-1.6 1.6m-11.3 11.3-1.6 1.6" />
        </g>
      </svg>
    </button>
  );
}
