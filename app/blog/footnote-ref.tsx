"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function FootnoteRef({ n, children }: { n: number; children: ReactNode }) {
  const reference = useRef<HTMLAnchorElement>(null);
  const preview = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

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
      panel.style.left = `${left - center}px`;
      const below = window.innerHeight - rect.bottom;
      panel.dataset.below = String(rect.top < panel.offsetHeight + 12 && below > rect.top);
    };

    const close = () => setOpen(false);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panel.contains(document.activeElement)) link.focus({ preventScroll: true });
      close();
    };

    place();
    window.addEventListener("hashchange", close);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    document.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("hashchange", close);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
      document.removeEventListener("keydown", dismiss);
    };
  }, [open]);

  return (
    <sup
      className="footnote-ref"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setOpen(true);
      }}
      onPointerLeave={() => setOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <a
        ref={reference}
        id={`ref-${n}`}
        href={`#note-${n}`}
        aria-label={`Footnote ${n}`}
        aria-describedby={`note-text-${n}`}
        onFocus={(event) => {
          // Following a fragment can focus the number without a keyboard interaction.
          if (!event.relatedTarget && event.currentTarget.matches(":target")) return;
          if (event.currentTarget.matches(":focus-visible")) setOpen(true);
        }}
        onClick={() => setOpen(false)}
      >
        {n}
      </a>
      <span className="footnote-preview" ref={preview} role="note" inert={!open}>
        <span>{children}</span>
      </span>
    </sup>
  );
}
