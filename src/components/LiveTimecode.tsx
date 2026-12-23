import { useEffect, useState } from 'react';

/**
 * Returns a smooth 24fps cinema timecode string (HH:MM:SS:FF) for illustrative live previews.
 */
export function useLiveTimecode(startFrames = 20708, fps = 24) {
  const [frames, setFrames] = useState(startFrames);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const interval = window.setInterval(() => {
      setFrames((prev) => prev + 1);
    }, Math.round(1000 / fps));

    return () => window.clearInterval(interval);
  }, [fps]);

  const f = frames % fps;
  const totalSec = Math.floor(frames / fps);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600) % 24;

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
}

export function LiveTimecode({
  className = '',
  startFrames = 20708,
}: {
  className?: string;
  startFrames?: number;
}) {
  const tc = useLiveTimecode(startFrames, 24);
  return <span className={`font-mono tabular ${className}`}>{tc}</span>;
}
