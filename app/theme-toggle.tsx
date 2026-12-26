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
      <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
        <defs>
          <mask id="theme-eclipse" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" />
            <circle className="eclipse" cx="16" cy="8" r="9" fill="black" />
          </mask>
        </defs>
        <g className="rays" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
          <path d="M12 1.4v3M12 19.6v3M1.4 12h3M19.6 12h3" />
          <path d="m5.05 5.05 1.48 1.48m10.94 10.94 1.48 1.48m0-13.9-1.48 1.48M6.53 17.47l-1.48 1.48" />
        </g>
        <g mask="url(#theme-eclipse)">
          <circle className="orb" cx="12" cy="12" r="9.25" />
        </g>
        <g className="starlight">
          <path d="M16.4 1.7Q16.9 5.5 20 6Q16.9 6.5 16.4 10.3Q15.9 6.5 12.8 6Q15.9 5.5 16.4 1.7Z" />
          <circle cx="20.6" cy="10.8" r="1" />
        </g>
      </svg>
    </button>
  );
}
