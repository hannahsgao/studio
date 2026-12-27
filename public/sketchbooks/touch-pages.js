// A page crosses the whole spread. Its outer edge moves by the distance
// the finger travels. A flick can finish it, a slow pull can be put back.
export function releasePage(distance, width, velocity) {
  if (distance < 20 || velocity < -.25) return false;
  return (distance + Math.min(velocity, 1.5) * 125) / width >= .32;
}

export function attachPageSwipe(frame, { press, begin, draw, finish, tap, corner, afterHome }) {
  let drag;
  function reset() {
    drag = null;
  }
  function cancel() {
    const state = drag?.state;
    reset();
    if (state) finish(state, false);
  }
  function start(event, point) {
    if (drag) cancel();
    const x = point.clientX, y = point.clientY;
    const leaf = press(event.target, { x, y });
    if (!leaf) return;
    const rect = leaf.getBoundingClientRect();
    const anchor = { x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height };
    drag = { leaf, anchor, x, y, width: frame.getBoundingClientRect().width,
      last: x, time: event.timeStamp, dir: 0, speed: 0, distance: 0 };
  }

  function move(event, point) {
    const g = drag;
    if (!g) return;
    const dx = g.x - point.clientX;
    const dy = Math.abs(g.y - point.clientY);
    if (!g.dir) {
      if (Math.max(Math.abs(dx), dy) < 7) return;
      // A vertical scroll or diagonal brush must never flip a leaf or zoom.
      if (Math.abs(dx) < dy * 1.15) return reset();
      g.dir = Math.sign(dx);
    }
    if (event.cancelable) event.preventDefault();
    const dt = event.timeStamp - g.time;
    if (dt > 0 && point.clientX !== g.last) {
      const sample = g.dir * (g.last - point.clientX) / dt;
      g.speed += (sample - g.speed) * (1 - Math.exp(-dt / 36));
      g.last = point.clientX;
      g.time = event.timeStamp;
    }
    g.distance = Math.max(0, g.dir * dx);
    afterHome(() => {
      if (drag !== g) return;
      g.state ||= begin(g.dir, g.anchor.y);
      if (g.state) draw(g.state, Math.min(1, g.distance / g.width));
    });
  }

  function end(event, point) {
    // iOS can deliver the final coordinates only on touchend.
    if (drag && point) move(event, point);
    const g = drag;
    reset();
    if (!g) return;
    if (event.cancelable) event.preventDefault();
    if (!g.dir) {
      afterHome(() => {
        if (g.leaf.isConnected) tap(g.leaf, g.anchor, corner(g.leaf, g.anchor));
      });
      return;
    }
    const speed = g.speed * Math.exp(-Math.max(0, event.timeStamp - g.time - 24) / 42);
    const commit = releasePage(g.distance, g.width, speed);
    afterHome(() => {
      if (!g.state && commit) g.state = begin(g.dir, g.anchor.y);
      if (!g.state) return;
      g.state.renderer?.release?.(speed / g.width);
      finish(g.state, commit);
    });
  }

  // The reader's two-finger lift/rotate handler runs in capture on the desk.
  frame.addEventListener('touchstart', e => {
    if (e.touches.length === 1) start(e, e.touches[0]);
    else cancel();
  }, { passive: true });
  frame.addEventListener('touchmove', e => {
    if (e.touches.length === 1) move(e, e.touches[0]);
  }, { passive: false });
  frame.addEventListener('touchend', e => end(e, e.changedTouches[0]), { passive: false });
  frame.addEventListener('touchcancel', cancel);
  frame.ownerDocument.defaultView.addEventListener('blur', cancel);

  // An iPad can gain a trackpad without reloading the reader.
  frame.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button || !e.isPrimary) return;
    start(e, e);
    if (drag) {
      drag.id = e.pointerId;
      frame.setPointerCapture(e.pointerId);
    }
  });
  frame.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) move(e, e); });
  frame.addEventListener('pointerup', e => { if (drag?.id === e.pointerId) end(e, e); });
  frame.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) cancel(); });
  return reset;
}
