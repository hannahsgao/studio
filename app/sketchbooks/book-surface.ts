// The paper can be lifted off the desk and carried anywhere on screen, above
// everything else. So the reader's frame spans the viewport and is clipped to
// the desk (the host's box) until the book is in hand. The frame scrolls with
// the page, so the desk never lags behind a scroll; its reach is re-measured
// once scrolling settles.
export function bookSurface(frame: HTMLIFrameElement, doc: Document) {
  const host = frame.parentElement;
  const paper = doc.querySelector(".book-object");
  if (!host || !paper) return Object.assign(() => {}, { measure() {} });
  const root = doc.documentElement;
  let settle = 0;

  function measure() {
    if (host!.hasAttribute("data-book-held") || host!.hasAttribute("data-pulling")) return;
    const box = host!.getBoundingClientRect();
    const view = document.documentElement;
    const desk = {
      top: box.top,
      right: view.clientWidth - box.right,
      bottom: view.clientHeight - box.bottom,
      left: box.left,
    };
    for (const [side, value] of Object.entries(desk)) host!.style.setProperty(`--desk-${side}`, `${value}px`);
    root.style.setProperty("--book-desk", `${desk.top}px ${desk.right}px ${desk.bottom}px ${desk.left}px`);
  }
  function scrolled() {
    clearTimeout(settle);
    settle = window.setTimeout(measure, 120);
  }
  const held = new MutationObserver(() => {
    const inHand = paper.classList.contains("in-hand");
    host.toggleAttribute("data-book-held", inHand);
    if (!inHand) measure();
  });
  const size = new ResizeObserver(measure);

  host.setAttribute("data-surface", "");
  measure();
  size.observe(host);
  held.observe(paper, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", measure);
  window.addEventListener("scroll", scrolled, { passive: true });
  return Object.assign(() => {
    clearTimeout(settle);
    size.disconnect();
    held.disconnect();
    window.removeEventListener("resize", measure);
    window.removeEventListener("scroll", scrolled);
    host.removeAttribute("data-surface");
    host.removeAttribute("data-book-held");
    root.style.removeProperty("--book-desk");
  }, { measure });
}
