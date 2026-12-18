"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { Artwork } from "../artworks";
import type { GallerySection } from "../gallery-sections";
import { SiteHeader } from "../site-header";

type Exhibit = {
  id: string;
  title: string;
  artworks: Artwork[];
  layout: "single" | "triptych" | "salon";
  preview: Artwork;
  section: string;
};

type FocusedArtwork = { sceneIndex: number; artwork: Artwork };

const workId = (artwork: Artwork) =>
  `work-${artwork.src.split("/").pop()?.replace(/\.jpg$/, "").replace(/[^a-zA-Z0-9-]/g, "-").toLowerCase()}`;

function makeExhibits(sections: GallerySection[]): Exhibit[] {
  return sections.flatMap<Exhibit>((section) => {
    if (section.id === "dontlook" || section.isSalon) {
      const previewSource = section.isSalon ? "/artwork/gotcha.jpg" : "/artwork/DONTLOOKATME.jpg";
      return [{
        id: section.id,
        title: section.id === "dontlook" ? "DONTLOOK" : section.title,
        artworks: section.artworks,
        layout: section.isSalon ? "salon" : "triptych",
        preview: section.artworks.find((artwork) => artwork.src === previewSource) ?? section.artworks[0],
        section: section.id,
      }];
    }
    return section.artworks.map((artwork) => ({
      id: workId(artwork),
      title: artwork.title,
      artworks: [artwork],
      layout: "single" as const,
      preview: artwork,
      section: section.id,
    }));
  });
}

function previewSource(artwork: Artwork) {
  return artwork.scaleSrc ?? artwork.src;
}

function ExhibitCaption({ artwork }: { artwork: Artwork }) {
  const medium = artwork.medium
    ? artwork.medium[0] + artwork.medium.slice(1).toLowerCase()
    : null;
  const info = [
    medium,
    artwork.width !== null && artwork.height !== null
      ? `${artwork.width} × ${artwork.height} in`
      : null,
  ].filter(Boolean).join(" · ");

  return (
    <figcaption className="exhibit-caption">
      <h2>{artwork.title}</h2>
      <span className="exhibit-caption-date">{artwork.year}</span>
      {info && <p>{info}</p>}
    </figcaption>
  );
}

function ArtworkFigure({ artwork }: { artwork: Artwork }) {
  return (
    <figure className="exhibit-figure">
      <img src={artwork.src} alt={`${artwork.title} by Hannah Gao`} loading="lazy" decoding="async" />
      <ExhibitCaption artwork={artwork} />
    </figure>
  );
}

