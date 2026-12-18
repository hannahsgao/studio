"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { SiteHeader } from "../site-header";
import { bookIds, libraryBookmark, libraryUrl, validBookmark, volumes, type Bookmark, type Volume } from "./book";
import { carryCover, measureCover, type CoverPose } from "./cover-motion";
import { LibraryBook } from "./library-book";
import { swipeToShelf } from "./library-gestures";

const PLACES_KEY = "studio:library:places";
// Marks the history entry pushed when a book is taken off the shelf.
const FROM_SHELF = "studioSketchbookFromShelf";

type Rect = Pick<DOMRect, "top" | "left" | "width" | "height">;

function addressed() {
  const params = new URLSearchParams(location.search);
  // Links from the original reader keep the leaf in the fragment, which the
  // server cannot see. An omitted volume there means Minimole.
  const legacyPage = location.hash.match(/^#(?:page[=-]?)?(\d+)$/i)?.[1];
  const book = params.get("book") ?? (legacyPage ? bookIds[0] : null);
  return libraryBookmark(book, legacyPage ?? params.get("page"));
}

export function VolumeLibrary({ initial }: { initial: Bookmark | null }) {
  // The book on the desk (also while its cover is closing).
  const [reading, setReading] = useState<Bookmark | null>(null);
  const [closing, setClosing] = useState(false);
  // Where the one reader is, or null before it loads.
  const [place, setPlace] = useState<Bookmark | null>(null);
  const [warm, setWarm] = useState<Bookmark | null>(null);
  const [pickup, setPickup] = useState<CoverPose | null>(null);
  // Keyboard and pointer visitors read with the keys; touch readers do not.
  const [focusBook, setFocusBook] = useState(false);
  // Where the shelf stood when a book was taken; it fades out there and stays
  // loaded, so putting the book back needs no new images.
  const [leaving, setLeaving] = useState<Rect | null>(null);
  const [returned, setReturned] = useState<{ book: Volume; from: CoverPose | null } | null>(null);
  const [entryResolved, setEntryResolved] = useState(false);
  const [places, setPlaces] = useState<Partial<Record<Volume, number>>>(initial ? { [initial.book]: initial.page } : {});
  const shelf = useRef<HTMLElement>(null);
  // Turns reported before the reader reaches the requested spread are stale.
  const pending = useRef<Bookmark | null>(null);
  const state = useRef({ reading, closing });
  useEffect(() => { state.current = { reading, closing }; });

  const take = useCallback((next: Bookmark, from: CoverPose | null = null, shelfRect: Rect | null = null, focus = false) => {
    pending.current = next;
    setFocusBook(focus);
    setPlace(next);
    setPickup(from);
    setLeaving(shelfRect);
    setReturned(null);
    setClosing(false);
    setReading(next);
  }, []);

  const putBack = useCallback(() => {
    if (state.current.reading && !state.current.closing) setClosing(true);
  }, []);

  const close = useCallback(() => {
    if (!state.current.reading || state.current.closing) return;
    putBack();
    if (history.state?.[FROM_SHELF]) history.back();
    else history.replaceState(history.state, "", libraryUrl());
  }, [putBack]);

  function shut(from: CoverPose | null) {
    if (reading) setReturned({ book: reading.book, from });
    setLeaving(null);
    setReading(null);
    setClosing(false);
  }

  // The shelf takes the closed cover back from the desk.
  useLayoutEffect(() => {
    if (!returned) return;
    const cover = shelf.current?.querySelector<HTMLElement>(`[data-volume="${returned.book}"] .volume-cover`);
    const flight = cover && carryCover(cover, returned.from);
    cover?.closest("a")?.focus({ preventScroll: true });
    return () => flight?.cancel();
  }, [returned]);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PLACES_KEY) ?? "{}");
      const restored: Partial<Record<Volume, number>> = {};
      for (const book of bookIds) {
        if (validBookmark({ book, page: saved?.[book] })) restored[book] = saved[book];
      }
      setPlaces((current) => ({ ...restored, ...current }));
    } catch { /* The address still keeps the open spread. */ }
  }, []);

  useEffect(() => {
    if (!Object.keys(places).length) return;
    try { sessionStorage.setItem(PLACES_KEY, JSON.stringify(places)); } catch { /* Bookmarks are optional. */ }
  }, [places]);

  useLayoutEffect(() => {
    function restore() {
      const next = addressed();
      if (next && location.hash) history.replaceState(history.state, "", libraryUrl(next));
      if (next) take(next);
      else putBack();
    }
    const next = addressed();
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    // The server-rendered shelf accepts a tap before hydration; its one-use
    // "#open" tells that choice apart from a freshly shared address.
    if (next && (navigation?.type === "reload" || location.hash === "#open" ||
        (navigation?.type === "back_forward" && history.state?.[FROM_SHELF]))) {
      restore();
    } else if (next || location.search || location.hash) {
      // A shared spread starts at the shelf, remembered as its cover's place.
      if (next) setPlaces((current) => ({ ...current, [next.book]: next.page }));
      const { [FROM_SHELF]: _, ...rest } = history.state ?? {};
      history.replaceState(rest, "", libraryUrl());
    }
    setEntryResolved(true);
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", restore);
    };
  }, [take, putBack]);

  // Load the reader while the visitor looks at the shelf.
  const booted = place !== null;
  useEffect(() => {
    if (!entryResolved || booted) return;
    const boot = () => setPlace((current) => current ?? { book: bookIds[0], page: 2 });
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(boot, 600);
      return () => clearTimeout(timer);
    }
    const idle = requestIdleCallback(boot, { timeout: 1500 });
    return () => cancelIdleCallback(idle);
  }, [entryResolved, booted]);

  const isOpen = reading !== null;
  useEffect(() => {
    if (!isOpen) return;
    const stopSwipe = swipeToShelf(document, close);
    const key = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented) close(); };
    window.addEventListener("keydown", key);
    return () => { stopSwipe(); window.removeEventListener("keydown", key); };
  }, [isOpen, close]);

  function remember(turned: Bookmark) {
    if (turned.book !== reading?.book) return;
    if (pending.current && pending.current.page !== turned.page) return;
    pending.current = null;
    setPlaces((current) => current[turned.book] === turned.page ? current : { ...current, [turned.book]: turned.page });
    const url = libraryUrl(turned);
    if (location.pathname + location.search !== url) history.replaceState(history.state, "", url);
  }

  function reachFor(next: Bookmark) {
    setPlace((current) => current ?? next);
    setWarm(next);
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, next: Bookmark | null) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!next) { close(); return; }
    if (reading) return;
    const cover = event.currentTarget.querySelector<HTMLElement>(".volume-cover");
    const rect = shelf.current?.getBoundingClientRect();
    history.pushState({ ...history.state, [FROM_SHELF]: true }, "", libraryUrl(next));
    const shelfRect = rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height } : null;
    take(next, cover ? measureCover(cover) : null, shelfRect, event.detail === 0 || matchMedia("(hover: hover)").matches);
  }

  return (
    <div className="library-page" data-reading={isOpen}>
      <SiteHeader currentPage="sketchbooks" />
      <main className="volume-library" data-entry-pending={(!!initial && !entryResolved) || undefined}>
        {reading ? (
          <>
            <h1 className="visually-hidden">{volumes[reading.book].title} sketchbook</h1>
            <a className="volume-back" href={libraryUrl()} aria-label="back to sketchbooks" onClick={(event) => follow(event, null)}>
              {"<-"}
            </a>
          </>
        ) : <h1 data-returned={returned ? "" : undefined}>sketchbooks</h1>}
        <div className="volume-stage" data-reading={isOpen}>
          <nav
            className="volume-shelf"
            ref={shelf}
            aria-label="Sketchbook volumes"
            data-leaving={reading ? (leaving ? "fade" : "") : undefined}
            data-returned={!reading && returned ? "" : undefined}
            inert={!!reading}
            style={reading ? { position: "fixed", ...(leaving && px(leaving)) } : undefined}
          >
            {bookIds.map((id) => {
              const volume = volumes[id];
              const next = { book: id, page: places[id] ?? 2 };
              return (
                <a
                  key={id}
                  data-volume={id}
                  data-taken={reading?.book === id || returned?.book === id || undefined}
                  href={libraryUrl(next) + (entryResolved ? "" : "#open")}
                  aria-label={`Open ${volume.title}`}
                  onClick={(event) => follow(event, next)}
                  onPointerEnter={() => reachFor(next)}
                  onPointerDown={() => reachFor(next)}
                  onFocus={() => reachFor(next)}
                >
                  <span className="volume-cover" style={{ aspectRatio: `${volume.cover.width} / ${volume.cover.height}` }}>
                    <img {...volume.cover} alt="" draggable="false" />
                  </span>
                  <span className="volume-name">{volume.title}</span>
                </a>
              );
            })}
          </nav>
          {place && (
            <div className="volume-desk" data-away={!reading || undefined}>
              <LibraryBook
                place={place}
                open={!!reading && !closing}
                away={!reading}
                pickup={pickup}
                warm={warm}
                focus={focusBook}
                onTurn={remember}
                onClose={close}
                onShut={shut}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

const px = (rect: Rect): CSSProperties => ({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
