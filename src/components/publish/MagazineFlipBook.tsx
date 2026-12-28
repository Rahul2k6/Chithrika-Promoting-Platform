import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  LayoutGrid,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

const PAGE_W = 400; // logical page width, scaled responsively to fit

interface Pt {
  x: number;
  y: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Paper cannot stretch: keep dragged corner within reach of the spine. */
function limitCorner(p: Pt, c: Pt, pageH: number): Pt {
  const hold = (q: Pt, pin: Pt, r: number): Pt => {
    const dx = q.x - pin.x;
    const dy = q.y - pin.y;
    const d = Math.hypot(dx, dy);
    if (d <= r || d === 0) return q;
    return { x: pin.x + (dx * r) / d, y: pin.y + (dy * r) / d };
  };
  let next = hold(p, { x: PAGE_W, y: c.y }, PAGE_W);
  next = hold(
    next,
    { x: PAGE_W, y: pageH - c.y },
    Math.hypot(PAGE_W, pageH) * 0.98
  );
  return next;
}

function cutPoly(
  poly: Pt[],
  m: Pt,
  n: Pt,
  keepSign: 1 | -1
): Pt[] {
  const side = (q: Pt) => (q.x - m.x) * n.x + (q.y - m.y) * n.y;
  const out: Pt[] = [];
  for (let k = 0; k < poly.length; k += 1) {
    const a = poly[k];
    const b = poly[(k + 1) % poly.length];
    const da = side(a) * keepSign;
    const db = side(b) * keepSign;
    if (da >= 0) out.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function toClipPolygon(pts: Pt[], originX = 0, originY = 0): string {
  if (pts.length < 3) return 'polygon(0 0, 0 0, 0 0)';
  return `polygon(${pts
    .map((p) => `${(p.x - originX).toFixed(2)}px ${(p.y - originY).toFixed(2)}px`)
    .join(', ')})`;
}

/** Lightweight Web Audio synthesizer for gentle paper-shift sounds (no MP3 assets). */
function playPaperRustleSound(audioCtxRef: { current: AudioContext | null }, variantRef: { current: number }) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const durations = [0.16, 0.185, 0.15];
    const freqs = [1750, 1450, 1950];
    const idx = variantRef.current % durations.length;
    variantRef.current += 1;

    const dur = durations[idx];
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lp = 0;
    let prevLp = 0;
    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / (sampleCount - 1);
      const env = Math.sin(Math.PI * t) * Math.pow(t, 0.72) * Math.pow(1 - t, 1.85);
      const white = Math.random() * 2 - 1;
      lp += (white - lp) * 0.34;
      const band = lp - prevLp * 0.72;
      prevLp = lp;
      data[i] = band * env * 0.85 * (1 + 0.16 * Math.sin(t * Math.PI * 3));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freqs[idx];
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.value = 0.14;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // Ignore audio errors on restricted devices
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function BookEdges({
  read,
  unread,
  pageH,
}: {
  read: number;
  unread: number;
  pageH: number;
}) {
  const leftCount = Math.min(Math.max(0, read), 8);
  const rightCount = Math.min(Math.max(0, unread), 8);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* Grounded book shadow */}
      <div
        style={{
          position: 'absolute',
          left: read > 0 ? 0 : PAGE_W,
          right: unread > 0 ? 0 : PAGE_W,
          top: 20,
          bottom: -12,
          background: 'rgba(0,0,0,0.58)',
          filter: 'blur(22px)',
        }}
      />
      {/* Left stacked pages (hidden when closed on first spread) */}
      {leftCount > 0 &&
        Array.from({ length: leftCount }, (_, idx) => {
          const i = leftCount - idx;
          return (
            <div
              key={`l-${i}`}
              style={{
                position: 'absolute',
                left: -i * 1.6,
                top: i * 0.8,
                width: PAGE_W,
                height: pageH - i * 1.6,
                backgroundColor: i % 2 === 0 ? '#DCD3C2' : '#B8AD99',
              }}
            />
          );
        })}
      {/* Right stacked pages */}
      {rightCount > 0 &&
        Array.from({ length: rightCount }, (_, idx) => {
          const i = rightCount - idx;
          return (
            <div
              key={`r-${i}`}
              style={{
                position: 'absolute',
                left: PAGE_W + i * 1.6,
                top: i * 0.8,
                width: PAGE_W,
                height: pageH - i * 1.6,
                backgroundColor: i % 2 === 0 ? '#DCD3C2' : '#B8AD99',
              }}
            />
          );
        })}
    </div>
  );
}

function BookFace({
  page,
  left,
  pageH,
  paperBackColor,
}: {
  page: ReactNode | null;
  left: boolean;
  pageH: number;
  paperBackColor: string;
}) {
  if (!page) {
    return (
      <div
        style={{
          width: PAGE_W,
          height: pageH,
          backgroundColor: 'transparent',
        }}
      />
    );
  }
  return (
    <div
      style={{
        position: 'relative',
        width: PAGE_W,
        height: pageH,
        backgroundColor: paperBackColor,
        overflow: 'hidden',
      }}
    >
      {page}
      {/* Fine paper edge and gutter shading toward the spine */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          border: '0.55px solid rgba(0,0,0,0.095)',
          background: left
            ? 'linear-gradient(to left, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.07) 5%, rgba(0,0,0,0) 18%, rgba(255,255,255,0.08) 100%)'
            : 'linear-gradient(to right, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.07) 5%, rgba(0,0,0,0) 18%, rgba(255,255,255,0.08) 100%)',
        }}
      />
    </div>
  );
}

