"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { bookIds, libraryUrl, readerUrl, validBookmark, volumes, type Bookmark } from "./book";
import { carryCover, type CoverPose } from "./cover-motion";
import { keepPinchOnPaper, oneSpreadPerSwipe, swipeToShelf } from "./library-gestures";
import { mobileBookSurface } from "./mobile-book-surface";
import "./book-frame.css";

type FrameProps = {
  start: Bookmark;
  target?: Bookmark;
  pickup?: CoverPose | null;
  surface: "notes" | "table" | "ribbon" | "library";
  onTurn?: (position: Bookmark) => void;
  onEscape?: () => void;
};

// Keep the published reader mounted so it can use its own warmed scans and
// animate the outgoing and incoming volumes together.
export function BookFrame({ start, target, pickup, surface, onTurn, onEscape }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const cover = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const [painted, setPainted] = useState(false);
  const [atSpine, setAtSpine] = useState(!pickup);
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState(start);
  const callbacks = useRef({ onTurn, onEscape });
  useEffect(() => { callbacks.current = { onTurn, onEscape }; }, [onTurn, onEscape]);
  useLayoutEffect(() => {
    if (!pickup || !cover.current) return;
    const flight = carryCover(cover.current, pickup);
    if (!flight) { setAtSpine(true); return; }
    flight.onfinish = () => setAtSpine(true);
    return () => { flight.onfinish = null; flight.cancel(); };
  }, [pickup]);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let disconnect = () => {};

    function connect() {
      disconnect();
      const doc = element?.contentDocument;
      const win = element?.contentWindow;
      if (!element || !doc || !win || doc.URL === "about:blank") return;
      const permalink = doc.getElementById("permalink");
      if (!permalink) {
        setFailed(true);
        return;
      }
      const pageStatus = doc.querySelector(".position");
      const leaves = doc.getElementById("leaves");
      const message = doc.getElementById("message");
      let firstSpread: MutationObserver | undefined;
      if (surface === "library" && leaves && message) {
        // The photograph stays on the desk until the reader has mounted decoded
        // paper. Leave the reader's real error and retry messages available.
        if (message.textContent?.trim() === "Opening sketchbook…") message.textContent = "";
        function checkPaper() {
          if ((leaves?.firstElementChild && !leaves.inert && !leaves.hasAttribute("aria-busy")) ||
              (message && !message.hidden && message.textContent?.trim())) {
            setPainted(true);
            firstSpread?.disconnect();
          }
        }
        firstSpread = new MutationObserver(checkPaper);
        firstSpread.observe(leaves, { childList: true, attributes: true, attributeFilter: ["inert", "aria-busy"] });
        firstSpread.observe(message, { childList: true, attributes: true, attributeFilter: ["hidden"] });
        checkPaper();
      }

      doc.documentElement.dataset.surface = surface;
      const readerHistory = win.history;
      const push = readerHistory.pushState;
      if (surface === "library" || surface === "notes") {
        // The outer page owns Back. The standalone reader normally adds a
        // joint browser history entry for every leaf, including in an iframe.
        readerHistory.pushState = readerHistory.replaceState;
      }
      let theme: HTMLLinkElement | undefined;
      if (doc.querySelector<HTMLLinkElement>('link[href="/sketchbook-embed.css"]')?.sheet) {
        setReady(true);
      } else {
        theme = doc.createElement("link");
        theme.rel = "stylesheet";
        theme.href = "/sketchbook-embed.css";
        theme.onload = () => setReady(true);
        theme.onerror = () => setFailed(true);
        doc.head.appendChild(theme);
      }

      // The embedded reader ships separately and still supplies its original titles.
      for (const id of bookIds) {
        const label = doc.querySelector(`#books [data-key="${id}"] span`);
        if (label) label.textContent = volumes[id].title;
      }
      function syncReaderTitle() {
        const selected = doc?.querySelector<HTMLElement>("#books [aria-current]")?.dataset.key;
        const id = bookIds.find(book => book === selected);
        if (!doc || !id) return;
        const title = volumes[id].title;
        const heading = doc.getElementById("book-title");
        if (heading && heading.textContent !== title) heading.textContent = title;
        if (doc.title !== `${title} · Sketchbooks`) doc.title = `${title} · Sketchbooks`;
        const detail = doc.getElementById("sb-zoom-title");
        if (detail?.textContent) detail.textContent = detail.textContent.replace(/^[^·]+?(?= · |$)/, () => title);
      }
      const titles = new MutationObserver(syncReaderTitle);
      const choices = doc.getElementById("books");
      if (choices) titles.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
      titles.observe(doc.body, { childList: true });
      syncReaderTitle();

      function remember() {
        if (!win || pageStatus?.getAttribute("aria-busy") === "true") return;
        const url = new URL(win.location.href);
        const book = url.searchParams.get("book") || "minimole";
        if (doc?.querySelector<HTMLElement>("#books [aria-current]")?.dataset.key !== book) return;
        const page = Number(url.hash.match(/^#page=(\d+)$/)?.[1]);
        const next = { book, page };
        if (validBookmark(next)) {
          setPosition(next);
          callbacks.current.onTurn?.(next);
        }
      }
      function key(event: KeyboardEvent) {
        if (event.key === "Escape" && !doc?.querySelector("dialog[open]") && !doc?.fullscreenElement) {
          callbacks.current.onEscape?.();
        }
      }
      const observer = new MutationObserver(remember);
      observer.observe(permalink, { attributes: true, attributeFilter: ["href"] });
      // The strip updates its permalink during a drag and clears the busy
      // state on release, even when the final thumbnail is already selected.
      if (pageStatus) observer.observe(pageStatus, { attributes: true, attributeFilter: ["aria-busy"] });
      const zoom = surface === "library" ? new MutationObserver(() => {
        element?.toggleAttribute("data-zooming", doc.documentElement.classList.contains("sb-zoom-open"));
      }) : null;
      zoom?.observe(doc.documentElement, { attributes: true, attributeFilter: ["class"] });
      const releaseSurface = surface === "library" ? mobileBookSurface(element, doc) : null;
      const stopSwipe = surface === "library" ? swipeToShelf(doc, () => callbacks.current.onEscape?.()) : null;
      const stopPinch = surface === "library" ? keepPinchOnPaper(doc) : null;
      const stopSwipeTail = surface === "library" ? oneSpreadPerSwipe(doc) : null;
      doc.addEventListener("keydown", key);
      remember();
      disconnect = () => {
        titles.disconnect();
        firstSpread?.disconnect();
        readerHistory.pushState = push;
        stopSwipe?.();
        stopPinch?.();
        stopSwipeTail?.();
        zoom?.disconnect();
        releaseSurface?.();
        element?.removeAttribute("data-zooming");
        observer.disconnect();
        doc.removeEventListener("keydown", key);
        if (theme) {
          theme.onload = theme.onerror = null;
          theme.remove();
        }
      };
    }

    element.addEventListener("load", connect);
    // An inline frame can finish before the surrounding About page hydrates.
    if (element.contentDocument?.readyState === "complete") connect();
    return () => {
      element.removeEventListener("load", connect);
      disconnect();
    };
  }, [surface]);

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    const win = frame.current?.contentWindow;
    const choices = doc?.getElementById("books");
    if (!ready || !target || !doc || !win || !choices) return;
    // Wait for the native reader's first mounted volume. Its scripts may
    // still be decoding the first spread when the frame stylesheet is ready.
    const observer = new MutationObserver(move);
    function move() {
      const current = choices?.querySelector<HTMLElement>("[aria-current]");
      if (!current || !win || !doc || !target) return;
      observer.disconnect();
      if (current.dataset.key === target.book && win.location.hash === `#page=${target.page}`) return;
      // Use the reader's normal URL traversal. It waits for the new spread
      // before releasing the old one and cancels superseded volume requests.
      win.history.replaceState(null, "", readerUrl(target));
      win.dispatchEvent(new Event("popstate"));
    }
    observer.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    move();
    return () => observer.disconnect();
  }, [ready, target]);

  const presented = ready && (surface !== "library" || (painted && atSpine));
  useEffect(() => {
    const element = frame.current;
    if (presented && surface === "library" && element && document.activeElement === element.parentElement) {
      element.focus({ preventScroll: true });
    }
  }, [presented, surface]);
  const image = volumes[start.book].cover;
  return (
    <div className={`book-frame-host book-frame-host--${surface}`} data-ready={presented}
      tabIndex={surface === "library" ? -1 : undefined}>
      {surface === "library" && !failed && (
        <div className="reader-cover-plane" aria-hidden="true" data-single={start.page === 1 || undefined}>
          <span className="reader-cover" ref={cover} style={{ "--cover-ratio": image.width / image.height } as CSSProperties}>
            <img {...image} alt="" draggable="false" />
          </span>
        </div>
      )}
      {failed ? (
        <p className="book-error">The reader could not open. <a href={libraryUrl(target ?? position)}>Try again ↗</a></p>
      ) : (
        <iframe
          ref={frame}
          inert={surface === "library" && !presented}
          src={readerUrl(start)}
          title={`${volumes[position.book].title} — interactive sketchbook`}
          allowFullScreen
        />
      )}
      {!failed && (surface === "table" || surface === "ribbon") && (
        <a className="book-fullsize" href={libraryUrl(position)} target="_blank" rel="noopener noreferrer">
          full reader ↗
        </a>
      )}
    </div>
  );
}
