// Safari owns the drag, momentum and snap. Only the thumbnail under the
// center changes during the glide. Load the selected spread once it lands.
export function attachFilmstrip(rail, { count, current, commit, afterHome }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const passive = { passive: true };
  let first, pitch, candidate, idle;
  let browsing = false, touching = false, revision = 0;

  function cancel() {
    ++revision;
    clearTimeout(idle);
    browsing = touching = false;
    candidate?.removeAttribute('data-nearest');
    candidate = null;
    rail.removeAttribute('data-browsing');
  }

  function center(number, animate = true) {
    if (browsing) return;
    // The reader replaces the children when switching volumes. Open that
    // volume directly at its bookmark, even if the old strip was coasting.
    if (first !== rail.firstElementChild) {
      first = rail.firstElementChild;
      animate = false;
    }
    if (!animate) pitch = first?.offsetWidth;
    if (!pitch) return;
    rail.scrollTo({
      left: (number - 1) * pitch,
      behavior: animate && !reduced.matches ? 'smooth' : 'auto',
    });
  }

  function choose(link) {
    cancel();
    const ticket = revision;
    afterHome(() => {
      if (revision !== ticket || link.parentElement !== rail) return;
      const number = Number(link.dataset.number);
      if (number === current()) center(number);
      else commit(number);
    });
  }

  function settle() {
    if (!browsing || touching) return;
    if (candidate) choose(candidate);
    else cancel();
  }

  function waitForRest() {
    clearTimeout(idle);
    // Older iOS versions lack scrollend. Also handle a finger that paused
    // over a snapped thumbnail before lifting.
    if (!touching && browsing) idle = setTimeout(settle, 140);
  }

  function begin() {
    ++revision;
    browsing = true;
    waitForRest();
  }

  // Only a gesture on this strip can change the book. A smooth scroll
  // following a page turn must never feed intermediate pages back to it.
  rail.ownerDocument.addEventListener('touchstart', event => {
    if (rail.contains(event.target)) {
      touching = true;
      begin();
    } else if (browsing) {
      cancel();
      center(current());
    }
  }, { capture: true, passive: true });
  function release(event) {
    touching = event.targetTouches.length > 0;
    waitForRest();
  }
  rail.addEventListener('touchend', release, passive);
  rail.addEventListener('touchcancel', release, passive);
  rail.addEventListener('wheel', event => {
    if (event.deltaX && !event.ctrlKey && !event.metaKey) begin();
  }, passive);
  rail.addEventListener('scroll', () => {
    if (!browsing || !pitch) return;
    // WebKit can report positions beyond either end during elastic scrolling.
    const index = Math.max(0, Math.min(count() - 1, Math.round(rail.scrollLeft / pitch)));
    const next = rail.children[index];
    if (next && next !== candidate) {
      candidate?.removeAttribute('data-nearest');
      candidate = next;
      candidate.setAttribute('data-nearest', '');
      rail.setAttribute('data-browsing', '');
    }
    waitForRest();
  }, passive);
  rail.addEventListener('scrollend', settle);
  rail.addEventListener('click', event => {
    const link = event.target.closest('.thumb');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    choose(link);
  });

  new ResizeObserver(() => {
    cancel();
    center(current(), false);
  }).observe(rail);
  center(current(), false);
  return { center, cancel };
}
