"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Artwork, Section } from "./artworks";

const PREVIEW_HALF_WIDTH = 76;
const VIEWPORT_GUTTER = 16;

type Props = {
  sections: Section[];
  sectionIndex: number;
  selectedSource: string | null;
  onSelect: (artwork: Artwork, sectionIndex: number) => void;
};

/** One bar per artwork, grouped by wall. Hover or arrow through them to preview; select to go there. */
export function GalleryNavigator({ sections, sectionIndex, selectedSource, onSelect }: Props) {
  const nav = useRef<HTMLElement>(null);
  const bars = useRef<(HTMLButtonElement | null)[]>([]);
  const [preview, setPreview] = useState<{ artwork: Artwork; x: number } | null>(null);
  const count = sections.reduce((sum, section) => sum + section.works.length, 0);
  const current = selectedSource ?? sections[sectionIndex]?.works[0]?.src;

  useEffect(() => setPreview(null), [sectionIndex]);

  function show(artwork: Artwork, bar: HTMLButtonElement) {
    const bounds = nav.current?.getBoundingClientRect();
    if (!bounds) return;
    const { left, width } = bar.getBoundingClientRect();
    const edge = PREVIEW_HALF_WIDTH + VIEWPORT_GUTTER;
    setPreview({ artwork, x: Math.max(edge, Math.min(innerWidth - edge, left + width / 2)) - bounds.left });
  }

  let index = 0;
  return (
    <nav
      ref={nav}
      className={`gallery-navigator${preview ? " gallery-navigator--previewing" : ""}`}
      aria-label="Gallery artwork navigation"
      onPointerLeave={() => setPreview(null)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPreview(null);
      }}
    >
      <div
        className="gallery-navigator__preview"
        aria-hidden="true"
        style={{ "--preview-x": `${preview?.x ?? PREVIEW_HALF_WIDTH}px` } as CSSProperties}
      >
        {preview && (
          <>
            <img src={preview.artwork.scale} {...preview.artwork.pixels} alt="" decoding="async" draggable="false" />
            <span className="gallery-navigator__preview-title">{preview.artwork.title}</span>
            <span className="gallery-navigator__preview-year">{preview.artwork.year}</span>
          </>
        )}
      </div>

      <div className="gallery-navigator__rail">
        {sections.map((section, sectionNumber) => (
          <div
            className={`gallery-navigator__group${sectionNumber === sectionIndex ? " gallery-navigator__group--current" : ""}`}
            role="group"
            aria-label={section.title}
            aria-current={sectionNumber === sectionIndex ? "step" : undefined}
            key={section.id}
          >
            {section.works.map((artwork) => {
              const barIndex = index++;
              const previewed = preview?.artwork.src === artwork.src;
              return (
                <button
                  ref={(element) => { bars.current[barIndex] = element; }}
                  className={`gallery-navigator__bar${previewed ? " gallery-navigator__bar--previewed" : ""}`}
                  key={artwork.src}
                  type="button"
                  aria-label={`View ${artwork.title} in ${section.title}`}
                  aria-current={artwork.src === current ? "true" : undefined}
                  aria-controls={`gallery-section-${section.id}`}
                  tabIndex={previewed || (!preview && artwork.src === current) ? 0 : -1}
                  onPointerEnter={(event) => show(artwork, event.currentTarget)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible")) show(artwork, event.currentTarget);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setPreview(null);
                    const next = { ArrowRight: barIndex + 1, ArrowLeft: barIndex - 1, Home: 0, End: count - 1 }[event.key];
                    if (next === undefined) return;
                    event.preventDefault();
                    bars.current[Math.max(0, Math.min(count - 1, next))]?.focus();
                  }}
                  onClick={() => {
                    onSelect(artwork, sectionNumber);
                    setPreview(null);
                  }}
                >
                  <svg className="gallery-navigator__tick" viewBox="0 0 2 56" width="2" height="56" aria-hidden="true" focusable="false">
                    <path d="M1 55.5V.5" pathLength="56" />
                  </svg>
                </button>
              );
            })}
            <span className="gallery-navigator__section-title" aria-hidden="true">{section.title}</span>
          </div>
        ))}
      </div>

      <span className="visually-hidden">
        Use left and right arrows to preview artworks, then Enter to select one.
        Scroll the gallery or use its arrow keys to move between sections.
      </span>
    </nav>
  );
}
