"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

function place(panel: HTMLElement, anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const x = rect.left + (rect.width - width) / 2;
  const y = rect.top >= height + 22 ? rect.top - height - 10 : rect.bottom + 10;
  panel.style.left = Math.max(12, Math.min(x, document.documentElement.clientWidth - width - 12)) + "px";
  panel.style.top = Math.max(12, Math.min(y, window.innerHeight - height - 12)) + "px";
}

export function StickerNote() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const note = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!anchor || !note.current) return;
    place(note.current, anchor);
    anchor.setAttribute("aria-expanded", "true");
    return () => anchor.setAttribute("aria-expanded", "false");
  }, [anchor]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const close = () => setAnchor(null);
    const targets = document.querySelectorAll<HTMLButtonElement>(".studio-row button.sticker");
    for (const target of targets) {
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
      let touch = false;
      target.addEventListener("pointerdown", event => { touch = event.pointerType === "touch"; }, { signal });
      target.addEventListener("pointermove", event => { if (event.buttons) close(); }, { signal });
      target.addEventListener("click", event => {
        if (event.detail && touch) setAnchor(old => old === target ? null : target);
        else if (!event.detail) setAnchor(target);
      }, { signal });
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

  return <div id="note" ref={note} hidden={!anchor}>{anchor?.getAttribute("aria-label")}</div>;
}
