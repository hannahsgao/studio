// Touch events stay in the document where the contact began, so both the white
// margin and the embedded reader use this same one-finger dismissal.
export function swipeToShelf(doc: Document, close: () => void) {
  const host = doc.defaultView?.frameElement?.closest<HTMLElement>(".book-frame-host--library")
    ?? doc.querySelector<HTMLElement>(".book-frame-host--library");
  const controller = new AbortController();
  const options = { capture: true, passive: false, signal: controller.signal };
  let drag: { touch: Touch; time: number; pulling: boolean } | null = null;

  function reset() {
    drag = null;
    host?.removeAttribute("data-pulling");
    host?.style.removeProperty("--pull-down");
  }
  doc.addEventListener("touchstart", event => {
    reset();
    const target = event.target as Element;
    if (event.touches.length !== 1 || doc.querySelector("dialog[open]") ||
        target.closest("a, input, select, textarea, .rail, button:not(.leaf)")) return;
    drag = { touch: event.touches[0], time: event.timeStamp, pulling: false };
  }, { ...options, passive: true });
  doc.addEventListener("touchmove", event => {
    if (!drag || event.touches.length !== 1) return;
    const point = event.touches[0];
    const dx = Math.abs(point.screenX - drag.touch.screenX);
    const dy = point.screenY - drag.touch.screenY;
    if (!drag.pulling) {
      if (Math.max(dx, Math.abs(dy)) < 8) return;
      if (dy < dx * 1.25 || dy <= 0) { reset(); return; }
      // Release the reader's existing page-turn press before taking the drag.
      // This also prevents a short, abandoned pull from becoming a tap to zoom.
      const held = drag;
      drag = null;
      (held.touch.target as Element).closest(".book-frame")?.dispatchEvent(new Event("touchcancel"));
      drag = held;
      drag.pulling = true;
      host?.setAttribute("data-pulling", "");
    }
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    host?.style.setProperty("--pull-down", Math.max(0, Math.min(dy * .4, 68)) + "px");
  }, options);
  doc.addEventListener("touchend", event => {
    if (!drag?.pulling) { reset(); return; }
    const end = event.changedTouches[0];
    const dy = end.screenY - drag.touch.screenY;
    const dx = Math.abs(end.screenX - drag.touch.screenX);
    const speed = dy / Math.max(1, event.timeStamp - drag.time);
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (dy > dx * 1.2 && (dy >= 64 || (dy >= 36 && speed > .45))) close();
    reset();
  }, options);
  doc.addEventListener("touchcancel", reset, options);
  return () => { controller.abort(); reset(); };
}

type Wheel = Pick<WheelEvent, "timeStamp" | "deltaX" | "deltaY" | "deltaMode"> & { view?: Window | null };

const GESTURE_GAP = 150; // ms without events that ends a gesture
const ISOLATED = 45;     // ms: trackpads stream at 60 Hz; a mouse notch stands alone
const NOTCH_WAIT = 40;   // ms to wait for a follow-up before calling an event a notch
const TRAVEL = 24;       // px of trackpad travel that turns a page
const QUEUE = 3;         // turns that may wait for the one being drawn

