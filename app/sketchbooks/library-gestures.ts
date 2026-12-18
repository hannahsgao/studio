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

// Two-finger scrolling belongs to the reader, which turns the leaf under the
// fingers and settles it toward the direction of travel. On a laptop, one swipe
// should turn one spread, as in a printed book: the momentum that keeps arriving
// after the fingers lift is absorbed once the swipe has carried a full turn.
// A fresh swipe is let through at once, even while the old tail is still fading.
// Mouse notches already turn exactly one spread each and pass straight through.
export function oneSpreadPerSwipe(doc: Document) {
  const win = doc.defaultView;
  let swipe: { axis: "x" | "y"; dir: number; travel: number; last: number; time: number; spent: boolean } | null = null;

  function distance() {
    // The reader's own length for one turn: a little over two thirds of a leaf.
    const leaf = doc.querySelector<HTMLElement>("#leaves .leaf");
    return Math.min(245, Math.max(150, (leaf?.offsetWidth ?? 300) * .68));
  }
  function wheel(event: WheelEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || !event.cancelable) return;
    const target = event.target as Element | null;
    if (!target?.closest?.(".reading-space") || target.closest("dialog, .rail")) return;
    const axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "x" : "y";
    const delta = axis === "x" ? event.deltaX : event.deltaY;
    const magnitude = Math.abs(delta);
    if (!magnitude) return;
    const notch = event.deltaMode !== 0 || magnitude === 100 || magnitude === 120;
    if (notch) { swipe = null; return; }
    const dir = Math.sign(delta);
    const now = event.timeStamp;
    const fresh = !swipe || now - swipe.time > 140 || dir !== swipe.dir || axis !== swipe.axis ||
      // Fingers landing again inside a fading tail: the deltas climb sharply.
      (swipe.spent && magnitude >= 4 && magnitude > swipe.last * 1.8);
    if (fresh) swipe = { axis, dir, travel: 0, last: magnitude, time: now, spent: false };
    const current = swipe!;
    current.time = now;
    current.last = magnitude;
    if (current.spent) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    current.travel += magnitude;
    if (current.travel >= distance() * .9) current.spent = true;
  }
  // Capture on the window runs before the reader's own wheel listener.
  win?.addEventListener("wheel", wheel, { capture: true, passive: false });
  return () => win?.removeEventListener("wheel", wheel, { capture: true });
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
