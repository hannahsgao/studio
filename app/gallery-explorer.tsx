"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArtworkCaption, artworkDetails } from "./artwork-caption";
import {
  GAP_INCHES, GRID_SECTIONS, GRID_WORKS, SALON_GAP_INCHES, SECTIONS, STOOL_INCHES,
  pixelsPerInch, wallSize, type Artwork,
} from "./artworks";
import { createWheelNavigation } from "./gallery-input";
import { GalleryNavigator } from "./gallery-navigator";
import { SiteHeader } from "./site-header";

const LAST_SECTION = SECTIONS.length - 1;

// Laptops hang the work at physical scale ("scale") or show a grid ("editorial").
// Phones always show the grid ("editorial").
type Mode = "scale" | "editorial";

const label = ({ title, medium, width, height, year }: Artwork) =>
  [title, medium, width !== null && height !== null ? `${width} by ${height} inches` : null, year]
    .filter(Boolean).join(", ");

// Start loading the original before the focus view opens, including for keyboard and touch.
const warm = (artwork: Artwork) => { new Image().src = artwork.src; };

type Open = (artwork: Artwork, trigger: HTMLButtonElement) => void;

function GridArtwork({ artwork, index, eager, onOpen }: { artwork: Artwork; index: number; eager: boolean; onOpen: Open }) {
  return (
    <figure
      className="artwork"
      style={{
        "--gallery-entry-delay": `${Math.min(index, 12) * 35}ms`,
        "--artwork-aspect-ratio": artwork.pixels.width / artwork.pixels.height,
      } as CSSProperties}
    >
      <button
        className="editorial-artwork-trigger"
        type="button"
        aria-haspopup="dialog"
        aria-label={`Focus ${label(artwork)}`}
        onPointerEnter={() => warm(artwork)}
        onFocus={() => warm(artwork)}
        onClick={(event) => onOpen(artwork, event.currentTarget)}
      >
        <picture>
          <source srcSet={artwork.preview} />
          <img
            src={artwork.src}
            {...artwork.pixels}
            alt=""
            loading={eager ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : "auto"}
            decoding="async"
          />
        </picture>
      </button>
      <ArtworkCaption artwork={artwork} />
    </figure>
  );
}

