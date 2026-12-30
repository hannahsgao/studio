"use client";

import {
  createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState,
  type CSSProperties, type ReactNode,
} from "react";
import { albums, type AlbumName } from "./albums";

type Selection = { album: AlbumName; pinned: boolean; zoom?: number } | null;

function useSelection() {
  const [active, setActive] = useState<Selection>(null);
  const [paused, setPaused] = useState(true);
  const timer = useRef<number | undefined>(undefined);

  function select(next: Selection, delay = 0) {
    window.clearTimeout(timer.current);
    if (delay) timer.current = window.setTimeout(() => setActive(next), delay);
    else setActive(next);
  }

  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (active?.zoom !== undefined) {
      select({ album: active.album, pinned: true });
      return;
    }
    if (active?.pinned) {
      document.querySelector<HTMLButtonElement>(".photo-row[data-pinned] .photo-trigger")?.focus({ preventScroll: true });
    }
    select(null);
  });

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(reduce.matches);
    sync();
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest(".photo-row[data-open]"))) select(null);
    };
    const dismiss = () => select(null);
    const controller = new AbortController();
    const { signal } = controller;
    reduce.addEventListener("change", sync, { signal });
    document.addEventListener("pointerdown", outside, { signal });
    document.addEventListener("keydown", escape, { signal });
    window.addEventListener("blur", dismiss, { signal });
    window.addEventListener("pagehide", dismiss, { signal });
    return () => {
      controller.abort();
      window.clearTimeout(timer.current);
    };
  }, []);

  return { active, select, paused, setPaused };
}

const Photos = createContext<ReturnType<typeof useSelection> | null>(null);

export function PhotoPreviews({ children }: { children: ReactNode }) {
  const selection = useSelection();
  return (
    <Photos.Provider value={selection}>
      <section className="about-copy" aria-label="About Hannah Gao">{children}</section>
    </Photos.Provider>
  );
}

// Anchor the fan to the words, keeping the full group within the viewport.
// Position relative to the list item so scrolling needs no animation loop.
function place(panel: HTMLElement, album: AlbumName, zoom?: number) {
  const row = panel.parentElement!;
  const line = row.getBoundingClientRect();
  const anchor = row.querySelector("a") ?? row.querySelector("button")!;
  const text = anchor.getBoundingClientRect();
  const viewport = document.documentElement.clientWidth;
  const above = line.top - 34;
  const below = window.innerHeight - line.bottom - 34;
  const layout = albums[album];
  const sketch = album === "sketchbook";
  const scale = Math.min((viewport - 36) / layout.width, Math.max(.85, Math.min(1.06, viewport / 1000)));
  let width = Math.round(layout.width * scale);
  let height = Math.round(layout.height * scale);
  if (zoom !== undefined) {
    const image = panel.querySelector<HTMLImageElement>(".photo-print:not([hidden]) img")!;
    const ratio = image.naturalWidth / image.naturalHeight || 1;
    const frame = sketch ? 0 : 10;
    const maxHeight = Math.min(sketch ? 224 : 340, Math.max(above, below));
    width = Math.min(viewport - 36, sketch ? 292 : 414, Math.round((maxHeight - frame) * ratio) + frame);
    height = Math.round((width - frame) / ratio) + frame;
  }
  const margin = width / 2 + 18;
  const center = Math.max(margin, Math.min(viewport - margin, text.left + text.width / 2));
  panel.style.setProperty("--center", Math.round(center - line.left) + "px");
  panel.style.setProperty("--width", width + "px");
  panel.style.setProperty("--height", height + "px");
  panel.toggleAttribute("data-below", above < height && below > above);
}

type RowProps = {
  album: AlbumName;
  children: string;
  year?: string;
  prefix?: string;
  suffix?: string;
  link?: string;
  label?: string;
};

