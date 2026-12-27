"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const art = {
  eva: ["evangelion-keyboard", "my evangelion keyboard"],
  palette: ["paint-palette", "my oil painting palette"],
  brushes: ["brush-mug", "my other mug is full of paintbrushes"],
  guitar: ["white-electric", "my ibanez. my art was on polyphia’s discord banner iykyk"],
  acoustic: ["taylor-acoustic", "my taylor acoustic"],
  hat: ["pumpkin-hat-cat", "boots in a pumpkin hat i crocheted"],
  mudkip: ["crochet-mudkip", "a mudkip i crocheted in high school"],
  mug: ["painted-cat-mug", "a little cat mug i painted"],
};

type StickerId = keyof typeof art;
const groups = {
  typing: ["eva"],
  oils: ["palette", "brushes"],
  strings: ["guitar", "acoustic"],
  yarn: ["hat", "mudkip"],
  ceramic: ["mug"],
} satisfies Record<string, StickerId[]>;

const tapLayout = "(width < 900px), (height < 480px), (hover: none)";

// Center in viewport coordinates. Leave the flow space for each sticker intact
// so dragging it never moves the surrounding text.
function move(button: HTMLButtonElement, x: number, y: number) {
  const frame = button.closest(".about-copy")!.getBoundingClientRect();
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

function Sticker({ id, cycle }: { id: StickerId; cycle?: () => void }) {
  const [file, label] = art[id];
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const reset = () => ref.current?.style.removeProperty("translate");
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
  }

  return (
    <button
      type="button"
      ref={ref}
      className={`sticker ${id}`}
      aria-label={label}
      aria-controls="note"
      aria-expanded={false}
      aria-description="Drag or use the arrow keys to move. Double-click or press Enter to reset."
      onPointerDown={grab}
      onPointerMove={(event) => {
        if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
          move(event.currentTarget, event.clientX - drag.current.x, event.clientY - drag.current.y);
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={nudge}
      onClick={(event) => {
        if (event.detail === 0 || event.detail === 2) event.currentTarget.style.removeProperty("translate");
        if (matchMedia(tapLayout).matches) cycle?.();
      }}
    >
      <img data-sticker={id} src={`/about/${file}.webp`} alt="" draggable={false} loading="lazy" />
    </button>
  );
}

export function Stickers({ group }: { group: keyof typeof groups }) {
  const [flipped, setFlipped] = useState(false);
  const ids = groups[group];
  const cycle = ids.length > 1 ? () => setFlipped((old) => !old) : undefined;
  return (
    <div className={`cutouts ${group}`} data-flipped={flipped}>
      {ids.map((id) => <Sticker key={id} id={id} cycle={cycle} />)}
    </div>
  );
}
