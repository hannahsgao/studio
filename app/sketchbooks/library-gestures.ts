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

// Safari supplies native magnify/rotate events. Chromium supplies Ctrl-wheel
// for a pinch. The reader handles both. Unmodified precision scroll supplies
// the two-finger translation, independently of the book's scale and rotation.
export function trackpadPan(doc: Document) {
  const win = doc.defaultView;
  const object = doc.querySelector<HTMLElement>(".book-object");
  if (!win || !object) return () => {};
  let x = 0, y = 0;
  let rest: number | undefined;
  function release() {
    window.clearTimeout(rest);
    rest = undefined;
    object?.removeAttribute("data-panning");
    object?.style.removeProperty("translate");
  }
  function wheel(event: WheelEvent) {
    if (!win || !object || !event.cancelable || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
        event.deltaMode !== 0 || !win.matchMedia("(any-pointer: fine)").matches) return;
    const target = event.target as Element;
    if (doc.querySelector("dialog[open]") || !target.closest(".reading-space") ||
        (rest === undefined && !target.closest(".leaf"))) return;
    const magnitude = Math.max(Math.abs(event.deltaX), Math.abs(event.deltaY));
    if (rest === undefined && (magnitude === 100 || magnitude === 120)) return; // A mouse-wheel notch.
    event.preventDefault();
    event.stopPropagation();
    if (rest === undefined) {
      const offset = win.getComputedStyle(object).translate.split(" ").map(parseFloat);
      x = offset[0] || 0;
      y = offset[1] || 0;
    }
    const bound = (value: number, extent: number) => Math.max(-extent * .45, Math.min(extent * .45, value));
    x = bound(x - event.deltaX, object.offsetWidth);
    y = bound(y - event.deltaY, object.offsetHeight);
    object.setAttribute("data-panning", "");
    object.style.translate = x + "px " + y + "px";
    window.clearTimeout(rest);
    rest = window.setTimeout(release, 130);
  }
  doc.addEventListener("wheel", wheel, { capture: true, passive: false });
  return () => { doc.removeEventListener("wheel", wheel, true); release(); };
}
