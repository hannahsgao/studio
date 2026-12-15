// Give the existing paper a viewport-sized drawing surface before a hand touches
// it. Keeping the frame stationary preserves the reader's touch coordinates.
export function mobileBookSurface(iframe: HTMLIFrameElement, doc: Document) {
  const host = iframe.parentElement;
  const paper = doc.querySelector(".book-object");
  if (!host || !paper) return;
  const root = doc.documentElement;
  const coarse = matchMedia("(any-pointer: coarse)");

  const layout = () => {
    const { top, right, bottom, left } = host.getBoundingClientRect();
    const inset = `${top}px calc(100% - ${right}px) calc(100% - ${bottom}px) ${left}px`;
    host.style.setProperty("--book-desk", inset);
    root.style.setProperty("--book-desk", inset);
  };

  const size = new ResizeObserver(layout);
  const updateGrip = () => host.toggleAttribute("data-book-held", paper.classList.contains("in-hand"));
  const grip = new MutationObserver(updateGrip);
  const detach = () => {
    size.disconnect();
    grip.disconnect();
    window.removeEventListener("resize", layout);
    window.removeEventListener("scroll", layout);
    host.removeAttribute("data-mobile-surface");
    host.removeAttribute("data-book-held");
    host.style.removeProperty("--book-desk");
    root.removeAttribute("data-mobile-surface");
    root.style.removeProperty("--book-desk");
  };
  const sync = () => {
    if (!coarse.matches) { detach(); return; }
    host.setAttribute("data-mobile-surface", "");
    root.setAttribute("data-mobile-surface", "");
    layout();
    updateGrip();
    size.observe(host);
    grip.observe(paper, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", layout, { passive: true });
  };
  sync();
  coarse.addEventListener("change", sync);
  return () => { coarse.removeEventListener("change", sync); detach(); };
}
