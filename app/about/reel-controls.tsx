"use client";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

const icons = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  current: "M4 12v8M12 4v16M20 9v11",
  sound: "M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.3a9.4 9.4 0 0 1 0 13.4",
  muted: "M3 9h4l5-4v14l-5-4H3zM16 9.5l5 5m0-5-5 5",
  play: "M6 4.7a1 1 0 0 1 1.55-.83l12.1 7.3a1 1 0 0 1 0 1.66l-12.1 7.3A1 1 0 0 1 6 19.3Z",
  next: "M5 9l7 7 7-7", prev: "M5 15l7-7 7 7", close: "M5 5l14 14m0-14L5 19",
};

export function ReelIcon({ name, size = 21 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={name === "current" ? 3.5 : 1.8} strokeLinecap="round" strokeLinejoin="round"
      fill={name === "play" || name === "grid" ? "currentColor" : "none"}>
      <path d={icons[name]} />
    </svg>
  );
}

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

export function SeekBar({ player, onScrub }: {
  player: RefObject<HTMLVideoElement | null>;
  onScrub: (active: boolean) => void;
}) {
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const dragging = useRef(false);

  useEffect(() => {
    const video = player.current!;
    const sync = () => {
      if (!dragging.current) setTime(video.currentTime);
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    };
    sync();
    video.addEventListener("timeupdate", sync);
    video.addEventListener("durationchange", sync);
    return () => {
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("durationchange", sync);
    };
  }, [player]);

  // Preview the destination locally while dragging. Seeking on every input
  // cancels the previous range download and can starve playback on mobile.
  function finish(value: number) {
    if (!dragging.current) return;
    dragging.current = false;
    if (player.current && duration) player.current.currentTime = value;
    onScrub(false);
  }

  return (
    <div className="reel-timeline">
      <input type="range" aria-label="Seek" min={0} max={duration || 1} step={0.05} value={time}
        aria-valuetext={`${clock(time)} of ${clock(Math.round(duration))}`}
        style={{ "--progress": (duration ? time / duration * 100 : 0) + "%" } as CSSProperties}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || !duration) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          onScrub(true);
        }}
        onPointerUp={event => finish(event.currentTarget.valueAsNumber)}
        onLostPointerCapture={event => finish(event.currentTarget.valueAsNumber)}
        onChange={event => {
          const value = event.currentTarget.valueAsNumber;
          if (!dragging.current && player.current && duration) player.current.currentTime = value;
          setTime(value);
        }} />
      <span aria-hidden="true" style={{ visibility: duration ? "visible" : "hidden" }}>
        {clock(time)} / {clock(Math.round(duration))}
      </span>
    </div>
  );
}
