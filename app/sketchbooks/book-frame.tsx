"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { bookIds, libraryUrl, readerUrl, validBookmark, volumes, type Bookmark } from "./book";
import "./book-frame.css";

export type Reader = { frame: HTMLIFrameElement; doc: Document; win: Window };

// Send the reader to a spread through its own address traversal, which decodes
// the new spread before letting go of the old one. False until it has a volume.
export function moveReader(doc: Document, win: Window, place: Bookmark) {
  const current = doc.querySelector<HTMLElement>("#books [aria-current]");
  if (!current) return false;
  if (current.dataset.key !== place.book || win.location.hash !== `#page=${place.page}`) {
    win.history.replaceState(null, "", readerUrl(place, win.location.pathname));
    win.dispatchEvent(new Event("popstate"));
  }
  return true;
}

type FrameProps = {
  start: Bookmark;
  target?: Bookmark;
  surface: "notes" | "table" | "ribbon" | "library";
  // False hides the reader (it stays loaded); `inert` also takes away input.
  shown?: boolean;
  inert?: boolean;
  onTurn?: (position: Bookmark) => void;
  onEscape?: () => void;
  // Runs each time the reader document loads; may return a cleanup.
  onReader?: (reader: Reader) => void | (() => void);
  children?: ReactNode;
};

// The published reader (/sketchbook/) ships separately. This frame dresses it
// for the site, follows its position, and moves it to `target` in place, so
// its warmed scans and animations carry between volumes.
export function BookFrame({ start, target, surface, shown = true, inert = false, onTurn, onEscape, onReader, children }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState(start);
  // The library mounts after hydration. Keep the same reader through rotation,
  // including when a tablet gains or loses a pointing device.
  const [touch, setTouch] = useState(() => surface === "library" && typeof window !== "undefined" &&
    matchMedia("(pointer: coarse)").matches && HTMLScriptElement.supports?.("importmap"));
  const callbacks = useRef({ onTurn, onEscape, onReader });
  useEffect(() => { callbacks.current = { onTurn, onEscape, onReader }; });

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
        if (touch) setTouch(false);
        else setFailed(true);
        return;
      }

      doc.documentElement.dataset.surface = surface;
      // The outer page owns Back; the reader would add an entry for every leaf.
      const history = win.history;
      const push = history.pushState;
      if (surface === "library" || surface === "notes") history.pushState = history.replaceState;

      let theme: HTMLLinkElement | undefined;
      if (doc.querySelector<HTMLLinkElement>('link[href="/sketchbook-embed.css"]')?.sheet) setReady(true);
      else {
        theme = Object.assign(doc.createElement("link"), { rel: "stylesheet", href: "/sketchbook-embed.css" });
        theme.onload = () => setReady(true);
        theme.onerror = () => setFailed(true);
        doc.head.appendChild(theme);
      }

      // The reader still carries its original volume titles.
      for (const id of bookIds) {
        const label = doc.querySelector(`#books [data-key="${id}"] span`);
        if (label) label.textContent = volumes[id].title;
      }
      const currentBook = () => bookIds.find((id) => id === doc.querySelector<HTMLElement>("#books [aria-current]")?.dataset.key);
      function retitle() {
        const id = currentBook();
        if (!id) return;
        const title = volumes[id].title;
        const heading = doc!.getElementById("book-title");
        if (heading && heading.textContent !== title) heading.textContent = title;
        if (doc!.title !== `${title} · Sketchbooks`) doc!.title = `${title} · Sketchbooks`;
        const detail = doc!.getElementById("sb-zoom-title");
        if (detail?.textContent) detail.textContent = detail.textContent.replace(/^[^·]+?(?= · |$)/, title);
      }
      const titles = new MutationObserver(retitle);
      const choices = doc.getElementById("books");
      if (choices) titles.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
      titles.observe(doc.body, { childList: true });
      retitle();

      const status = doc.querySelector(".position");
      function remember() {
        if (status?.getAttribute("aria-busy") === "true") return;
        const book = new URL(win!.location.href).searchParams.get("book") || "minimole";
        const next = { book, page: Number(win!.location.hash.match(/^#page=(\d+)$/)?.[1]) };
        if (currentBook() !== book || !validBookmark(next)) return;
        setPosition(next);
        callbacks.current.onTurn?.(next);
      }
      // The strip updates the permalink during a drag and clears the busy
      // state on release, even when the final thumbnail is already selected.
      const turns = new MutationObserver(remember);
      turns.observe(permalink, { attributes: true, attributeFilter: ["href"] });
      if (status) turns.observe(status, { attributes: true, attributeFilter: ["aria-busy"] });

      function key(event: KeyboardEvent) {
        if (event.key === "Escape" && !doc!.querySelector("dialog[open]") && !doc!.fullscreenElement) callbacks.current.onEscape?.();
      }
      doc.addEventListener("keydown", key);
      const release = callbacks.current.onReader?.({ frame: element, doc, win });
      remember();

      disconnect = () => {
        titles.disconnect();
        turns.disconnect();
        doc.removeEventListener("keydown", key);
        history.pushState = push;
        release?.();
        if (theme) {
          theme.onload = theme.onerror = null;
          theme.remove();
        }
      };
    }

    element.addEventListener("load", connect);
    // An inline frame can finish loading before the page hydrates.
    if (element.contentDocument?.readyState === "complete") connect();
    return () => {
      element.removeEventListener("load", connect);
      disconnect();
    };
  }, [surface, touch]);

  const targetBook = target?.book;
  const targetPage = target?.page;
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    const win = frame.current?.contentWindow;
    const choices = doc?.getElementById("books");
    if (!ready || !targetBook || !targetPage || !doc || !win || !choices) return;
    const place = { book: targetBook, page: targetPage };
    // Wait for the reader's first volume before moving it.
    const observer = new MutationObserver(move);
    function move() {
      if (moveReader(doc!, win!, place)) observer.disconnect();
    }
    observer.observe(choices, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    move();
    return () => observer.disconnect();
  }, [ready, targetBook, targetPage]);

  return (
    <div className={`book-frame-host book-frame-host--${surface}`} data-ready={ready && shown}>
      {!failed && children}
      {failed ? (
        <p className="book-error">The reader could not open. <a href={libraryUrl(target ?? position)}>Try again ↗</a></p>
      ) : (
        <iframe
          key={touch ? "touch" : "standard"}
          ref={frame}
          inert={inert}
          src={readerUrl(start, touch ? "/sketchbooks/touch.html" : undefined)}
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