export function PhotoRow({ album, children, year, prefix, suffix, link, label }: RowProps) {
  const eventTitle = year && `${children} ${year}`;
  const { active, select, paused, setPaused } = useContext(Photos)!;
  const trigger = useRef<HTMLButtonElement>(null);
  // Keep the fan mounted once approached so closing can still animate, but
  // don't fetch a whole album merely because its invisible box is in view.
  const [primed, setPrimed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const open = active?.album === album;
  const pinned = open && active.pinned;
  const zoom = open ? active.zoom : undefined;
  const layout = albums[album];
  const folder = album === "art" ? "/artwork/grid/" : "/about/previews/";
  const clips = album === "guitar" || album === "poke";

  useLayoutEffect(() => {
    if (!open) return;
    const element = panel.current!;
    const position = () => place(element, album, zoom);
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [album, open, zoom]);

  function close() {
    trigger.current?.focus({ preventScroll: true });
    select(null);
  }

  return (
    <li
      className="photo-row"
      data-album={album}
      data-open={open || undefined}
      data-pinned={pinned || undefined}
      onPointerEnter={event => {
        if (event.pointerType === "mouse" && !event.buttons && !active?.pinned) {
          setPrimed(true);
          select({ album, pinned: false }, 38);
        }
      }}
      onPointerLeave={event => {
        if (event.pointerType === "mouse" && !active?.pinned) select(null, 66);
      }}
      onFocus={event => {
        if (event.target.matches(":focus-visible") && !active?.pinned) {
          setPrimed(true);
          select({ album, pinned: false });
        }
      }}
      onBlur={event => {
        if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) select(null);
      }}
    >
      {prefix}
      <button
        ref={trigger}
        type="button"
        className="photo-trigger"
        aria-label={link ? `${children} ${label} — preview photos` : eventTitle}
        aria-expanded={pinned}
        aria-controls={`photos-${album}`}
        onPointerDown={() => setPrimed(true)}
        onClick={() => {
          setPrimed(true);
          select(pinned ? null : { album, pinned: true });
        }}
      >{children}{year && <span className="event-year"> {year}</span>}</button>
      {link && <> <a href={link}>{label}</a></>}
      {suffix}
      <div
        id={`photos-${album}`}
        ref={panel}
        className="photo-fan"
        role="group"
        hidden={!primed && !open}
        aria-label={`${label || eventTitle || children} previews`}
        inert={!pinned}
        data-large={zoom !== undefined || undefined}
      >
        {layout.prints.map(([file, description, x, y, width, height, angle, layer, crop], i) => (
          <div
            key={file}
            className="photo-print"
            hidden={zoom !== undefined && zoom !== i}
            style={{
              left: zoom === undefined ? 100 * x / layout.width + "%" : 0,
              top: zoom === undefined ? 100 * y / layout.height + "%" : 0,
              width: zoom === undefined ? 100 * width / layout.width + "%" : "100%",
              height: zoom === undefined ? 100 * height / layout.height + "%" : "100%",
              "--angle": angle + "deg", "--layer": layer, "--crop": (crop ?? 50) + "%",
              "--fold": (layout.width / 2 - x - width / 2) * .36 + "px", "--delay": i * 8 + "ms",
            } as CSSProperties}
          >
            <button
              type="button"
              aria-label={zoom === undefined ? "Enlarge " + description : "Return to photos"}
              onClick={() => select({ album, pinned: true, zoom: zoom === undefined ? i : undefined })}
            >
              <img
                src={folder + file + ".webp"}
                alt={description}
                loading="lazy"
                decoding="async"
                fetchPriority="low"
                draggable={false}
                onLoad={() => { if (zoom === i && panel.current) place(panel.current, album, zoom); }}
              />
              {clips && open && !paused && (zoom === undefined || zoom === i) &&
                <img src={folder + file + "-motion.webp"} alt="" draggable={false} decoding="async" />}
            </button>
          </div>
        ))}
        {pinned && (
          <div className="photo-tools">
            {clips && (
              <button type="button" aria-label={paused ? "Play clips" : "Pause clips"} onClick={() => setPaused(!paused)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d={paused ? "M6 4l10 6-10 6Z" : "M7 4v12M13 4v12"} /></svg>
              </button>
            )}
            <button type="button" aria-label="Close photos" onClick={close}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
