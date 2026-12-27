// A drag belongs to the surface it started on, even if it crosses the paper's
// edge. Only the empty margins (in either document) can dismiss the book.
export function swipeToShelf(doc: Document, close: () => void) {
  const host = doc.defaultView?.frameElement?.closest<HTMLElement>(".book-frame-host--library")
    ?? doc.querySelector<HTMLElement>(".book-frame-host--library");
  const page = host?.ownerDocument.defaultView;
  const controller = new AbortController();
  let pull: AbortController | undefined;
  let drag: { touch: Touch; time: number; pulling: boolean } | null = null;

  function reset() {
    pull?.abort();
    pull = undefined;
    if (drag?.pulling) {
      host?.removeAttribute("data-pulling");
      host?.style.removeProperty("--pull-down");
    }
    drag = null;
  }
  doc.addEventListener("touchstart", event => {
    reset();
    const target = event.target as Element;
    if (event.touches.length !== 1 || (page && page.scrollY > 0) ||
        target.closest(".book-frame, .rail, button, a, input, select, textarea, dialog") ||
        doc.querySelector("dialog[open]")) return;
    drag = { touch: event.touches[0], time: event.timeStamp, pulling: false };
    // Keep non-passive listeners off ordinary paper and filmstrip gestures.
    pull = new AbortController();
    const options = { capture: true, passive: false, signal: pull.signal };
    doc.addEventListener("touchmove", move, options);
    doc.addEventListener("touchend", release, options);
    doc.addEventListener("touchcancel", reset, options);
  }, { capture: true, passive: true, signal: controller.signal });

  function move(event: TouchEvent) {
    if (!drag || event.touches.length !== 1) return;
    const point = event.touches[0];
    const dx = Math.abs(point.screenX - drag.touch.screenX);
    const dy = point.screenY - drag.touch.screenY;
    if (!drag.pulling) {
      if (Math.max(dx, Math.abs(dy)) < 8) return;
      if (dy < dx * 1.25 || dy <= 0) { reset(); return; }
      drag.pulling = true;
      host?.setAttribute("data-pulling", "");
    }
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    host?.style.setProperty("--pull-down", Math.max(0, Math.min(dy * .4, 68)) + "px");
  }
  function release(event: TouchEvent) {
    if (!drag?.pulling) { reset(); return; }
    const end = event.changedTouches[0];
    const dy = end.screenY - drag.touch.screenY;
    const dx = Math.abs(end.screenX - drag.touch.screenX);
    const speed = dy / Math.max(1, event.timeStamp - drag.time);
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (dy > dx * 1.2 && (dy >= 64 || (dy >= 36 && speed > .45))) close();
    reset();
  }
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
//
// Ctrl-wheel only arrives while the fingers move, and the reader puts the book
// down 95 ms after the last one, so pausing mid-pinch dropped it. Until the
// pinch is over, a still pinch is kept alive with empty Ctrl-wheels. It is over
// once the pointer moves (macOS holds the pointer still during a pinch), on a
// click, a scroll or a key, or after HOLD ms without pinching.
const HOLD = 1500;
const KEEP_ALIVE = 60;

export function keepPinchOnPaper(doc: Document) {
  const win = doc.defaultView;
  let held: { target: Element; x: number; y: number; since: number } | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let safari = false;

  function release() {
    held = null;
    clearInterval(timer);
    timer = undefined;
  }
  function keepAlive() {
    if (!held || !held.target.isConnected || performance.now() - held.since > HOLD) { release(); return; }
    held.target.dispatchEvent(new WheelEvent("wheel", {
      ctrlKey: true, deltaY: 0, clientX: held.x, clientY: held.y, bubbles: true, cancelable: true, view: win,
    }));
  }

  function wheel(event: WheelEvent) {
    if (!event.ctrlKey) { release(); return; }
    if (!event.isTrusted || !event.cancelable) return;
    const target = event.target as Element | null;
    const leaf = target?.closest?.(".leaf");
    if (target?.closest?.(".reading-space") && !leaf && !target.closest("dialog")) event.preventDefault();
    // Safari reports the pinch itself, release included.
    if (!leaf || safari) return;
    held = { target: target!, x: event.clientX, y: event.clientY, since: performance.now() };
    if (!timer) timer = setInterval(keepAlive, KEEP_ALIVE);
  }
  function moved(event: PointerEvent) {
    if (held && Math.hypot(event.clientX - held.x, event.clientY - held.y) > 2) release();
  }
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  doc.addEventListener("wheel", wheel, { ...options, passive: false });
  doc.addEventListener("pointermove", moved, options);
  doc.addEventListener("pointerdown", release, options);
  doc.addEventListener("keydown", release, options);
  doc.addEventListener("gesturestart", () => { safari = true; release(); }, options);
  doc.addEventListener("gestureend", () => { safari = false; }, options);
  win?.addEventListener("blur", release, { signal: controller.signal });
  return () => { controller.abort(); release(); };
}
