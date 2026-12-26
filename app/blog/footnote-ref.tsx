"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function FootnoteRef({ n, children }: { n: number; children: ReactNode }) {
  const reference = useRef<HTMLAnchorElement>(null);
  const preview = useRef<HTMLSpanElement>(null);
  const touchDown = useRef(false);
  const [open, setOpen] = useState<"transient" | "touch" | null>(null);

  useLayoutEffect(() => {
    const link = reference.current;
    const panel = preview.current;
    if (!open || !link || !panel) return;

    // Keep the note anchored in the text, even when the line reflows.
    const place = () => {
      const rect = link.getBoundingClientRect();
      const width = panel.offsetWidth;
      const center = rect.left + rect.width / 2;
      const limit = document.documentElement.clientWidth - width - 12;
      const left = Math.max(12, Math.min(center - width / 2, limit));
      panel.style.marginRight = `${center - left - width}px`;
      const below = window.innerHeight - rect.bottom;
      panel.dataset.below = String(rect.top < panel.offsetHeight + 12 && below > rect.top);
    };

    const close = () => setOpen(null);
    const outside = (event: PointerEvent) => {
      if (!link.parentElement?.contains(event.target as Node)) close();
    };
    const onScroll = open === "touch" ? close : place;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panel.contains(document.activeElement)) link.focus({ preventScroll: true });
      close();
    };

    // Measure toward the left first. Temporary right overflow resizes mobile viewports.
    panel.style.marginRight = "";
    place();
    window.addEventListener("hashchange", close);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (open === "touch") document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("hashchange", close);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", dismiss);
    };
  }, [open]);

  return (
    <sup
      className="footnote-ref"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch" && open !== "touch") setOpen("transient");
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch" && open !== "touch") setOpen(null);
      }}
      onBlur={(event) => {
        // Some touch browsers blur the number before activating the citation.
        if (open === "touch" && !event.relatedTarget) return;
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null);
      }}
    >
      <a
        ref={reference}
        id={`ref-${n}`}
        href={`#note-${n}`}
        aria-label={`Footnote ${n}`}
        aria-describedby={`note-text-${n}`}
        aria-expanded={!!open}
        aria-controls={`preview-${n}`}
        onPointerDown={(event) => { touchDown.current = event.pointerType === "touch"; }}
        onPointerCancel={() => { touchDown.current = false; }}
        onFocus={(event) => {
          // Following a fragment can focus the number without a keyboard interaction.
          if (!event.relatedTarget && event.currentTarget.matches(":target")) return;
          if (open !== "touch" && event.currentTarget.matches(":focus-visible")) setOpen("transient");
        }}
        onClick={(event) => {
          // Only a completed tap changes the link's default action. Safari can
          // deliver a MouseEvent for click, so remember the preceding pointer.
          const touch = touchDown.current;
          touchDown.current = false;
          const modified = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
          if (touch && event.detail > 0 && !modified) {
            event.preventDefault();
            setOpen(open === "touch" ? null : "touch");
          } else {
            setOpen(null);
          }
        }}
      >
        {n}
      </a>
      <span id={`preview-${n}`} className="footnote-preview" ref={preview} role="note" inert={!open}>
        <span>{children}</span>
      </span>
    </sup>
  );
}
