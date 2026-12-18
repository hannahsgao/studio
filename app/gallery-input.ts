type WheelInput = Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "timeStamp">;

/** Turns wheel and trackpad scrolling into section steps, without skipping through several at once. */
export function createWheelNavigation() {
  let lastEvent = -Infinity;
  let lastMove = -Infinity;
  let distance = 0;

  return (event: WheelInput, pageHeight: number): -1 | 0 | 1 => {
    if (event.timeStamp - lastEvent > 120) {
      distance = 0;
      lastMove = -Infinity;
    }
    lastEvent = event.timeStamp;
    if (event.timeStamp - lastMove < 420) return 0;

    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageHeight : 1;
    if (Math.sign(distance) !== Math.sign(delta)) distance = 0;
    distance += delta * unit;
    if (Math.abs(distance) < 24) return 0;

    lastMove = event.timeStamp;
    const direction = distance > 0 ? 1 : -1;
    distance = 0;
    return direction;
  };
}