// Laptops: each section under its name, every work in the same square cell,
// standing on the cell's lower edge. Captions show on hover.
// Phones: one justified grid of every work, uncropped; rows share a height.
function Grid({ laptop, onOpen }: { laptop: boolean; onOpen: Open }) {
  if (!laptop) {
    return (
      <div className="editorial-gallery justified-gallery">
        <div className="gallery-grid justified-gallery__grid">
          {GRID_WORKS.map((artwork, index) => (
            <GridArtwork key={artwork.src} artwork={artwork} index={index} eager={index < 6} onOpen={onOpen} />
          ))}
        </div>
      </div>
    );
  }
  let index = 0;
  return (
    <div className="editorial-gallery quiet-gallery">
      {GRID_SECTIONS.map((section) => (
        <section className="quiet-gallery__section" key={section.id} aria-labelledby={`grid-section-${section.id}`}>
          <h2 className="quiet-gallery__heading" id={`grid-section-${section.id}`}>
            {section.title} <span className="quiet-gallery__count">{section.works.length}</span>
          </h2>
          <div className="gallery-grid quiet-gallery__grid">
            {section.works.map((artwork) => {
              const position = index++;
              return <GridArtwork key={artwork.src} artwork={artwork} index={position} eager={position < 8} onOpen={onOpen} />;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

const KEY_STEPS: Record<string, (index: number) => number> = {
  ArrowRight: (index) => index + 1,
  PageDown: (index) => index + 1,
  ArrowLeft: (index) => index - 1,
  PageUp: (index) => index - 1,
  Home: () => 0,
  End: () => LAST_SECTION,
};

export function GalleryExplorer() {
  const experience = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [isLaptop, setIsLaptop] = useState(false);
  const [view, setView] = useState<"gallery" | "grid">("gallery");
  const [sectionIndex, setSectionIndex] = useState(0);
  const [scale, setScale] = useState(4);
  const [selected, setSelected] = useState<string | null>(null);
  const [focused, setFocused] = useState<Artwork | null>(null);
  const [closing, setClosing] = useState(false);

  const mode: Mode = isLaptop && view === "gallery" ? "scale" : "editorial";
  const onWall = mode === "scale";
  const section = SECTIONS[sectionIndex];
  const selectedArtwork = section.works.find((artwork) => artwork.src === selected);
  const toggleTo = view === "gallery" ? "grid" : "gallery";

  function goTo(next: number) {
    const index = Math.min(LAST_SECTION, Math.max(0, next));
    if (index === sectionIndex) return;
    if (gallery.current?.contains(document.activeElement)) gallery.current.focus({ preventScroll: true });
    setSectionIndex(index);
    setSelected(null);
  }

  const open: Open = (artwork, button) => {
    trigger.current = button;
    setFocused(artwork);
  };

  function close() {
    if (closing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setFocused(null);
    else setClosing(true);
  }

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      setFocused(null);
      setClosing(false);
    }, 140);
    return () => clearTimeout(timer);
  }, [closing]);

  // Move focus into the focus view, and back to the artwork that opened it.
  useEffect(() => {
    const target = focused ? closeButton.current : trigger.current;
    if (!target) return;
    if (!focused) trigger.current = null;
    const frame = requestAnimationFrame(() => target.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [focused]);

  useEffect(() => {
    if (!onWall && !focused) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [onWall, focused]);

  // Crossing the laptop breakpoint starts over on the first wall.
  useLayoutEffect(() => {
    const media = matchMedia("(min-width: 900px)");
    let frame = 0;
    setIsLaptop(media.matches);
    const change = (event: MediaQueryListEvent) => {
      setIsLaptop(event.matches);
      setView("gallery");
      setSectionIndex(0);
      setSelected(null);
      trigger.current = null;
      setFocused(null);
      setClosing(false);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => gallery.current?.focus({ preventScroll: true }));
    };
    media.addEventListener("change", change);
    return () => {
      media.removeEventListener("change", change);
      cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    if (!onWall) return;
    let frame = 0;
    const measure = () => setScale(pixelsPerInch(SECTIONS, innerWidth, innerHeight));
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    addEventListener("resize", resize);
    return () => {
      removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [onWall]);

  const wheel = useEffectEvent((event: WheelEvent, step: ReturnType<typeof createWheelNavigation>) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const direction = step(event, innerHeight);
    if (direction) goTo(sectionIndex + direction);
  });

  // The arrow keys walk the wall from anywhere on the page, not only once it
  // has focus; Escape there switches to the grid.
  const key = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target.isContentEditable || target.closest("input, textarea, select")) return;
    if (event.key === "Escape") {
      if (!gallery.current?.contains(target)) return;
      event.preventDefault();
      setView("grid");
      toggle.current?.focus({ preventScroll: true });
      return;
    }
    const step = KEY_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    goTo(step(sectionIndex));
  });

  useEffect(() => {
    if (!onWall || focused) return;
    const listener = (event: KeyboardEvent) => key(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [onWall, focused]);

  useEffect(() => {
    const element = experience.current;
    if (!onWall || focused || !element) return;
    const step = createWheelNavigation();
    const listener = (event: WheelEvent) => wheel(event, step);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [onWall, focused]);

  const inches = (value: number) => value * scale;

  return (
    <div ref={experience} className="gallery-experience" data-view={view} onClickCapture={() => setSelected(null)}>
      <SiteHeader
        currentPage="gallery"
        isInert={focused !== null}
        galleryControl={
          <button
            ref={toggle}
            className="gallery-mode-toggle"
            type="button"
            aria-controls="gallery"
            aria-label={`Switch to ${toggleTo} view`}
            onClick={() => {
              setView(toggleTo);
              setSectionIndex(0);
              setSelected(null);
              if (toggleTo === "gallery" && isLaptop) gallery.current?.focus({ preventScroll: true });
            }}
          >
            {toggleTo}
          </button>
        }
      />

      <h1 className="visually-hidden">Gallery</h1>
      <main
        id="gallery"
        ref={gallery}
        className={`gallery gallery--${mode}`}
        tabIndex={-1}
        inert={focused !== null}
        aria-hidden={focused ? true : undefined}
        aria-label={{
          scale: "Artworks shown at relative scale",
          editorial: isLaptop ? "Artwork grid" : "Artwork gallery",
        }[mode]}
        style={onWall ? { "--studio-stool-width": `${inches(STOOL_INCHES.width)}px` } as CSSProperties : undefined}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (onWall && touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          const start = touchStart.current;
          touchStart.current = null;
          if (!onWall || !start || !touch) return;
          const dx = touch.clientX - start.x;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(touch.clientY - start.y)) goTo(sectionIndex + (dx < 0 ? 1 : -1));
        }}
      >
        {onWall ? (
          <>
            <div className="gallery-architecture" aria-hidden="true">
              <div className="gallery-architecture__wall" />
              <div className="gallery-architecture__light" />
            </div>

            <div className="scale-gallery-track" style={{ transform: `translateX(${-sectionIndex * 100}%)` }}>
              {SECTIONS.map((wall, index) => (
                <section
                  className={`scale-gallery-room${wall.salon ? " scale-gallery-room--salon" : ""}`}
                  id={`gallery-section-${wall.id}`}
                  key={wall.id}
                  aria-label={`${wall.title}, section ${index + 1} of ${SECTIONS.length}`}
                  aria-hidden={index !== sectionIndex}
                  inert={index !== sectionIndex}
                >
                  <div className="scale-gallery-wall" style={{ gap: inches(wall.salon ? SALON_GAP_INCHES : GAP_INCHES) }}>
                    {wall.works.map((artwork) => (
                      <figure
                        className={`scale-artwork${selected === artwork.src ? " scale-artwork--selected" : ""}`}
                        key={artwork.src}
                      >
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          aria-label={`Focus ${label(artwork)}`}
                          style={{ width: inches(wallSize(artwork).width), height: inches(wallSize(artwork).height) }}
                          onFocus={() => warm(artwork)}
                          onPointerEnter={() => {
                            warm(artwork);
                            if (selected && selected !== artwork.src) setSelected(null);
                          }}
                          onClick={(event) => open(artwork, event.currentTarget)}
                        >
                          <img
                            src={artwork.scale}
                            alt=""
                            loading={Math.abs(index - sectionIndex) <= 1 ? "eager" : "lazy"}
                            fetchPriority={index === sectionIndex ? "high" : "low"}
                            decoding="async"
                          />
                        </button>
                        <figcaption className="scale-artwork-title" aria-hidden="true">
                          <span className="scale-artwork-title__name">{artwork.title}</span>
                          <span className="scale-artwork-title__details">{artworkDetails(artwork, false)}</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <figure
              className="scale-gallery-reference"
              style={{ width: inches(STOOL_INCHES.width), height: inches(STOOL_INCHES.height) }}
              role="img"
              aria-label="Studio stool"
            >
              <img
                src="/gallery/studio-stool-1x.webp"
                srcSet="/gallery/studio-stool-1x.webp 1x, /gallery/studio-stool-2x.webp 2x"
                width="128"
                height="216"
                alt=""
                decoding="async"
                draggable="false"
              />
            </figure>
          </>
        ) : (
          <Grid laptop={isLaptop} onOpen={open} />
        )}
      </main>

      {onWall && (
        <div inert={focused !== null} aria-hidden={focused ? true : undefined}>
          <GalleryNavigator
            sections={SECTIONS}
            sectionIndex={sectionIndex}
            selectedSource={selected}
            onSelect={(artwork, index) => {
              goTo(index);
              setSelected(artwork.src);
            }}
          />
        </div>
      )}

      {focused && (
        <section
          className={`focused-artwork-overlay${closing ? " focused-artwork-overlay--closing" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${focused.title} focused view`}
          onPointerDown={(event) => event.target === event.currentTarget && close()}
          onKeyDown={(event) => {
            if (event.key !== "Escape" && event.key !== "Tab") return;
            event.preventDefault();
            if (event.key === "Escape") close();
            else closeButton.current?.focus();
          }}
        >
          <button
            ref={closeButton}
            className="focused-artwork-close"
            type="button"
            aria-label="Close focused artwork"
            disabled={closing}
            onClick={close}
          >
            <span className="focused-artwork-close__word">close</span>
            <svg className="focused-artwork-close__mark" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <figure className="focused-artwork">
            <img
              className="focused-artwork-image"
              src={focused.src}
              {...focused.pixels}
              alt={`${focused.title} by Hannah Gao`}
              fetchPriority="high"
            />
            <ArtworkCaption artwork={focused} />
          </figure>
        </section>
      )}

      <p className="visually-hidden" aria-live="polite">
        {focused
          ? `${focused.title} focused. Press Escape to close.`
          : onWall
            ? `${selectedArtwork ? `${selectedArtwork.title}. ` : ""}${section.title}, section ${sectionIndex + 1} of ${SECTIONS.length}.`
            : isLaptop ? "Artwork grid opened." : "Gallery opened."}
      </p>
    </div>
  );
}
