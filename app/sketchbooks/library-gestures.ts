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

// Use the reader's ordinary page turn for a wheel gesture. Feeding momentum
// into its continuous renderer can start peeling the next sheet while the
// first one is still settling.
export function oneSpreadPerSwipe(doc: Document) {
  const space = doc.querySelector(".reading-space");
  const next = doc.querySelector<HTMLButtonElement>("#next");
  const prev = doc.querySelector<HTMLButtonElement>("#prev");
  const leaves = doc.getElementById("leaves");
  if (!space || !next || !prev || !leaves) return () => {};

  let axis: "deltaX" | "deltaY" = "deltaY";
  let lastTime = -Infinity;
  let direction = 0;
  let travel = 0;
  let turnedDirection = 0;

  const wheel = (event: WheelEvent) => {
    const target = event.target as Element | null;
    if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented ||
        !target?.closest?.(".reading-space") || target.closest("dialog, .rail")) return;
    const fresh = event.timeStamp - lastTime > 150;
    if (fresh) {
      axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "deltaX" : "deltaY";
      direction = 0;
      travel = 0;
      turnedDirection = 0;
    }
    const delta = event[axis];
    if (!event.deltaX && !event.deltaY) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    lastTime = event.timeStamp;
    if (!delta) return;

    const sign = Math.sign(delta);
    if (direction !== sign) {
      direction = sign;
      travel = 0;
    }
    travel += Math.abs(delta);
    // Line/page-mode wheel ticks are discrete. Pixel deltas, including large
    // ones, can be part of one trackpad stroke. Lock its axis through the tail.
    if (event.deltaMode === 0 && (turnedDirection === sign || travel < 32)) return;
    turnedDirection = sign;
    const button = sign > 0 ? next : prev;
    if (!button.disabled && !leaves.hasAttribute("aria-busy")) button.click();
  };
  // Capture before the embedded reader receives the same event.
  doc.addEventListener("wheel", wheel, { capture: true, passive: false });
  return () => doc.removeEventListener("wheel", wheel, true);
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
