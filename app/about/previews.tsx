"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { previews } from "./links";

function place(panel: HTMLElement, anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const nav = anchor.closest(".site-navigation");
  const sidebar = nav && getComputedStyle(nav).flexDirection === "column";
  const x = sidebar ? nav.getBoundingClientRect().right + 14 : rect.left + (rect.width - width) / 2;
  const y = sidebar ? rect.top + (rect.height - height) / 2
    : rect.top >= height + 22 ? rect.top - height - 10 : rect.bottom + 10;
  panel.style.left = Math.max(12, Math.min(x, document.documentElement.clientWidth - width - 12)) + "px";
  panel.style.top = Math.max(12, Math.min(y, window.innerHeight - height - 12)) + "px";
}

// A single transient preview for the bio and its header. Links always keep
// their native behavior, including the first tap on a touch screen.
export function AboutPreviews() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const note = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const href = anchor?.getAttribute("href");
  const content = href ? previews.get(href) : null;
  const sticker = anchor?.matches(".sticker");

  useLayoutEffect(() => {
    if (!anchor) return;
    const panel = sticker ? note.current : preview.current;
    if (!panel) return;
    const pair = sticker && matchMedia("(hover: none)").matches && anchor.closest<HTMLElement>(".cutouts");
    place(panel, pair || anchor);
    if (sticker) anchor.setAttribute("aria-expanded", "true");
    else anchor.setAttribute("aria-describedby", panel.id);
    return () => {
      if (sticker) anchor.setAttribute("aria-expanded", "false");
      else anchor.removeAttribute("aria-describedby");
    };
  }, [anchor, sticker]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const close = () => setAnchor(null);
    const targets = document.querySelectorAll<HTMLElement>(".about-copy a, .about-copy .sticker, .site-navigation a:not([aria-current])");
    for (const target of targets) {
      const isSticker = target.matches(".sticker");
      if (!isSticker && !previews.has(target.getAttribute("href") || "")) continue;
      target.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse" && !event.buttons) setAnchor(target);
      }, { signal });
      target.addEventListener("pointerleave", event => {
        if (event.pointerType === "mouse") close();
      }, { signal });
      target.addEventListener("focus", () => {
        if (target.matches(":focus-visible")) setAnchor(target);
      }, { signal });
      target.addEventListener("blur", () => setAnchor(old => old === target ? null : old), { signal });
      if (isSticker) {
        let touch = false;
        target.addEventListener("pointerdown", event => { touch = event.pointerType === "touch"; }, { signal });
        target.addEventListener("pointermove", event => { if (event.buttons) close(); }, { signal });
        target.addEventListener("click", event => {
          if (event.detail && touch) setAnchor(old => old === target ? null : target);
          else if (!event.detail) setAnchor(target);
        }, { signal });
      }
    }
    document.addEventListener("pointerdown", e => {
      if (!(e.target instanceof Element && e.target.closest(".sticker"))) close();
    }, { signal });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" || e.key.startsWith("Arrow")) close();
    }, { signal });
    window.addEventListener("scroll", close, { passive: true, signal });
    window.addEventListener("resize", close, { signal });
    window.addEventListener("blur", close, { signal });
    window.addEventListener("pagehide", close, { signal });
    return () => controller.abort();
  }, []);

  return (
    <>
      <div id="note" ref={note} hidden={!sticker}>{sticker && anchor?.getAttribute("aria-label")}</div>
      <div id="link-preview" ref={preview} role="tooltip" hidden={!content}>
        {content && <div className="peek" data-url={href}>{content[0]}<span>{content[1]}</span></div>}
      </div>
    </>
  );
}
