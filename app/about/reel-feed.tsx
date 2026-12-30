"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { createReelWheel } from "./reel-input";
import { links } from "./links";
import { ReelIcon, SeekBar } from "./reel-controls";
import { posterPath, reels, videoPath, type Reel } from "./reels";

const wrap = (n: number) => (n + reels.length) % reels.length;
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)");
const soundKey = "studio.reels.muted";

function savedMutePreference() {
  try { return localStorage.getItem(soundKey) === "true"; }
  catch { return false; }
}

function ReelTitle({ item, active, onFollow }: { item: Reel; active: boolean; onFollow: () => void }) {
  function linked(text: string) {
    const { link } = item;
    if (!active || !link) return text;
    const phrase = link.phrase ?? item.name;
    const start = text.indexOf(phrase);
    if (start < 0) return text;
    return <>
      {text.slice(0, start)}
      <a href={links[link.to]} target="_blank" rel="noopener noreferrer" draggable={false} onClick={onFollow}>{phrase}</a>
      {text.slice(start + phrase.length)}
    </>;
  }
  return (
    <div className="reel-title">
      <h2>{linked(item.name)}</h2>
      <p>{linked(item.caption)}</p>
    </div>
  );
}

type ReelFeedProps = {
  index: number;
  watching: boolean;
  onSelect: (index: number) => void;
};