// Turns wheel input into whole page turns, one per intent:
// - a mouse notch (or a line/page tick) turns one spread;
// - a trackpad stroke turns one spread once it travels TRAVEL px, and its
//   coasting momentum never turns another;
// - a new stroke that starts while the last one still coasts turns another,
//   recognized by its deltas rising again from the decaying tail;
// - turns asked for during a turn's animation wait their turn.
// `turn` returns false while the reader is busy, and the turn is retried.
export function createWheelTurns(turn: (direction: 1 | -1) => boolean) {
  let last = -Infinity;
  let streamed = -Infinity;
  let axis: "deltaX" | "deltaY" = "deltaY";
  let direction = 0;
  let travel = 0;
  let turned = 0;
  let pushing = true;
  let peak = 0;
  let trough = Infinity;
  let rises = 0;
  let notch: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let queue: (1 | -1)[] = [];

  function drain() {
    clearTimeout(retry);
    if (queue.length && turn(queue[0])) queue.shift();
    if (queue.length) retry = setTimeout(drain, 90);
  }
  function request(sign: 1 | -1) {
    turned = sign;
    if (queue.length && queue[queue.length - 1] !== sign) queue = [];
    if (queue.length < QUEUE) queue.push(sign);
    drain();
  }

  function wheel(event: Wheel) {
    const time = event.timeStamp + (event.view?.performance?.timeOrigin ?? 0);
    const gap = time - last;
    if (gap > GESTURE_GAP) {
      axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "deltaX" : "deltaY";
      direction = travel = turned = 0;
    }
    last = time;
    const delta = event[axis];
    if (!delta) return;
    const sign = delta > 0 ? 1 : -1;
    if (event.deltaMode !== 0) { request(sign); return; }

    // Anything that follows within ISOLATED ms makes the last event a stroke.
    clearTimeout(notch);
    notch = undefined;
    const isolated = gap > ISOLATED;
    if (!isolated) streamed = time;

    const size = Math.abs(delta);
    let pushedAgain = false;
    if (sign !== direction) {
      direction = sign;
      travel = 0;
      pushing = true;
      peak = 0;
    }
    travel += size;
    if (pushing) {
      peak = Math.max(peak, size);
      if (size < peak * 0.7) { pushing = false; trough = size; rises = 0; }
    } else if (size <= trough) {
      trough = size;
      rises = 0;
    } else if (size >= trough * 1.5 + 2 && ++rises >= 2) {
      pushing = true;
      peak = size;
      pushedAgain = true;
    }

    if (isolated) {
      // A stroke's sparse momentum tail can look isolated too, so only events
      // away from any stroke count as notches.
      if (time - streamed > 400) notch = setTimeout(() => { notch = undefined; request(sign); }, NOTCH_WAIT);
      return;
    }
    if (turned !== sign ? travel >= TRAVEL : pushedAgain) request(sign);
  }

  function stop() {
    clearTimeout(notch);
    clearTimeout(retry);
    queue = [];
  }
  return { wheel, stop };
}

// Wheel and trackpad scrolling over a sketchbook turns its pages through the
// reader's ordinary page turn. Feeding momentum into its continuous renderer
// would start peeling the next sheet while the first is still settling.
// The returned `wheel` lets the page around the book turn it too.
export function oneSpreadPerSwipe(doc: Document) {
  const next = doc.querySelector<HTMLButtonElement>("#next");
  const prev = doc.querySelector<HTMLButtonElement>("#prev");
  const leaves = doc.getElementById("leaves");
  if (!doc.querySelector(".reading-space") || !next || !prev || !leaves) {
    return Object.assign(() => {}, { wheel: (_event: WheelEvent) => {} });
  }
  const turns = createWheelTurns((direction) => {
    const button = direction > 0 ? next : prev;
    if (button.disabled) return true;
    if (leaves.hasAttribute("aria-busy")) return false;
    button.click();
    return true;
  });
  const wheel = (event: WheelEvent) => {
    const target = event.target as Element | null;
    if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented ||
        target?.closest?.("dialog, .rail")) return;
    if (!event.deltaX && !event.deltaY) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    turns.wheel(event);
  };
  // Capture before the embedded reader receives the same event.
  doc.addEventListener("wheel", wheel, { capture: true, passive: false });
  return Object.assign(() => {
    turns.stop();
    doc.removeEventListener("wheel", wheel, true);
  }, { wheel });
}

// The reader picks the book up on a pinch over the paper (Safari gesture
// events, or Ctrl-wheel in Chromium and Firefox). A pinch that misses the
// paper should not zoom the whole site instead, so it is absorbed here.
export function keepPinchOnPaper(doc: Document) {
  function wheel(event: WheelEvent) {
    if (!event.ctrlKey || !event.cancelable) return;
    const target = event.target as Element | null;
    if (!target?.closest?.(".reading-space") || target.closest(".leaf, dialog")) return;
    event.preventDefault();
  }
  doc.addEventListener("wheel", wheel, { passive: false });
  return () => doc.removeEventListener("wheel", wheel);
}
