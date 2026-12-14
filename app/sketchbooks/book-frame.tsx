"use client";

import { useEffect, useRef, useState } from "react";
import { libraryUrl, readerUrl, validBookmark, volumes, type Bookmark } from "./book";
import { swipeToShelf, trackpadPan } from "./library-gestures";
import "./book-frame.css";

type FrameProps = {
  start: Bookmark;
  target?: Bookmark;
  surface: "notes" | "table" | "ribbon" | "library";
  onTurn?: (position: Bookmark) => void;
  onEscape?: () => void;
};

// Keep the published reader mounted so it can use its own warmed scans and
// animate the outgoing and incoming volumes together.
export function BookFrame({ start, target, surface, onTurn, onEscape }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState(start);
  const callbacks = useRef({ onTurn, onEscape });
  useEffect(() => { callbacks.current = { onTurn, onEscape }; }, [onTurn, onEscape]);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let disconnect = () => {};

    function connect() {
      disconnect();
      const doc = element?.contentDocument;
      const win = element?.contentWindow;
      if (!doc || !win || doc.URL === "about:blank") return;
      const permalink = doc.getElementById("permalink");
      if (!permalink) {
        setFailed(true);
        return;
      }
      const pageStatus = doc.querySelector(".position");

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
      const stopSwipe = surface === "library" ? swipeToShelf(doc, () => callbacks.current.onEscape?.()) : null;
      const stopPan = surface === "library" ? trackpadPan(doc) : null;
      doc.addEventListener("keydown", key);
      remember();
      disconnect = () => {
        readerHistory.pushState = push;
        stopSwipe?.();
        stopPan?.();
        zoom?.disconnect();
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
    let settle: MutationObserver | undefined;
    let animation = 0;
    function traverse(address: URL) {
      if (!win || win.location.href === address.href) return;
      win.history.replaceState(null, "", address);
      win.dispatchEvent(new Event("popstate"));
    }
    function move() {
      const current = choices?.querySelector<HTMLElement>("[aria-current]");
      if (!current || !win || !doc || !target) return;
      observer.disconnect();
      const address = new URL(readerUrl(target), win.location.href);
      if (address.href === win.location.href) return;
      const next = doc.querySelector<HTMLButtonElement>("#next");
      const leaves = doc.getElementById("leaves");
      if (surface === "library" && current.dataset.key === target.book &&
          win.location.hash === "#page=1" && target.page === 2 && next && !next.disabled && leaves) {
        // Give the reader a layout pass to size its photographs. If a resize
        // cancels its first cover turn, finish at the requested opening spread.
        animation = requestAnimationFrame(() => {
          animation = requestAnimationFrame(() => {
            settle = new MutationObserver(() => {
              if (leaves.inert || leaves.hasAttribute("aria-busy")) return;
              settle?.disconnect();
              if (win.location.hash === "#page=1") traverse(address);
            });
            settle.observe(leaves, { attributes: true, attributeFilter: ["aria-busy", "inert"] });
            next.click();
          });
        });
        return;
      }
      // Use the reader's normal URL traversal. It waits for the new spread
      // before releasing the old one and cancels superseded volume requests.
      traverse(address);
    }
    observer.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    move();
    return () => {
      cancelAnimationFrame(animation);
      settle?.disconnect();
      observer.disconnect();
    };
  }, [ready, surface, target]);

  return (
    <div className={`book-frame-host book-frame-host--${surface}`} data-ready={ready}>
      {failed ? (
        <p className="book-error">The reader could not open. <a href={libraryUrl(target ?? position)}>Try again ↗</a></p>
      ) : (
        <iframe
          ref={frame}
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