export function ReelFeed({ index, watching, onSelect }: ReelFeedProps) {
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [leaving, setLeaving] = useState<string>();
  const [drag, setDrag] = useState(0);
  const [muted, setMuted] = useState(savedMutePreference);
  const [needsSoundGesture, setNeedsSoundGesture] = useState(false);
  const [warmIndex, setWarmIndex] = useState<number | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [paused, setPaused] = useState(() => reduceMotion().matches);
  const [playbackIndex, setPlaybackIndex] = useState(index);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const autoAdvanced = useRef(-Infinity);
  const player = useRef<HTMLVideoElement>(null);
  const activeFrame = useRef<HTMLDivElement>(null);
  const transition = useRef<{ to: number; direction: number; drag: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ id: number; start: number; time: number; link: boolean } | null>(null);
  const reel = reels[index];

  // A history entry or a shared fragment can switch videos without select().
  // Reset before playback effects run, retaining a manual pause on re-entry.
  if (playbackIndex !== index) {
    setPlaybackIndex(index);
    setScrubbing(false);
    setWaiting(false);
    setWarmIndex(null);
    setPaused(reduceMotion().matches);
    setError(false);
  }

  const select = useCallback((n: number) => {
    const next = wrap(n);
    const video = player.current;
    if (video && video.dataset.reel !== reels[next].id) {
      video.pause();
      const direction = next === wrap(index + 1) ? 1 : next === wrap(index - 1) ? -1 : 0;
      // Keep one actual playback element (including its browser permission)
      // while animating the adjacent preview into the active slot.
      if (!dialog.current?.open && direction) {
        transition.current = { to: next, direction, drag };
        setLeaving(video.dataset.reel);
      } else setLeaving(undefined);
    }
    onSelect(next);
    setDrag(0);
    gesture.current = null;
  }, [onSelect, index, drag]);

  useLayoutEffect(() => {
    const move = transition.current;
    transition.current = null;
    const frame = activeFrame.current;
    if (!frame || !move || move.to !== index || reduceMotion().matches) return;
    const distance = move.direction * frame.clientHeight + move.drag;
    const options = { duration: 260, easing: "cubic-bezier(.22,.72,.27,1)" };
    const incoming = frame.animate([
      { transform: "translate3d(0," + distance + "px,0)" },
      { transform: "translate3d(0,0,0)" },
    ], options);
    const outgoing = frame.parentElement?.querySelector<HTMLElement>(
      '.reel-frame[data-id="' + reels[wrap(index - move.direction)].id + '"]',
    )?.animate([
      { transform: "translate3d(0," + move.drag + "px,0)" },
      { transform: "translate3d(0," + -move.direction * 100 + "%,0)" },
    ], options);
    return () => { incoming.cancel(); outgoing?.cancel(); };
  }, [index]);

  useEffect(() => {
    if (!leaving) return;
    // Also release the outgoing video when transitions are disabled or interrupted.
    const timer = window.setTimeout(() => setLeaving(undefined), 300);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    function visibility() { setHidden(document.hidden); }
    const motion = reduceMotion();
    function preference() { if (motion.matches) setPaused(true); }
    visibility();
    setReady(true);
    motion.addEventListener("change", preference);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      motion.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const el: HTMLVideoElement = video;
    el.muted = muted || needsSoundGesture;
    if (!watching || !ready || paused || scrubbing || browsing || hidden || error) {
      el.pause();
      return;
    }
    let current = true;
    let retried = false;
    function start() {
      const retry = retried;
      el.play().catch(reason => {
        if (!current || retry !== retried || player.current !== el) return;
        // Autoplay permission is not the viewer's audio preference.
        if (reason.name === "NotAllowedError" && !el.muted) {
          // Keep autoplay alive without overwriting the preference. Until
          // a viewer gesture unlocks sound, all reels use muted playback.
          setNeedsSoundGesture(true);
        } else if (reason.name === "NotAllowedError") setPaused(true);
        else if (el.error) recover();
        else if (reason.name !== "AbortError") setPaused(true);
      });
    }
    function recover() {
      // Retry a failed initial request once, but don't rewind a clip the
      // viewer has started watching. Normal buffering needs no reload.
      if (!el.currentTime && el.readyState < 2 && !retried) {
        retried = true;
        el.load();
        start();
      } else if (el.error || el.paused) setError(true);
    }
    el.addEventListener("error", recover);
    start();
    return () => {
      current = false;
      el.removeEventListener("error", recover);
      if (player.current !== el) el.pause();
    };
  }, [watching, ready, index, muted, hidden, paused, needsSoundGesture, scrubbing, browsing, error]);

  useEffect(() => {
    const grid = dialog.current!;
    if (!watching || !browsing) {
      grid.close();
      return;
    }
    if (!grid.open) grid.showModal();
    grid.scrollTo(0, 0);
  }, [watching, browsing]);

  const step = useEffectEvent((direction: number) => select(index + direction));
  const keyToggle = useEffectEvent(() => toggle());
  const keySound = useEffectEvent(() => toggleSound());
  useEffect(() => {
    if (!watching) return;
    const turn = createReelWheel();
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const direction = turn(event);
      // Keep tracking momentum while a dialog scrolls, so closing it
      // doesn't pass the rest of that gesture to the feed.
      if (dialog.current?.open || gesture.current) return;
      event.preventDefault();
      if (direction && performance.now() - autoAdvanced.current > 240) step(direction);
    }
    function key(event: KeyboardEvent) {
      if (dialog.current?.open || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT") return;
      switch (event.key) {
        case "ArrowDown": case "PageDown": step(1); break;
        case "ArrowUp": case "PageUp": step(-1); break;
        case " ":
          if (target.closest("button,a")) return;
          if (!event.repeat) keyToggle(); break;
        case "m": case "M": if (!event.repeat) keySound(); break;
        default: return;
      }
      event.preventDefault();
    }
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [watching]);

  function press(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const target = (event.target as Element).closest(".reel-touch, .reel-title a");
    if (!target) return;
    const link = target.tagName === "A";
    if (!link) event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { id: event.pointerId, start: event.clientY, time: event.timeStamp, link };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const from = gesture.current;
    if (!from || from.id !== event.pointerId) return;
    const dy = event.clientY - from.start;
    const screen = event.currentTarget;
    // Let a tap follow the link, but take over a swipe that started on it.
    if (from.link && Math.abs(dy) >= 9) screen.setPointerCapture(event.pointerId);
    setDrag(Math.max(-screen.clientHeight, Math.min(screen.clientHeight, dy)));
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const from = gesture.current;
    if (!from || from.id !== event.pointerId) return;
    const dy = event.clientY - from.start;
    gesture.current = null;
    setDrag(0);
    if (Math.abs(dy) > 58 || (Math.abs(dy) > 16 && event.timeStamp - from.time < 240)) {
      select(index - Math.sign(dy));
    } else if (!from.link && Math.abs(dy) < 9) {
      toggle();
    }
  }

  // Call play directly in the gesture: Safari may reject audible autoplay
  // even when the preference is on. Don't change the preference on rejection.
  function playFromGesture(playMuted = muted || needsSoundGesture) {
    const el = player.current;
    if (!el) return;
    const id = el.dataset.reel;
    setPaused(false);
    el.muted = playMuted;
    void el.play().catch(reason => {
      if (player.current !== el || el.dataset.reel !== id) return;
      if (reason.name === "NotAllowedError" && !playMuted) setNeedsSoundGesture(true);
      else if (reason.name === "NotAllowedError") setPaused(true);
    });
  }

  function toggle() {
    if (error) {
      player.current?.load();
      setError(false);
      playFromGesture();
    } else if (paused) playFromGesture();
    else setPaused(true);
  }

  function toggleSound() {
    const next = !(muted || needsSoundGesture);
    setNeedsSoundGesture(false);
    setMuted(next);
    try { localStorage.setItem(soundKey, String(next)); } catch {}
    const el = player.current;
    if (!el) return;
    el.muted = next;
    if (watching && !paused && !scrubbing && !browsing && !hidden && !error) playFromGesture(next);
  }

  return (
    <main className="reel-feed" hidden={!watching} aria-label="Hannah Gao’s video portfolio">
      <div className="reel-stage">
        <div className="reel-screen" data-paused={paused || undefined}
          onPointerDown={press} onPointerMove={move} onPointerUp={release}
          onPointerCancel={() => { gesture.current = null; setDrag(0); }}>
          {[-1, 0, 1].map(offset => {
            const item = reels[wrap(index + offset)];
            const active = offset === 0;
            // Warm only the next reel, once the current one is playing.
            // The active player stays mounted across source changes.
            const warming = offset === 1 && watching && !hidden && !browsing && warmIndex === index;
            return (
              <div key={active ? "active" : item.id} ref={active ? activeFrame : null} className="reel-frame" data-id={item.id} data-framing={item.framing} aria-hidden={!active}
                style={{ transform: `translate3d(0,calc(${100 * offset}% + ${drag}px),0)`, transition: drag || browsing ? "none" : undefined }}>
                {active || warming ? (
                  <video ref={active ? player : null} data-reel={item.id} playsInline
                    preload={!ready || !watching || hidden ? "none" : !active || paused ? "metadata" : "auto"}
                    aria-label={item.name}
                    src={videoPath(item)} poster={posterPath(item)} muted={!active || muted || needsSoundGesture}
                    onWaiting={() => { if (active) setWaiting(true); }}
                    onPlaying={() => { if (active) { setWaiting(false); setWarmIndex(index); } }}
                    onEnded={event => {
                      if (!watching || event.currentTarget !== player.current) return;
                      if (index === reels.length - 1) {
                        setPaused(true);
                        return;
                      }
                      autoAdvanced.current = performance.now();
                      select(index + 1);
                    }} />
                ) : <img src={posterPath(item)} alt="" draggable={false} fetchPriority="low" />}
                {active && (
                  <button className="reel-touch" aria-label={error ? "Retry" : paused ? "Play" : "Pause"}
                    onClick={e => { if (e.detail === 0) toggle(); }}>
                    {error ? <span className="reel-play">retry</span> :
                      paused ? <span className="reel-play"><ReelIcon name="play" size={31} /></span> :
                      waiting && <span className="reel-loading" aria-label="Loading video" role="status" />}
                  </button>
                )}
                {/* Keep each caption on its own frame during a swipe. */}
                {(active || drag !== 0 || item.id === leaving) && (
                  <ReelTitle item={item} active={active} onFollow={() => setPaused(true)} />
                )}
              </div>
            );
          })}
          <div className="reel-top">
            <button className="reel-grid-open" onClick={() => setBrowsing(true)} aria-label="Browse all reels" aria-haspopup="dialog">
              <ReelIcon name="grid" size={19} /> {index + 1} / {reels.length}
            </button>
            <button aria-label={needsSoundGesture ? "Enable sound" : muted ? "Unmute" : "Mute"} onClick={toggleSound}>
              <ReelIcon name={muted || needsSoundGesture ? "muted" : "sound"} />
            </button>
          </div>
          <SeekBar key={reel.id} player={player} onScrub={setScrubbing} />
          <span className="visually-hidden" role="status">
            {index + 1} of {reels.length}. {reel.name}. {reel.caption}
          </span>
        </div>
        <aside className="reel-rail">
          <button aria-label="Previous reel" onClick={() => select(index - 1)}><ReelIcon name="prev" /></button>
          <button aria-label="Next reel" onClick={() => select(index + 1)}><ReelIcon name="next" /></button>
        </aside>
      </div>
      <dialog ref={dialog} className="reel-dialog" aria-label="All reels"
        onClose={() => setBrowsing(false)} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="reel-dialog-bar">
          <h2>all reels</h2>
          <button className="reel-close" aria-label="Close" onClick={() => dialog.current?.close()}><ReelIcon name="close" /></button>
        </div>
        {browsing && (
          <div className="reel-index">
            {reels.map((item, i) => (
              <button key={item.id} aria-current={index === i ? "true" : undefined}
                aria-label={item.name} data-id={item.id}
                onClick={() => { if (index !== i) select(i); setBrowsing(false); }}>
                <img src={posterPath(item)} alt="" draggable={false} loading="lazy" fetchPriority="low" />
                {index === i && <ReelIcon name="current" size={18} />}
                <span>{item.gridName ?? item.name}</span>
              </button>
            ))}
          </div>
        )}
      </dialog>
    </main>
  );
}
