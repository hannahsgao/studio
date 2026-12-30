"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SiteHeader } from "../site-header";
import { ReelFeed } from "./reel-feed";
import { reels } from "./reels";
import "./reels.css";

type View = { index: number; watching: boolean };

export function AboutView({ children }: { children: ReactNode }) {
  // Mount the player on first use, then keep its place while reading.
  const [view, setView] = useState<View | null>(null);
  const watching = view?.watching ?? false;
  const toggle = useRef<HTMLButtonElement>(null);
  const readingPosition = useRef<number | null>(null);

  useEffect(() => {
    function syncLocation() {
      const index = reels.findIndex(reel => "#" + reel.id === location.hash);
      // Hiding the long About page clamps scrollY before layout effects run.
      if (index !== -1) readingPosition.current ??= window.scrollY;
      setView(previous => {
        if (index !== -1) return { index, watching: true };
        return previous?.watching ? { ...previous, watching: false } : previous;
      });
    }
    syncLocation();
    window.addEventListener("hashchange", syncLocation);
    return () => window.removeEventListener("hashchange", syncLocation);
  }, []);

  useLayoutEffect(() => {
    if (!watching) {
      if (readingPosition.current !== null) window.scrollTo(0, readingPosition.current);
      readingPosition.current = null;
      return;
    }
    window.scrollTo(0, 0);
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      location.hash = "about";
      toggle.current?.focus({ preventScroll: true });
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [watching]);

  // Switching modes creates a history entry. Swiping within the feed doesn't.
  const select = useCallback((index: number) => {
    history.replaceState(history.state, "", "#" + reels[index].id);
    setView({ index, watching: true });
  }, []);

  return (
    <div className="about-view" data-watching={watching || undefined}>
      <SiteHeader
        currentPage="about"
        viewControl={
          <button ref={toggle} type="button" className="doomscroll-toggle" role="switch"
            aria-checked={watching}
            onClick={() => { location.hash = watching ? "about" : reels[view?.index ?? 0].id; }}>
            doomscroll<span aria-hidden="true" />
          </button>
        }
      />
      <div hidden={watching}>{children}</div>
      {view && <ReelFeed watching={watching} index={view.index} onSelect={select} />}
    </div>
  );
}
