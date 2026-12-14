export type CoverPose = { x: number; y: number; width: number; angle: number };

export function measureCover(node: HTMLElement): CoverPose {
  const rect = node.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    width: rect.width,
    angle: parseFloat(getComputedStyle(node).getPropertyValue("--tilt")) || 0,
  };
}

// Move the same photographed cover between its shelf position and the spine.
// The layout already has its final size, so only the compositor moves the book.
export function carryCover(node: HTMLElement, from: CoverPose | null) {
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = measureCover(node);
  if (!from.width || !to.width) return;
  return node.animate([
    { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) rotate(${from.angle - to.angle}deg) scale(${from.width / to.width})` },
    { transform: "none" },
  ], { duration: 260, easing: "cubic-bezier(.2,.75,.22,1)" });
}
