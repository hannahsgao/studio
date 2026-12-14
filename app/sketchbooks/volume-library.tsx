"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { SiteHeader } from "../site-header";
import { BookFrame } from "./book-frame";
import { bookIds, libraryBookmark, libraryUrl, validBookmark, volumes, type Bookmark, type Volume } from "./book";
import { swipeToShelf } from "./library-gestures";

type Reading = { start: Bookmark; target: Bookmark };
const storageKey = "studio:library:places";
const shelfHistoryKey = "studioSketchbookFromShelf";

export function VolumeLibrary({ initial }: { initial: Bookmark | null }) {
  const [reading, setReading] = useState<Reading | null>(initial && { start: initial, target: initial });
  const shelf = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const active = useRef<Volume | null>(initial?.book ?? null);
  const pending = useRef<Bookmark | null>(initial);
  const [places, setPlaces] = useState<Partial<Record<Volume, number>>>({});
  const isOpen = reading !== null;

  const show = useCallback((next: Bookmark | null, liftCover = false) => {
    const previous = active.current;
    active.current = next?.book ?? null;
    pending.current = next;
    setReading(current => next ? {
      start: current?.start ?? (liftCover && next.page === 2 ? { ...next, page: 1 } : next),
      target: next,
    } : null);
    if (!next && previous) {
      requestAnimationFrame(() => shelf.current?.querySelector<HTMLAnchorElement>(`[data-volume="${previous}"]`)?.focus({ preventScroll: true }));
    }
  }, []);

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
    function restore() {
      const params = new URLSearchParams(location.search);
      // Shared links from the original reader store the leaf in the fragment,
      // which the server cannot see. An omitted volume there means Minimole.
      const legacyPage = location.hash.match(/^#(?:page[=-]?)?(\d+)$/i)?.[1];
      const book = params.get("book") ?? (legacyPage ? bookIds[0] : null);
      const place = libraryBookmark(book, legacyPage ?? params.get("page"));
      if (legacyPage) history.replaceState(history.state, "", libraryUrl(place));
      show(place);
    }
    if (location.hash) restore();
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
    history.pushState({ ...history.state, [shelfHistoryKey]: true }, "", libraryUrl(next));
    show(next, true);
    requestAnimationFrame(() => stage.current?.querySelector("iframe")?.focus({ preventScroll: true }));
  }

  return (
    <div className="library-page" data-reading={isOpen}>
      <SiteHeader currentPage="sketchbooks" />
      <main className="volume-library">
        {reading ? (
          <>
            <h1 className="visually-hidden">{volumes[reading.target.book].title} sketchbook</h1>
            <a className="volume-back" href={libraryUrl()} onClick={event => follow(event, null)}>
              <span aria-hidden="true">←</span> back to sketchbooks
            </a>
          </>
        ) : <h1>sketchbooks</h1>}
        <div className="volume-stage" ref={stage} data-reading={isOpen}>
          {reading ? (
            <BookFrame surface="library" start={reading.start} target={reading.target}
              onTurn={remember} onEscape={close} />
          ) : (
            <nav className="volume-shelf" ref={shelf} aria-label="Sketchbook volumes">
              {bookIds.map(id => {
                const volume = volumes[id];
                const next = { book: id, page: places[id] ?? 2 };
                return (
                  <a key={id} data-volume={id} href={libraryUrl(next)} onClick={event => follow(event, next)}
                    aria-label={`Open ${volume.title}`}>
                    <span className="volume-cover"><img {...volume.cover} alt="" draggable="false" /></span>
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