export function Exhibition({ sections }: { sections: GallerySection[] }) {
  const exhibits = useMemo(() => makeExhibits(sections), [sections]);
  const viewport = useRef<HTMLDivElement>(null);
  const sceneNodes = useRef<(HTMLElement | null)[]>([]);
  const railNodes = useRef<(HTMLAnchorElement | null)[]>([]);
  const groupTriggers = useRef(new Map<string, HTMLButtonElement>());
  const returnToGrid = useRef<{ source: string; scrollTop: number } | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const animationFrame = useRef(0);
  const previewDismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pointerIndex, setPointerIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [focused, setFocused] = useState<FocusedArtwork | null>(null);
  const [previewY, setPreviewY] = useState(0);
  const previewIndex = pointerIndex ?? focusIndex;

  function cancelPreviewDismiss() {
    if (previewDismissTimer.current !== null) {
      clearTimeout(previewDismissTimer.current);
      previewDismissTimer.current = null;
    }
  }

  function dismissPreview() {
    cancelPreviewDismiss();
    setPointerIndex(null);
    setFocusIndex(null);
  }

  function leaveIndex() {
    cancelPreviewDismiss();
    previewDismissTimer.current = setTimeout(() => {
      setPointerIndex(null);
      previewDismissTimer.current = null;
    }, 120);
  }

  function showPreview(index: number, mode: "pointer" | "focus") {
    cancelPreviewDismiss();
    const bounds = railNodes.current[index]?.getBoundingClientRect();
    if (bounds) setPreviewY(bounds.top + bounds.height / 2);
    if (mode === "pointer") setPointerIndex(index);
    else {
      setPointerIndex(null);
      setFocusIndex(index);
    }
  }

  function sceneScrollTop(index: number) {
    // The first scene shares the opening viewport with the site header.
    return index === 0 ? 0 : sceneNodes.current[index]?.offsetTop ?? 0;
  }

  function goToExhibit(index: number, updateHash = true, instant = false) {
    const exhibit = exhibits[index];
    const scrollArea = viewport.current;
    const scene = sceneNodes.current[index];
    if (!exhibit || !scrollArea || !scene) return;
    dismissPreview();
    returnToGrid.current = null;
    setFocused(null);
    setActiveIndex(index);
    const top = sceneScrollTop(index);
    const distance = Math.abs(top - scrollArea.scrollTop);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollArea.scrollTo({
      top,
      behavior: instant || reduceMotion || distance > scrollArea.clientHeight * 1.5 ? "instant" : "smooth",
    });
    if (updateHash) window.history.replaceState(null, "", `#${exhibit.id}`);
  }

  function openFocus(sceneIndex: number, artwork: Artwork) {
    dismissPreview();
    returnToGrid.current = { source: artwork.src, scrollTop: viewport.current?.scrollTop ?? 0 };
    setFocused({ sceneIndex, artwork });
    window.history.replaceState(null, "", `#${workId(artwork)}`);
  }

  function closeFocus() {
    if (!focused) return;
    returnToGrid.current ??= { source: focused.artwork.src, scrollTop: sceneScrollTop(focused.sceneIndex) };
    window.history.replaceState(null, "", `#${exhibits[focused.sceneIndex].id}`);
    setFocused(null);
  }

  function readScrollPosition() {
    cancelAnimationFrame(animationFrame.current);
    animationFrame.current = requestAnimationFrame(() => {
      const scrollArea = viewport.current;
      if (!scrollArea) return;
      let nearest = 0;
      let closest = Infinity;
      sceneNodes.current.forEach((scene, index) => {
        if (!scene) return;
        const distance = Math.abs(sceneScrollTop(index) - scrollArea.scrollTop);
        if (distance < closest) {
          nearest = index;
          closest = distance;
        }
      });
      setActiveIndex(nearest);
      if (focused && focused.sceneIndex !== nearest) {
        returnToGrid.current = null;
        setFocused(null);
      }
    });
  }

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    const sceneIndex = exhibits.findIndex((exhibit) =>
      exhibit.id === hash || exhibit.artworks.some((artwork) => workId(artwork) === hash),
    );
    if (sceneIndex >= 0) {
      goToExhibit(sceneIndex, false, true);
      const exhibit = exhibits[sceneIndex];
      const artwork = exhibit.artworks.find((work) => workId(work) === hash);
      if (artwork && exhibit.layout !== "single") setFocused({ sceneIndex, artwork });
    }
    return () => {
      cancelAnimationFrame(animationFrame.current);
      cancelPreviewDismiss();
    };
    // The hash is read once when the exhibition opens.
  }, []);

  useLayoutEffect(() => {
    if (focused) {
      viewport.current?.scrollTo({ top: sceneScrollTop(focused.sceneIndex), behavior: "instant" });
      closeButton.current?.focus({ preventScroll: true });
    } else if (returnToGrid.current) {
      const { source, scrollTop } = returnToGrid.current;
      returnToGrid.current = null;
      viewport.current?.scrollTo({ top: scrollTop, behavior: "instant" });
      groupTriggers.current.get(source)?.focus({ preventScroll: true });
    }
  }, [focused]);

  function onGalleryKeyDown(event: KeyboardEvent<HTMLElement>) {
    let target: number | undefined;
    if (event.key === "ArrowDown" || event.key === "PageDown") target = Math.min(activeIndex + 1, exhibits.length - 1);
    if (event.key === "ArrowUp" || event.key === "PageUp") target = Math.max(activeIndex - 1, 0);
    if (event.key === "Home") target = 0;
    if (event.key === "End") target = exhibits.length - 1;
    if (target !== undefined) {
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      goToExhibit(target);
    }
  }

  return (
    <div className="exhibition" ref={viewport} onScroll={readScrollPosition} onKeyDown={(event) => {
      if (event.key === "Escape") {
        dismissPreview();
        closeFocus();
      }
    }}>
      <a className="exhibit-skip" href="#exhibition-scroll">Skip to paintings</a>
      <SiteHeader currentPage="gallery" galleryControl={<a className="route-link" href="/gallery">gallery</a>} />
      <main
        className="exhibition-scroll"
        id="exhibition-scroll"
        aria-label="Painting exhibition"
        tabIndex={0}
        onWheel={dismissPreview}
        onTouchStart={dismissPreview}
        onKeyDown={onGalleryKeyDown}
      >
        <h1 className="visually-hidden">Paintings by Hannah Gao</h1>
        {exhibits.map((exhibit, index) => {
          const isFocused = focused?.sceneIndex === index;
          return (
            <section
              className={`exhibit-scene exhibit-scene--${exhibit.layout}${isFocused ? " exhibit-scene--focused" : ""}`}
              id={exhibit.id}
              aria-label={exhibit.title}
              key={exhibit.id}
              ref={(node) => { sceneNodes.current[index] = node; }}
            >
              {exhibit.layout === "single" ? (
                <ArtworkFigure artwork={exhibit.artworks[0]} />
              ) : (
                <div className={`exhibit-group exhibit-group--${exhibit.layout}`}>
                  {exhibit.artworks.map((artwork, artworkIndex) => (
                    <figure className="exhibit-group-work" hidden={isFocused && focused.artwork.src !== artwork.src} id={workId(artwork)} key={artwork.src}>
                      <button
                        type="button"
                        aria-label={`${isFocused ? "Return from" : "Focus"} ${artwork.title}`}
                        aria-expanded={isFocused && focused?.artwork.src === artwork.src}
                        onClick={() => isFocused ? closeFocus() : openFocus(index, artwork)}
                        ref={(node) => {
                          if (node) groupTriggers.current.set(artwork.src, node);
                          else groupTriggers.current.delete(artwork.src);
                        }}
                      >
                        <img
                          src={artwork.src}
                          alt={`${artwork.title} by Hannah Gao`}
                          loading={index === 0 ? "eager" : "lazy"}
                          fetchPriority={index === 0 && artworkIndex === 2 ? "high" : "auto"}
                          decoding="async"
                        />
                      </button>
                      <ExhibitCaption artwork={artwork} />
                    </figure>
                  ))}
                </div>
              )}
              {isFocused && (
                <button className="exhibit-close" type="button" aria-label="Close focused painting" ref={closeButton} onClick={closeFocus}>
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </section>
          );
        })}
      </main>

      <nav
        className="exhibit-index"
        aria-label="Painting index"
        onPointerEnter={cancelPreviewDismiss}
        onPointerLeave={leaveIndex}
        onPointerMove={(event) => {
          if (event.pointerType === "touch") return;
          let nearest = 0;
          let closest = Infinity;
          railNodes.current.forEach((node, index) => {
            if (!node) return;
            const bounds = node.getBoundingClientRect();
            const distance = Math.abs(event.clientY - (bounds.top + bounds.height / 2));
            if (distance < closest) {
              nearest = index;
              closest = distance;
            }
          });
          if (pointerIndex !== nearest) showPreview(nearest, "pointer");
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusIndex(null);
        }}
        onKeyDown={(event) => {
          const current = railNodes.current.indexOf(document.activeElement as HTMLAnchorElement);
          let target: number | undefined;
          if (event.key === "ArrowDown") target = Math.min(current + 1, exhibits.length - 1);
          if (event.key === "ArrowUp") target = Math.max(current - 1, 0);
          if (event.key === "Home") target = 0;
          if (event.key === "End") target = exhibits.length - 1;
          if (target !== undefined) {
            event.preventDefault();
            railNodes.current[target]?.focus();
          }
        }}
      >
        {exhibits.map((exhibit, index) => (
          <a
            className={`exhibit-tick${index > 0 && exhibit.section !== exhibits[index - 1].section ? " exhibit-tick--section" : ""}`}
            href={`#${exhibit.id}`}
            key={exhibit.id}
            aria-label={exhibit.title}
            aria-current={index === activeIndex ? "location" : undefined}
            data-previewing={previewIndex === index || undefined}
            ref={(node) => { railNodes.current[index] = node; }}
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch") showPreview(index, "pointer");
            }}
            onFocus={() => showPreview(index, "focus")}
            onClick={(event) => { event.preventDefault(); goToExhibit(index); }}
          >
            <span />
          </a>
        ))}
      </nav>

      <div
        className={`exhibit-preview${previewIndex !== null ? " is-visible" : ""}`}
        style={{ "--preview-y": `${previewY}px` } as CSSProperties}
        aria-hidden="true"
      >
        {exhibits.map((exhibit, index) => (
          <figure className={`exhibit-preview-card${previewIndex === index ? " is-selected" : ""}`} key={exhibit.id}>
            <img src={previewSource(exhibit.preview)} alt="" loading="eager" decoding="async" />
            <figcaption className="exhibit-preview-caption">
              <p>{exhibit.title}</p>
              {exhibit.layout !== "salon" && <span>{exhibit.preview.year}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {exhibits[activeIndex]?.title}
      </p>
    </div>
  );
}
