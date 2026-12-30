"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const art = [
  ["palette", "paint-palette", "old palette"],
  ["brushes", "brush-mug", "brush mug"],
  ["mug", "painted-cat-mug", "adrianne lenker cat mug"],
  ["guitar", "white-electric", "my steve vai ibanez"],
  ["acoustic", "taylor-acoustic", "my lovely taylor"],
  ["magikarp", "crochet-magikarp-hat", "crochet magikarp hat"],
  ["mudkip", "crochet-mudkip", "crochet mudkip"],
  ["hat", "pumpkin-hat-cat", "boots in a pumpkin hat"],
  ["eva", "evangelion-keyboard", "evangelion keeb"],
] as const;

const tapLayout = "(width < 900px), (height < 480px), (hover: none)";

// Center in viewport coordinates. Leave the flow space for each sticker intact
// so dragging it never moves the surrounding text.
function move(button: HTMLButtonElement, x: number, y: number) {
  const frame = button.closest(".about-content")!.getBoundingClientRect();
  const origin = button.parentElement!.getBoundingClientRect();
  const w = button.offsetWidth / 2;
  const h = button.offsetHeight / 2;
  const margin = button.querySelector("img")!.getBoundingClientRect().width / 2 + 6;
  const cx = Math.max(margin, Math.min(x, document.documentElement.clientWidth - margin));
  const cy = Math.max(frame.top - 40 + h, Math.min(y, frame.bottom + 18 - h));
  const dx = cx - origin.left - button.offsetLeft - w;
  const dy = cy - origin.top - button.offsetTop - h;
  button.style.translate = `${dx}px ${dy}px`;
}

export function Stickers() {
  const row = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  function reset() {
    row.current?.querySelectorAll<HTMLButtonElement>(".sticker").forEach(button => {
      button.style.removeProperty("translate");
    });
    setMoved(false);
  }

  useEffect(() => {
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  function grab(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === "touch" || matchMedia(tapLayout).matches) return;
    const button = event.currentTarget;
    const box = button.getBoundingClientRect();
    button.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  }

  function nudge(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 20 : 5;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    move(event.currentTarget, box.left + box.width / 2 + dx, box.top + box.height / 2 + dy);
    setMoved(true);
  }

  function slide(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    move(event.currentTarget, event.clientX - drag.current.x, event.clientY - drag.current.y);
    setMoved(true);
  }

  return (
    <div className="studio-row" role="group" aria-label="Studio stickers" ref={row}>
      {art.map(([id, file, label]) => (
        <button
          key={id}
          type="button"
          className={`sticker ${id}`}
          aria-label={label}
          aria-controls="note"
          aria-expanded={false}
          aria-description="Drag or use the arrow keys to move. Double-click or press Enter to reset."
          onPointerDown={grab}
          onPointerMove={slide}
          onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={nudge}
          onClick={(event) => {
            if (event.detail !== 0 && event.detail !== 2) return;
            event.currentTarget.style.removeProperty("translate");
            setMoved(Array.from(row.current!.querySelectorAll<HTMLButtonElement>(".sticker")).some(b => b.style.translate));
          }}
        >
          <img data-sticker={id} src={`/about/${file}.webp`} alt="" draggable={false} loading="lazy" />
        </button>
      ))}
      <a className="favorites-folder" href="/favorites" draggable={false}>
        <img src="/about/favorites/sargent.webp" alt="" loading="lazy" />
        <img src="/about/favorites/hozier.webp" alt="" loading="lazy" />
        <img src="/about/favorites/irises.webp" alt="" loading="lazy" />
        <span id="favorites">favorites</span>
      </a>
      {moved && <button type="button" className="reset-stickers" onClick={reset}>reset stickers</button>}
    </div>
  );
}
