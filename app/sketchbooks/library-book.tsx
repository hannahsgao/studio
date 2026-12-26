"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { bookIds, readerUrl, volumes, type Bookmark, type Volume } from "./book";
import { BookFrame, moveReader, type Reader } from "./book-frame";
import { bookSurface } from "./book-surface";
import { carryCover, measureCover, type CoverPose } from "./cover-motion";
import { keepPinchOnPaper, oneSpreadPerSwipe, swipeToShelf } from "./library-gestures";

type LibraryBookProps = {
  // The volume and spread the reader should hold, open or not.
  place: Bookmark;
  // The book is out on the desk with its cover open.
  open: boolean;
  // On the shelf: loaded and warm, but out of sight.
  away: boolean;
  // Where the cover is lifted from when the book opens.
  pickup: CoverPose | null;
  // A volume the visitor is reaching for; its first spread is decoded early.
  warm: Bookmark | null;
  // Move keyboard focus into the book once it is open.
  focus: boolean;
  onTurn: (place: Bookmark) => void;
  onClose: () => void;
  // The cover has shut; its pose lets the shelf take the book back.
  onShut: (cover: CoverPose | null) => void;
};

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// One reader stays loaded for the whole visit. Opening a book flies its cover
// from the shelf to the spine, waits for the paper underneath, and swings the
// cover open; closing swings it shut and hands the cover back to the shelf.
export function LibraryBook({ place, open, away, pickup, warm, focus, onTurn, onClose, onShut }: LibraryBookProps) {
  // The reader loads once, wherever it was first asked to be.
  const [start] = useState(place);
  const cover = useRef<HTMLSpanElement>(null);
  const reader = useRef<Reader | null>(null);
  const flight = useRef<Animation | undefined>(undefined);
  const opened = useRef(false);
  const shownRef = useRef(false);
  const measureDesk = useRef<(() => void) | undefined>(undefined);
  const turnPages = useRef<((event: WheelEvent) => void) | undefined>(undefined);
  const callbacks = useRef({ onClose, onShut });
  useEffect(() => { callbacks.current = { onClose, onShut }; });
  // The volume the reader last finished laying out ("failed" shows its error).
  const [settled, setSettled] = useState<Volume | "failed" | null>(null);
  const [atSpine, setAtSpine] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const painted = settled === place.book || settled === "failed";
  const presented = open && painted && atSpine;

  function connect({ frame, doc }: Reader) {
    reader.current = { frame, doc, win: doc.defaultView! };
    setLoaded(true);
    const leaves = doc.getElementById("leaves");
    const message = doc.getElementById("message");
    const choices = doc.getElementById("books");
    // Keep the photographed cover on the desk instead of the reader's own text.
    if (message?.textContent?.trim() === "Opening sketchbook…") message.textContent = "";
    function check() {
      if (message && !message.hidden && message.textContent?.trim()) { setSettled("failed"); return; }
      // Busy while a volume or a page is still on its way. A turn does not
      // unsettle the book; it only delays noticing a newly arrived volume.
      if (!leaves?.firstElementChild || leaves.inert || leaves.hasAttribute("aria-busy") || choices?.querySelector("[aria-busy]")) return;
      const book = bookIds.find((id) => id === choices?.querySelector<HTMLElement>("[aria-current]")?.dataset.key);
      if (!book) return;
      // A volume that arrives out of sight skips the reader's own switch
      // animation, so the paper is drawn at its final size before it shows.
      if (!shownRef.current) {
        doc.querySelectorAll(".leaving-book").forEach((ghost) => ghost.remove());
        doc.querySelector(".book-frame")?.getAnimations().forEach((animation) => animation.finish());
      }
      setSettled(book);
    }
    const watch = new MutationObserver(check);
    if (leaves) watch.observe(leaves, { childList: true, attributes: true, attributeFilter: ["inert", "aria-busy"] });
    if (message) watch.observe(message, { childList: true, attributes: true, attributeFilter: ["hidden"] });
    if (choices) watch.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current", "aria-busy"] });
    check();

    const zoom = new MutationObserver(() => frame.toggleAttribute("data-zooming", doc.documentElement.classList.contains("sb-zoom-open")));
    zoom.observe(doc.documentElement, { attributes: true, attributeFilter: ["class"] });

    // CSS properties don't cross the frame boundary. Update the controls
    // in place so switching palettes never reloads the open spread.
    const host = document.documentElement;
    const syncPalette = () => {
      const dark = host.dataset.theme === "dark";
      const colors = getComputedStyle(host);
      doc.documentElement.toggleAttribute("data-dark", dark);
      for (const name of ["--paper", "--ink", "--muted", "--accent"]) {
        doc.documentElement.style.setProperty(name, dark ? colors.getPropertyValue(name) : "");
      }
    };
    const palette = new MutationObserver(syncPalette);
    palette.observe(host, { attributes: true, attributeFilter: ["data-theme"] });
    syncPalette();

    const surface = bookSurface(frame, doc);
    measureDesk.current = surface.measure;
    const stopSwipe = swipeToShelf(doc, () => callbacks.current.onClose());
    const stopPinch = keepPinchOnPaper(doc);
    const stopTail = oneSpreadPerSwipe(doc);
    turnPages.current = stopTail.wheel;
    return () => {
      reader.current = null;
      measureDesk.current = undefined;
      turnPages.current = undefined;
      watch.disconnect();
      zoom.disconnect();
      palette.disconnect();
      frame.removeAttribute("data-zooming");
      surface();
      stopSwipe();
      stopPinch();
      stopTail();
    };
  }

  // Lift the cover off the shelf and carry it to the spine.
  useLayoutEffect(() => {
    if (!open) return;
    opened.current = false;
    // The host has just moved from the shelf into the reading layout.
    measureDesk.current?.();
    // The reader may have been left on another spread of this same book.
    if (reader.current) moveReader(reader.current.doc, reader.current.win, place);
    flight.current?.cancel();
    flight.current = cover.current ? carryCover(cover.current, pickup) : undefined;
    if (!flight.current) { setAtSpine(true); return; }
    setAtSpine(false);
    flight.current.onfinish = () => setAtSpine(true);
    // `pickup` belongs to this opening only.
  }, [open]);

  useLayoutEffect(() => {
    shownRef.current = presented;
    if (!presented) return;
    opened.current = true;
    if (focus) reader.current?.frame.focus({ preventScroll: true });
    // `focus` belongs to this opening only.
  }, [presented]);

  // Scrolling anywhere on the page turns the open book's pages, unless that
  // gesture can scroll the page itself (a short window, a zoomed page).
  useEffect(() => {
    if (!presented) return;
    let last = -Infinity;
    let toBook = false;
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.timeStamp - last > 150) {
        const root = document.documentElement;
        const room = event.deltaY > 0 ? root.scrollHeight - root.clientHeight - scrollY : scrollY;
        // A sliver of overflow is not worth scrolling to instead of turning.
        toBook = Math.abs(event.deltaX) > Math.abs(event.deltaY) || room < 24;
      }
      last = event.timeStamp;
      if (toBook) turnPages.current?.(event);
    }
    window.addEventListener("wheel", wheel, { passive: false });
    return () => window.removeEventListener("wheel", wheel);
  }, [presented]);

  // Swing the cover shut, then give the book back to the shelf.
  useLayoutEffect(() => {
    if (open || away) return;
    const node = cover.current;
    const image = node?.querySelector("img");
    const pose = () => (node ? measureCover(node) : null);
    if (!opened.current || !image || reducedMotion()) {
      // Closed before it opened: take the cover from wherever it is in flight.
      const from = pose();
      flight.current?.cancel();
      // Hand over on the next frame, outside this commit, like a finished close.
      const frame = requestAnimationFrame(() => callbacks.current.onShut(from));
      return () => cancelAnimationFrame(frame);
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      callbacks.current.onShut(pose());
    };
    const ended = (event: TransitionEvent) => { if (event.target === image && event.propertyName === "transform") finish(); };
    image.addEventListener("transitionend", ended);
    const fallback = setTimeout(finish, 420);
    return () => {
      image.removeEventListener("transitionend", ended);
      clearTimeout(fallback);
    };
  }, [open, away]);

  // Decode the first spread of a volume the visitor reaches for.
  useEffect(() => {
    const doc = reader.current?.doc;
    if (!loaded || !warm || !doc) return;
    const link = doc.querySelector<HTMLAnchorElement>(`#books [data-key="${warm.book}"]`);
    if (!link || link.hasAttribute("aria-current")) return;
    link.href = readerUrl(warm);
    link.dispatchEvent(new PointerEvent("pointerenter"));
  }, [loaded, warm]);

  const image = volumes[place.book].cover;
  return (
    <BookFrame start={start} target={place} surface="library" shown={presented}
      // Toggling inert restyles the whole reader, so it changes only out of sight.
      inert={away}
      onTurn={onTurn} onEscape={onClose} onReader={connect}>
      <div className="reader-cover-plane" aria-hidden="true" data-single={place.page === 1 || undefined}>
        <span className="reader-cover" ref={cover} style={{ "--cover-ratio": image.width / image.height } as CSSProperties}>
          {/* The shelf's own copy, already loaded: the cover is in motion and soon opens. */}
          <img {...image} alt="" draggable="false" />
        </span>
      </div>
    </BookFrame>
  );
}
