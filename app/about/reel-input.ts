type WheelInput = Pick<WheelEvent, "deltaY" | "deltaMode" | "timeStamp">;

// A trackpad keeps emitting wheel events long after the fingers lift. Consume
// the whole stroke, even when its momentum outlasts the slide animation.
export function createReelWheel() {
  let lastEvent = -Infinity;
  let lastStep = -Infinity;
  let previous = 0;
  let spent = 0;
  let travel = 0;
  let rises = 0;

  return ({ deltaY, deltaMode, timeStamp }: WheelInput): -1 | 0 | 1 => {
    if (!deltaY) return 0;
    const direction = deltaY > 0 ? 1 : -1;
    const size = Math.abs(deltaY) * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
    const idle = timeStamp - lastEvent > 180;
    const prior = previous;
    lastEvent = timeStamp;
    previous = direction * size;

    if (idle) spent = 0;
    if (idle || Math.sign(prior) !== direction) travel = rises = 0;

    // Equal, coarse mouse-wheel notches can continue at a steady pace with
    // no idle gap. A trackpad's shrinking momentum must still be ignored.
    const notches = (deltaMode !== 0 || size >= 32) && size === Math.abs(prior);
    if (spent === direction && notches && timeStamp - lastStep >= 420) spent = 0;

    if (spent === direction) {
      // A deliberate second flick can overtake the tail. Require a fresh
      // acceleration from low speed, not a single stray large delta.
      const speed = Math.abs(prior);
      if (timeStamp - lastStep < 240 || size <= speed || (!rises && speed > 8)) {
        travel = rises = 0;
        return 0;
      }
      rises++;
    }
    travel += size;
    if (travel < 24 || (spent === direction && (rises < 2 || size < 14))) return 0;

    spent = direction;
    lastStep = timeStamp;
    travel = rises = 0;
    return direction;
  };
}