export interface MagazineFlipBookProps {
  pages: ReactNode[];
  initialPage?: number;
  aspectRatio?: number;
  paperBackColor?: string;
  soundEnabled?: boolean;
  onPageChanged?: (pageIndex: number) => void;
  externalJumpRequest?: { pageIndex: number; nonce: number } | null;
  headerRight?: ReactNode;
}

export function MagazineFlipBook({
  pages,
  initialPage = 0,
  aspectRatio = 0.72,
  paperBackColor = '#F3ECE0',
  soundEnabled: initialSound = true,
  onPageChanged,
  externalJumpRequest,
  headerRight,
}: MagazineFlipBookProps) {
  const pageH = PAGE_W / aspectRatio;
  const bookW = PAGE_W * 2;

  const slots = useMemo<(ReactNode | null)[]>(() => {
    const arr: (ReactNode | null)[] = [...pages];
    if (arr.length % 2 === 1) arr.push(null);
    return arr;
  }, [pages]);
  const spreadCount = Math.ceil(slots.length / 2);

  const [spread, setSpread] = useState(() =>
    spreadCount === 0 ? 0 : clamp(Math.floor(initialPage / 2), 0, spreadCount - 1)
  );
  const [sound, setSound] = useState(initialSound);
  const [zoom, setZoom] = useState(false);
  const [thumbsOpen, setThumbsOpen] = useState(false);
  const [scale, setScale] = useState(1);

  // Corner-fold live state
  const [foldState, setFoldState] = useState<{
    dir: 1 | -1;
    corner: Pt;
    p: Pt;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const animatingRef = useRef(false);
  const draggingRef = useRef(false);
  const movedDuringDragRef = useRef(false);
  const dragMetaRef = useRef<{
    dir: 1 | -1;
    corner: Pt;
    startClient: Pt;
    lastX: number;
    lastTime: number;
    vx: number;
  } | null>(null);
  const foldRef = useRef<{ dir: 1 | -1; corner: Pt; p: Pt } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundVariantRef = useRef(0);

  foldRef.current = foldState;

  // Keep spread clamped when page count changes
  useEffect(() => {
    if (spreadCount === 0) return;
    setSpread((prev) => clamp(prev, 0, spreadCount - 1));
  }, [spreadCount]);

  // Responsive fit-to-stage scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateScale = () => {
      const padX = window.innerWidth < 640 ? 48 : 96;
      const padY = 28;
      const availW = Math.max(180, el.clientWidth - padX);
      const availH = Math.max(180, el.clientHeight - padY);
      const next = Math.min(availW / bookW, availH / pageH, 1.38);
      setScale(Math.max(0.28, next));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [bookW, pageH]);

  const stopAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    animatingRef.current = false;
  }, []);

  useEffect(() => stopAnim, [stopAnim]);

  const canTurn = useCallback(
    (d: 1 | -1) => spread + d >= 0 && spread + d < spreadCount,
    [spread, spreadCount]
  );

  const cornerFor = useCallback(
    (d: 1 | -1, bottom: boolean): Pt => ({
      x: d > 0 ? PAGE_W * 2 : 0,
      y: bottom ? pageH : 0,
    }),
    [pageH]
  );

  const jumpToSpread = useCallback(
    (target: number) => {
      stopAnim();
      draggingRef.current = false;
      dragMetaRef.current = null;
      const next = clamp(target, 0, Math.max(0, spreadCount - 1));
      setFoldState(null);
      setSpread(next);
      onPageChanged?.(next * 2);
    },
    [onPageChanged, spreadCount, stopAnim]
  );

  // External chapter jump support
  useEffect(() => {
    if (!externalJumpRequest) return;
    jumpToSpread(Math.floor(externalJumpRequest.pageIndex / 2));
  }, [externalJumpRequest, jumpToSpread]);

  const settleFold = useCallback(
    (shouldTurn: boolean, activeDir: 1 | -1, activeCorner: Pt, fromPt: Pt) => {
      stopAnim();
      animatingRef.current = true;
      const toPt: Pt = shouldTurn
        ? { x: PAGE_W * 2 - activeCorner.x, y: activeCorner.y }
        : activeCorner;
      const share = dist(toPt, fromPt) / (PAGE_W * 2);
      const duration = shouldTurn ? 250 + Math.round(520 * share) : Math.max(180, Math.round(320 * share));
      const startTime = performance.now();

      const stepFrame = (now: number) => {
        const rawT = clamp((now - startTime) / duration, 0, 1);
        const e = easeInOutCubic(rawT);
        const lift = pageH * 0.16 * Math.sin(Math.PI * e) * share;
        const nextP = limitCorner(
          {
            x: fromPt.x + (toPt.x - fromPt.x) * e,
            y:
              fromPt.y +
              (toPt.y - fromPt.y) * e +
              (activeCorner.y === 0 ? lift : -lift),
          },
          activeCorner,
          pageH
        );
        setFoldState({ dir: activeDir, corner: activeCorner, p: nextP });

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(stepFrame);
        } else {
          rafRef.current = null;
          animatingRef.current = false;
          setFoldState(null);
          if (shouldTurn) {
            setSpread((prev) => {
              const next = clamp(prev + activeDir, 0, Math.max(0, spreadCount - 1));
              onPageChanged?.(next * 2);
              return next;
            });
            if (sound) playPaperRustleSound(audioCtxRef, soundVariantRef);
          }
        }
      };

      rafRef.current = requestAnimationFrame(stepFrame);
    },
    [onPageChanged, pageH, sound, spreadCount, stopAnim]
  );

  const turn = useCallback(
    (d: 1 | -1, bottom = true) => {
      if (animatingRef.current || draggingRef.current || !canTurn(d)) return;
      const c = cornerFor(d, bottom);
      const start =
        foldRef.current &&
        foldRef.current.corner.x === c.x &&
        foldRef.current.corner.y === c.y
          ? foldRef.current.p
          : { x: c.x - d * 12, y: c.y + (bottom ? -8 : 8) };
      setFoldState({ dir: d, corner: c, p: start });
      settleFold(true, d, c, start);
    },
    [canTurn, cornerFor, settleFold]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  const toBookCoords = (clientX: number, clientY: number): Pt => {
    const rect = bookRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: PAGE_W, y: pageH / 2 };
    return {
      x: ((clientX - rect.left) / rect.width) * bookW,
      y: ((clientY - rect.top) / rect.height) * pageH,
    };
  };

  const handlePointerMoveHover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom || animatingRef.current || draggingRef.current || e.pointerType === 'touch') return;
    const at = toBookCoords(e.clientX, e.clientY);
    for (const d of [1, -1] as const) {
      for (const bottom of [true, false]) {
        const c = cornerFor(d, bottom);
        if (canTurn(d) && dist(at, c) < 76) {
          setFoldState({
            dir: d,
            corner: c,
            p: { x: c.x - 34 * d, y: c.y + (bottom ? -28 : 28) },
          });
          return;
        }
      }
    }
    if (foldRef.current) setFoldState(null);
  };

  const handlePointerLeave = () => {
    if (draggingRef.current || animatingRef.current) return;
    if (foldRef.current) setFoldState(null);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom || animatingRef.current || e.button !== 0) return;
    const at = toBookCoords(e.clientX, e.clientY);
    const dir: 1 | -1 = at.x >= PAGE_W ? 1 : -1;
    if (!canTurn(dir)) return;
    const bottom = at.y >= pageH / 2;
    const c = cornerFor(dir, bottom);
    draggingRef.current = true;
    movedDuringDragRef.current = false;
    dragMetaRef.current = {
      dir,
      corner: c,
      startClient: { x: e.clientX, y: e.clientY },
      lastX: e.clientX,
      lastTime: performance.now(),
      vx: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFoldState({ dir, corner: c, p: c });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !dragMetaRef.current) {
      handlePointerMoveHover(e);
      return;
    }
    const meta = dragMetaRef.current;
    const now = performance.now();
    const dt = Math.max(1, now - meta.lastTime);
    meta.vx = ((e.clientX - meta.lastX) / dt) * 1000;
    meta.lastX = e.clientX;
    meta.lastTime = now;

    const dxClient = e.clientX - meta.startClient.x;
    const dyClient = e.clientY - meta.startClient.y;
    if (Math.hypot(dxClient, dyClient) > 8) movedDuringDragRef.current = true;

    const dxBook = (dxClient / scale) * 1.3;
    const dyBook = (dyClient / scale) * 1.3;
    const nextP = limitCorner(
      { x: meta.corner.x + dxBook, y: meta.corner.y + dyBook },
      meta.corner,
      pageH
    );
    setFoldState({ dir: meta.dir, corner: meta.corner, p: nextP });
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !dragMetaRef.current) return;
    const meta = dragMetaRef.current;
    const current = foldRef.current;
    draggingRef.current = false;
    dragMetaRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Already released
    }

    if (!movedDuringDragRef.current) {
      // Clean click/tap turns the page naturally
      turn(meta.dir, meta.corner.y > pageH / 2);
      return;
    }
    if (!current) return;
    const flick = -meta.vx * meta.dir > 500;
    const pastHalf = Math.abs(current.p.x - meta.corner.x) > PAGE_W * 0.55;
    settleFold(flick || pastHalf, meta.dir, meta.corner, current.p);
  };

  const i = spread * 2;
  const pageDisplayStart = i + 1;
  const pageDisplayEnd = Math.min(i + 2, pages.length);

  // Geometric polygon fold calculations (1:1 port of Flutter MagazineFlipBook)
  const foldMath = useMemo(() => {
    if (!foldState) return null;
    const { dir, corner: c, p } = foldState;
    const cd = dist(c, p);
    if (cd <= 1) return null;

    const n: Pt = { x: (c.x - p.x) / cd, y: (c.y - p.y) / cd };
    const m: Pt = { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 };
    const side = (q: Pt) => (q.x - m.x) * n.x + (q.y - m.y) * n.y;
    const x0 = dir > 0 ? PAGE_W : 0;
    const pageRect: Pt[] = [
      { x: x0, y: 0 },
      { x: x0 + PAGE_W, y: 0 },
      { x: x0 + PAGE_W, y: pageH },
      { x: x0, y: pageH },
    ];
    const remaining = cutPoly(pageRect, m, n, -1);
    const lifted = cutPoly(pageRect, m, n, 1);
    const flap: Pt[] = lifted.map((q) => {
      const s = side(q);
      return { x: q.x - n.x * 2 * s, y: q.y - n.y * 2 * s };
    });

    // Exact 2D affine reflection matrix: mirror across spine, then reflect across fold line
    const a00 = 1 - 2 * n.x * n.x;
    const a01 = -2 * n.x * n.y;
    const a11 = 1 - 2 * n.y * n.y;
    const dDot = 2 * (m.x * n.x + m.y * n.y);
    const cssMatrix = `matrix(${-a00}, ${-a01}, ${a01}, ${a11}, ${
      2 * PAGE_W * a00 + dDot * n.x
    }, ${2 * PAGE_W * a01 + dDot * n.y})`;

    const shadowEnd: Pt = { x: m.x + n.x * 120, y: m.y + n.y * 120 };
    const glossEnd: Pt = { x: m.x - n.x * 120, y: m.y - n.y * 120 };
    const creaseStart: Pt = { x: m.x + n.x * 24, y: m.y + n.y * 24 };
    const creaseEnd: Pt = { x: m.x - n.x * 24, y: m.y - n.y * 24 };

    return {
      dir,
      x0,
      remaining,
      lifted,
      flap,
      cssMatrix,
      m,
      shadowEnd,
      glossEnd,
      creaseStart,
      creaseEnd,
      backSlot: dir > 0 ? slots[i + 2] : slots[i - 1],
    };
  }, [foldState, i, pageH, slots]);

  if (pages.length === 0) return null;

  return (
    <div
      style={{
        background: 'radial-gradient(circle at center, #4A3F33 0%, #0E0C0B 100%)',
      }}
      className="flex min-h-0 flex-1 flex-col select-none text-[#F5F2EC]"
    >
      {/* Top status bar matching Flutter MagazineFlipBook */}
      <div className="flex items-center justify-between gap-3 px-4 py-2">
        <p className="font-mono text-[12px] tracking-[0.04em] text-[#D5AF76] tabular">
          Pages {pageDisplayStart}–{pageDisplayEnd} of {pages.length}
        </p>
        <div className="flex items-center gap-1.5">
          {headerRight}
          <button
            type="button"
            aria-label={sound ? 'Mute page sound' : 'Turn page sound on'}
            title={sound ? 'Mute page sound' : 'Turn page sound on'}
            onClick={() => setSound((s) => !s)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#D5AF76] transition-colors hover:bg-white/10"
          >
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main two-page magazine spread stage */}
      <div
        ref={stageRef}
        className={`relative flex min-h-0 flex-1 items-center justify-center ${
          zoom ? 'overflow-auto p-6' : 'overflow-hidden'
        }`}
      >
        {/* Left/Right edge buttons */}
        {!zoom && (
          <>
            <button
              type="button"
              aria-label="Previous pages"
              disabled={!canTurn(-1)}
              onClick={() => turn(-1)}
              className="absolute left-2 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#D5AF76] transition-colors hover:bg-black/35 disabled:opacity-25 sm:left-4"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Next pages"
              disabled={!canTurn(1)}
              onClick={() => turn(1)}
              className="absolute right-2 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#D5AF76] transition-colors hover:bg-black/35 disabled:opacity-25 sm:right-4"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}

        {/* Scaled book canvas */}
        <div
          style={{
            width: bookW * (zoom ? Math.max(scale * 1.65, 1.05) : scale),
            height: pageH * (zoom ? Math.max(scale * 1.65, 1.05) : scale),
            position: 'relative',
            flexShrink: 0,
          }}
        >
          <div
            ref={bookRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              width: bookW,
              height: pageH,
              transform: `scale(${zoom ? Math.max(scale * 1.65, 1.05) : scale})`,
              transformOrigin: 'top left',
              position: 'relative',
              touchAction: zoom ? 'pan-x pan-y' : 'none',
              cursor: zoom ? 'grab' : foldMath ? 'grabbing' : 'pointer',
              boxShadow:
                '0 16px 30px 2px rgba(0,0,0,0.48), 0 4px 7px rgba(0,0,0,0.22)',
            }}
          >
            {/* Stacked page edges */}
            <BookEdges
              read={spread * 2}
              unread={Math.max(0, pages.length - (spread * 2 + 2))}
              pageH={pageH}
            />

            {/* Left slot underneath */}
            <div style={{ position: 'absolute', left: 0, top: 0, width: PAGE_W, height: pageH }}>
              <BookFace
                page={foldMath && foldMath.dir < 0 ? slots[i - 2] ?? null : slots[i] ?? null}
                left={true}
                pageH={pageH}
                paperBackColor={paperBackColor}
              />
            </div>

            {/* Right slot underneath */}
            <div style={{ position: 'absolute', left: PAGE_W, top: 0, width: PAGE_W, height: pageH }}>
              <BookFace
                page={foldMath && foldMath.dir > 0 ? slots[i + 3] ?? null : slots[i + 1] ?? null}
                left={false}
                pageH={pageH}
                paperBackColor={paperBackColor}
              />
            </div>

            {/* Soft centre spine binding shadow + highlight */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: PAGE_W - 15,
                top: 0,
                width: 30,
                height: pageH,
                pointerEvents: 'none',
                background:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.095) 28%, rgba(0,0,0,0.26) 50%, rgba(0,0,0,0.095) 72%, rgba(0,0,0,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: PAGE_W - 1,
                top: 0,
                width: 2,
                height: pageH,
                pointerEvents: 'none',
                background:
                  'linear-gradient(to right, rgba(255,255,255,0.14), rgba(0,0,0,0))',
              }}
            />

            {/* Active corner-peel polygon fold layers */}
            {foldMath && (
              <>
                {/* Flat remaining half of the turning page */}
                <div
                  style={{
                    position: 'absolute',
                    left: foldMath.dir < 0 ? 0 : PAGE_W,
                    top: 0,
                    width: PAGE_W,
                    height: pageH,
                    clipPath: toClipPolygon(foldMath.remaining, foldMath.x0, 0),
                    pointerEvents: 'none',
                  }}
                >
                  <BookFace
                    page={foldMath.dir > 0 ? slots[i + 1] ?? null : slots[i] ?? null}
                    left={foldMath.dir < 0}
                    pageH={pageH}
                    paperBackColor={paperBackColor}
                  />
                </div>

                {/* Cast shadow + crease on underneath page */}
                <svg
                  width={bookW}
                  height={pageH}
                  viewBox={`0 0 ${bookW} ${pageH}`}
                  className="pointer-events-none absolute inset-0 overflow-visible"
                >
                  <defs>
                    <filter id="cbk-flap-shadow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="12" />
                    </filter>
                    <linearGradient
                      id="cbk-under-grad"
                      gradientUnits="userSpaceOnUse"
                      x1={foldMath.m.x}
                      y1={foldMath.m.y}
                      x2={foldMath.shadowEnd.x}
                      y2={foldMath.shadowEnd.y}
                    >
                      <stop offset="0%" stopColor="rgba(0,0,0,0.50)" />
                      <stop offset="35%" stopColor="rgba(0,0,0,0.19)" />
                      <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                    </linearGradient>
                  </defs>
                  {foldMath.flap.length >= 3 && (
                    <polygon
                      points={foldMath.flap.map((p) => `${p.x},${p.y + 8}`).join(' ')}
                      fill="rgba(0,0,0,0.40)"
                      filter="url(#cbk-flap-shadow)"
                    />
                  )}
                  {foldMath.lifted.length >= 3 && (
                    <polygon
                      points={foldMath.lifted.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="url(#cbk-under-grad)"
                    />
                  )}
                </svg>

                {/* Mirrored folded back-page flap */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    clipPath: toClipPolygon(foldMath.flap),
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transformOrigin: '0 0',
                      transform: foldMath.cssMatrix,
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        left: foldMath.dir > 0 ? 0 : PAGE_W,
                        top: 0,
                        width: PAGE_W,
                        height: pageH,
                      }}
                    >
                      <BookFace
                        page={foldMath.backSlot ?? null}
                        left={foldMath.dir > 0}
                        pageH={pageH}
                        paperBackColor={paperBackColor}
                      />
                    </div>
                  </div>
                </div>

                {/* Gloss sheen and crisp bent-paper crease stroke */}
                <svg
                  width={bookW}
                  height={pageH}
                  viewBox={`0 0 ${bookW} ${pageH}`}
                  className="pointer-events-none absolute inset-0 overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id="cbk-gloss-grad"
                      gradientUnits="userSpaceOnUse"
                      x1={foldMath.m.x}
                      y1={foldMath.m.y}
                      x2={foldMath.glossEnd.x}
                      y2={foldMath.glossEnd.y}
                    >
                      <stop offset="0%" stopColor="rgba(0,0,0,0.25)" />
                      <stop offset="12%" stopColor="rgba(0,0,0,0)" />
                      <stop offset="30%" stopColor="rgba(255,255,255,0.5)" />
                      <stop offset="65%" stopColor="rgba(255,255,255,0)" />
                      <stop offset="100%" stopColor="rgba(0,0,0,0.12)" />
                    </linearGradient>
                    <linearGradient
                      id="cbk-crease-grad"
                      gradientUnits="userSpaceOnUse"
                      x1={foldMath.creaseStart.x}
                      y1={foldMath.creaseStart.y}
                      x2={foldMath.creaseEnd.x}
                      y2={foldMath.creaseEnd.y}
                    >
                      <stop offset="0%" stopColor="rgba(0,0,0,0)" />
                      <stop offset="38%" stopColor="rgba(0,0,0,0.4)" />
                      <stop offset="55%" stopColor="rgba(255,255,255,0.75)" />
                      <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                    </linearGradient>
                  </defs>
                  {foldMath.flap.length >= 3 && (
                    <>
                      <polygon
                        points={foldMath.flap.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="url(#cbk-gloss-grad)"
                      />
                      <polygon
                        points={foldMath.flap.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="url(#cbk-crease-grad)"
                        strokeWidth="1.25"
                      />
                    </>
                  )}
                </svg>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom control bar matching Flutter MagazineFlipBook */}
      <div className="flex items-center gap-1 px-2 py-2 sm:gap-2 sm:px-4">
        <button
          type="button"
          aria-label="First page"
          disabled={!canTurn(-1)}
          onClick={() => jumpToSpread(0)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#D5AF76] hover:bg-white/10 disabled:opacity-30"
        >
          <ChevronsLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="All pages"
          onClick={() => setThumbsOpen(true)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#D5AF76] hover:bg-white/10"
        >
          <LayoutGrid className="h-4 w-4" />
        </button>
        <input
          type="range"
          aria-label="Page spread slider"
          min={0}
          max={Math.max(1, spreadCount - 1)}
          step={1}
          disabled={spreadCount < 2}
          value={spread}
          onChange={(e) => jumpToSpread(Number(e.target.value))}
          className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/20 accent-[#D5AF76] disabled:opacity-40"
        />
        <button
          type="button"
          aria-label={zoom ? 'Stop zooming' : 'Zoom'}
          onClick={() => setZoom((z) => !z)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#D5AF76] hover:bg-white/10"
        >
          {zoom ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
        </button>
        <button
          type="button"
          aria-label="Last page"
          disabled={!canTurn(1)}
          onClick={() => jumpToSpread(spreadCount - 1)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#D5AF76] hover:bg-white/10 disabled:opacity-30"
        >
          <ChevronsRight className="h-5 w-5" />
        </button>
      </div>

      {/* All-pages thumbnail bottom sheet */}
      {thumbsOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Close all pages"
            onClick={() => setThumbsOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 max-h-[72vh] overflow-y-auto border-t border-[#34343B] bg-[#0D0D0E] p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-mono text-[11.5px] tracking-[0.14em] text-[#D5AF76] uppercase">
                All Pages ({pages.length})
              </p>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setThumbsOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center border border-[#34343B] text-[#FAF8F4] hover:border-[#D5AF76]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
              {pages.map((node, idx) => {
                const active = idx === i || idx === i + 1;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      jumpToSpread(Math.floor(idx / 2));
                      setThumbsOpen(false);
                    }}
                    className={`group flex flex-col items-center gap-1.5 border p-1.5 transition-colors ${
                      active
                        ? 'border-[#D5AF76] bg-[#D5AF76]/10'
                        : 'border-[#25211C] hover:border-[#D5AF76]/60'
                    }`}
                  >
                    <div
                      style={{ aspectRatio: String(aspectRatio) }}
                      className="relative w-full overflow-hidden"
                    >
                      <div
                        style={{
                          width: PAGE_W,
                          height: pageH,
                          transformOrigin: 'top left',
                          transform: 'scale(0.22)',
                          pointerEvents: 'none',
                        }}
                      >
                        <BookFace
                          page={node}
                          left={idx % 2 === 1}
                          pageH={pageH}
                          paperBackColor={paperBackColor}
                        />
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#D5AF76]">
                      {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
