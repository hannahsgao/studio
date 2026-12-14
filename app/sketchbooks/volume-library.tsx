"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { SiteHeader } from "../site-header";
import { BookFrame } from "./book-frame";
import { bookIds, libraryBookmark, libraryUrl, validBookmark, volumes, type Bookmark, type Volume } from "./book";
import { carryCover, measureCover, type CoverPose } from "./cover-motion";
import { swipeToShelf } from "./library-gestures";

const storageKey = "studio:library:places";
const shelfHistoryKey = "studioSketchbookFromShelf";

export function VolumeLibrary({ initial }: { initial: Bookmark | null }) {
  const [reading, setReading] = useState<Bookmark | null>(null);
  const [entryResolved, setEntryResolved] = useState(false);
  const shelf = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const active = useRef<Volume | null>(null);
  const pending = useRef<Bookmark | null>(null);
  const pickup = useRef<CoverPose | null>(null);
  const returned = useRef<{ book: Volume; from: CoverPose | null } | null>(null);
  const [places, setPlaces] = useState<Partial<Record<Volume, number>>>(initial ? { [initial.book]: initial.page } : {});
  const isOpen = reading !== null;

  const show = useCallback((next: Bookmark | null, from: CoverPose | null = null) => {
    const previous = active.current;
    if (!next && previous) {
      const cover = stage.current?.querySelector<HTMLElement>(".reader-cover");
      returned.current = { book: previous, from: cover ? measureCover(cover) : null };
    }
    pickup.current = from;
    active.current = next?.book ?? null;
    pending.current = next;
    setReading(next);
  }, []);

  useLayoutEffect(() => {
    if (isOpen || !returned.current) return;
    const { book, from } = returned.current;
    returned.current = null;
    const link = shelf.current?.querySelector<HTMLAnchorElement>(`[data-volume="${book}"]`);
    const cover = link?.querySelector<HTMLElement>(".volume-cover");
    const flight = cover && carryCover(cover, from);
    link?.focus({ preventScroll: true });
    return () => flight?.cancel();
  }, [isOpen]);

  const close = useCallback(() => {
    if (!active.current) return;
    show(null);
    if (history.state?.[shelfHistoryKey]) history.back();
    else history.replaceState(history.state, "", libraryUrl());
  }, [show]);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
      const restored: Partial<Record<Volume, number>> = {};
      for (const book of bookIds) {
        if (validBookmark({ book, page: saved?.[book] })) restored[book] = saved[book];
      }
      setPlaces(current => ({ ...restored, ...current }));
    } catch { /* The reading URL still preserves the open spread. */ }
  }, []);

  useLayoutEffect(() => {
    function address() {
      const params = new URLSearchParams(location.search);
      // Shared links from the original reader store the leaf in the fragment,
      // which the server cannot see. An omitted volume there means Minimole.
      const legacyPage = location.hash.match(/^#(?:page[=-]?)?(\d+)$/i)?.[1];
      const book = params.get("book") ?? (legacyPage ? bookIds[0] : null);
      return libraryBookmark(book, legacyPage ?? params.get("page"));
    }
    function restore() {
      const place = address();
      if (place && location.hash) history.replaceState(history.state, "", libraryUrl(place));
      show(place);
    }
    const place = address();
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const reload = navigation ? navigation.type === "reload" : performance.navigation?.type === 1;
    // The server-rendered shelf also accepts a tap before hydration. Its
    // one-use fragment distinguishes that choice from a fresh shared URL.
    if (place && (reload || location.hash === "#open" || (navigation?.type === "back_forward" && history.state?.[shelfHistoryKey]))) {
      restore();
    } else if (place || location.search || location.hash) {
      // A new tab starts at the shelf. A shared spread remains the starting
      // leaf for its cover without opening the book on arrival.
      if (place) setPlaces(current => ({ ...current, [place.book]: place.page }));
      const state = { ...history.state };
      delete state[shelfHistoryKey];
      history.replaceState(state, "", libraryUrl());
    }
    setEntryResolved(true);
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", restore);
    };
  }, [show]);

  useEffect(() => {
    if (!isOpen) return;
    const stopSwipe = swipeToShelf(document, close);
    function key(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    }
    window.addEventListener("keydown", key);
    return () => { stopSwipe(); window.removeEventListener("keydown", key); };
  }, [isOpen, close]);

  function remember(place: Bookmark) {
    if (place.book !== active.current || (pending.current && pending.current.page !== place.page)) return;
    pending.current = null;
    setPlaces(current => current[place.book] === place.page ? current : { ...current, [place.book]: place.page });
    const url = libraryUrl(place);
    if (location.pathname + location.search !== url) history.replaceState(history.state, "", url);
  }

  useEffect(() => {
    if (Object.keys(places).length) {
      try { sessionStorage.setItem(storageKey, JSON.stringify(places)); } catch { /* Optional bookmarks. */ }
    }
  }, [places]);

  function follow(event: MouseEvent<HTMLAnchorElement>, next: Bookmark | null) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!next) { close(); return; }
    const cover = event.currentTarget.querySelector<HTMLElement>(".volume-cover");
    history.pushState({ ...history.state, [shelfHistoryKey]: true }, "", libraryUrl(next));
    show(next, cover ? measureCover(cover) : null);
    if (event.detail === 0 || matchMedia("(hover: hover)").matches) {
      requestAnimationFrame(() => stage.current?.querySelector<HTMLElement>(".book-frame-host")?.focus({ preventScroll: true }));
    }
  }

  return (
    <div className="library-page" data-reading={isOpen}>
      <SiteHeader currentPage="sketchbooks" />
      <main className="volume-library" data-entry-pending={(!!initial && !entryResolved) || undefined}>
        {reading ? (
          <>
            <h1 className="visually-hidden">{volumes[reading.book].title} sketchbook</h1>
            <a className="volume-back" href={libraryUrl()} aria-label="back to sketchbooks" onClick={event => follow(event, null)}>
              {"<-"}
            </a>
          </>
        ) : <h1>sketchbooks</h1>}
        <div className="volume-stage" ref={stage} data-reading={isOpen}>
          {reading ? (
            <BookFrame key={libraryUrl(reading)} surface="library" start={reading} pickup={pickup.current}
              onTurn={remember} onEscape={close} />
          ) : (
            <nav className="volume-shelf" ref={shelf} aria-label="Sketchbook volumes">
              {bookIds.map(id => {
                const volume = volumes[id];
                const next = { book: id, page: places[id] ?? 2 };
                return (
                  <a key={id} data-volume={id} href={libraryUrl(next) + (entryResolved ? "" : "#open")} onClick={event => follow(event, next)}
                    aria-label={`Open ${volume.title}`}>
                    <span className="volume-cover" style={{ aspectRatio: `${volume.cover.width} / ${volume.cover.height}` }}>
                      <img {...volume.cover} alt="" draggable="false" />
                    </span>
                    <span className="volume-name">{volume.title}</span>
                  </a>
                );
              })}
            </nav>
          )}
        </div>
      </main>
    </div>
  );
}
