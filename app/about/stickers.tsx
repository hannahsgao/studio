"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

const labels = {
  "crochet-mudkip": "Crocheted Mudkip",
  "painted-cat-mug": "Painted cat mug",
  "pumpkin-hat-cat": "Boots in a pumpkin hat",
  "white-electric": "White electric guitar",
  "taylor-acoustic": "Taylor acoustic guitar",
  "evangelion-keyboard": "Evangelion keyboard",
  "brush-mug": "Paintbrushes",
  "paint-palette": "Glass palette",
};

type Sticker = keyof typeof labels;
type Pose = [sticker: Sticker, x: number, y: number, height: number, tilt: number];

// Each spread is back to front. Keep the same keyed images when cycling a stack.
const stacks = {
  favorites: [
    [["crochet-mudkip", -23, 1, 54, -14], ["painted-cat-mug", 16, -7, 45, 13], ["pumpkin-hat-cat", 4, 9, 55, 6]],
    [["painted-cat-mug", -22, -3, 40, -14], ["pumpkin-hat-cat", 20, 1, 54, 13], ["crochet-mudkip", -2, 6, 58, 5]],
    [["pumpkin-hat-cat", -22, -2, 48, -12], ["crochet-mudkip", 20, -6, 51, 10], ["painted-cat-mug", 1, 9, 48, -7]],
  ],
  music: [
    [["white-electric", -21, -2, 90, -11], ["evangelion-keyboard", -3, 11, 33, -12], ["taylor-acoustic", 16, 2, 85, 17]],
    [["white-electric", -9, -2, 82, -14], ["taylor-acoustic", 9, 0, 84, 14], ["evangelion-keyboard", 0, 8, 34, -14]],
    [["evangelion-keyboard", 0, 1, 31, 9], ["taylor-acoustic", 10, 0, 86, 15], ["white-electric", -8, -1, 97, -16]],
  ],
  painting: [
    [["brush-mug", 12, -7, 61, 8], ["paint-palette", -8, 10, 39, -10]],
    [["paint-palette", -6, 6, 39, -12], ["brush-mug", 10, -2, 64, 11]],
  ],
} satisfies Record<string, Pose[][]>;

export function StickerStack({ group }: { group: keyof typeof stacks }) {
  const [index, setIndex] = useState(0);
  const poses = stacks[group][index];
  const front = poses[poses.length - 1][0];
  return (
    <button
      type="button"
      className={`sticker-stack sticker-stack--${group}`}
      aria-label={`${labels[front]}. Show next ${group} sticker`}
      onClick={() => setIndex((i) => (i + 1) % stacks[group].length)}
    >
      {poses.map(([id, x, y, height, tilt]) => (
        <img
          key={id}
          alt=""
          src={`/about/${id}.webp`}
          draggable={false}
          loading="lazy"
          style={{
            height: `calc(var(--unit) * ${height})`,
            transform: `translate(calc(-50% + var(--unit) * ${x}), calc(-50% + var(--unit) * ${y})) rotate(${tilt}deg)`,
          }}
        />
      ))}
    </button>
  );
}

// Horizontal offsets are from the left edge of the bio, vertical positions
// are percentages so the arrangement follows the height of the copy.
const positions: Pose[] = [
  ["crochet-mudkip", -65, 9, 71, -12],
  ["painted-cat-mug", 186, -0.5, 42, 12],
  ["evangelion-keyboard", 586, 19.3, 41, 10],
  ["white-electric", -101, 61, 129, -17],
  ["taylor-acoustic", -45, 64, 116, 13],
  ["brush-mug", 361, 49, 69, 11],
  ["paint-palette", 307, 56.5, 45, -10],
  ["pumpkin-hat-cat", 504, 90, 69, 13],
];

function DraggableSticker({ pose }: { pose: Pose }) {
  const [id, x, y, height, tilt] = pose;
  const drag = useRef<{ x: number; y: number } | null>(null);

  function move(button: HTMLButtonElement, left: number, top: number) {
    const frame = button.parentElement!.getBoundingClientRect();
    const width = button.offsetWidth;
    const angle = Math.abs(tilt) * Math.PI / 180;
    const halfWidth = (width * Math.cos(angle) + height * Math.sin(angle)) / 2;
    const margin = halfWidth + 6;
    const right = Math.min(frame.width, document.documentElement.clientWidth - frame.left - margin);
    button.style.left = Math.max(margin - frame.left, Math.min(left, right)) + "px";
    button.style.top = Math.max(height / 2 - 40, Math.min(top, frame.height - height / 2 + 18)) + "px";
  }

  function grab(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget;
    button.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX - button.offsetLeft, y: event.clientY - button.offsetTop };
  }

  function nudge(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 20 : 5;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const button = event.currentTarget;
    move(button, button.offsetLeft + dx, button.offsetTop + dy);
  }

  return (
    <button
      type="button"
      className="about-sticker"
      aria-label={labels[id]}
      aria-describedby="sticker-instructions"
      title={`${labels[id]} · drag to move, double-click to reset`}
      style={{ "--x": x + "px", "--y": y + "%", "--tilt": tilt + "deg" } as CSSProperties}
      onPointerDown={grab}
      onPointerMove={(event) => {
        if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
          move(event.currentTarget, event.clientX - drag.current.x, event.clientY - drag.current.y);
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={nudge}
      onClick={(event) => {
        if (event.detail === 0 || event.detail === 2) {
          event.currentTarget.style.removeProperty("left");
          event.currentTarget.style.removeProperty("top");
        }
      }}
    >
      <img src={`/about/${id}.webp`} alt="" height={height} draggable={false} loading="lazy" />
    </button>
  );
}

export function DesktopStickers() {
  return (
    <div className="desktop-stickers" role="group" aria-label="Hobbies">
      <span id="sticker-instructions" className="visually-hidden">
        Drag or use the arrow keys to move. Double-click or press Enter to reset.
      </span>
      {positions.map((pose) => <DraggableSticker key={pose[0]} pose={pose} />)}
    </div>
  );
}
