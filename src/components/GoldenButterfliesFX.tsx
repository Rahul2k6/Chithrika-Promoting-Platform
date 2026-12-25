import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';

interface FlightSpec {
  id: number;
  startX: string;
  startY: string;
  midX1: string;
  midY1: string;
  midX2: string;
  midY2: string;
  endX: string;
  endY: string;
  delay: number;
  duration: number;
  scale: number;
  flapSpeed: number;
  angleStart: number;
  angleMid: number;
  angleEnd: number;
  hue: 'champagne' | 'amber' | 'ivory';
}

const BURST_INTERVAL_MS = 30_000;
const INITIAL_DELAY_MS = 1_800;
const BURST_LIFETIME_MS = 11_500;

const FLIGHT_PATTERNS: FlightSpec[][] = [
  [
    {
      id: 1,
      startX: '-8vw',
      startY: '72vh',
      midX1: '24vw',
      midY1: '50vh',
      midX2: '64vw',
      midY2: '28vh',
      endX: '112vw',
      endY: '16vh',
      delay: 0,
      duration: 7.4,
      scale: 1.05,
      flapSpeed: 0.42,
      angleStart: -22,
      angleMid: -16,
      angleEnd: -10,
      hue: 'champagne',
    },
    {
      id: 2,
      startX: '-10vw',
      startY: '58vh',
      midX1: '28vw',
      midY1: '36vh',
      midX2: '62vw',
      midY2: '44vh',
      endX: '110vw',
      endY: '24vh',
      delay: 0.55,
      duration: 7.8,
      scale: 0.78,
      flapSpeed: 0.36,
      angleStart: -18,
      angleMid: 8,
      angleEnd: -14,
      hue: 'amber',
    },
    {
      id: 3,
      startX: '-12vw',
      startY: '82vh',
      midX1: '20vw',
      midY1: '66vh',
      midX2: '58vw',
      midY2: '38vh',
      endX: '108vw',
      endY: '28vh',
      delay: 1.15,
      duration: 8.1,
      scale: 0.66,
      flapSpeed: 0.34,
      angleStart: -24,
      angleMid: -20,
      angleEnd: -8,
      hue: 'ivory',
    },
    {
      id: 4,
      startX: '108vw',
      startY: '68vh',
      midX1: '74vw',
      midY1: '48vh',
      midX2: '36vw',
      midY2: '26vh',
      endX: '-10vw',
      endY: '18vh',
      delay: 1.6,
      duration: 7.9,
      scale: 0.92,
      flapSpeed: 0.4,
      angleStart: 20,
      angleMid: 14,
      angleEnd: 10,
      hue: 'amber',
    },
    {
      id: 5,
      startX: '-8vw',
      startY: '36vh',
      midX1: '32vw',
      midY1: '20vh',
      midX2: '70vw',
      midY2: '34vh',
      endX: '112vw',
      endY: '14vh',
      delay: 2.05,
      duration: 7.5,
      scale: 0.72,
      flapSpeed: 0.38,
      angleStart: -12,
      angleMid: 12,
      angleEnd: -16,
      hue: 'champagne',
    },
    {
      id: 6,
      startX: '-10vw',
      startY: '64vh',
      midX1: '36vw',
      midY1: '44vh',
      midX2: '76vw',
      midY2: '18vh',
      endX: '112vw',
      endY: '8vh',
      delay: 2.55,
      duration: 7.6,
      scale: 0.6,
      flapSpeed: 0.32,
      angleStart: -20,
      angleMid: -22,
      angleEnd: -14,
      hue: 'ivory',
    },
  ],
  [
    {
      id: 1,
      startX: '110vw',
      startY: '76vh',
      midX1: '72vw',
      midY1: '52vh',
      midX2: '32vw',
      midY2: '30vh',
      endX: '-12vw',
      endY: '12vh',
      delay: 0,
      duration: 7.8,
      scale: 1.0,
      flapSpeed: 0.4,
      angleStart: 22,
      angleMid: 18,
      angleEnd: 12,
      hue: 'champagne',
    },
    {
      id: 2,
      startX: '108vw',
      startY: '42vh',
      midX1: '68vw',
      midY1: '22vh',
      midX2: '34vw',
      midY2: '38vh',
      endX: '-10vw',
      endY: '26vh',
      delay: 0.65,
      duration: 7.6,
      scale: 0.76,
      flapSpeed: 0.35,
      angleStart: 16,
      angleMid: -10,
      angleEnd: 8,
      hue: 'amber',
    },
    {
      id: 3,
      startX: '-8vw',
      startY: '62vh',
      midX1: '30vw',
      midY1: '38vh',
      midX2: '66vw',
      midY2: '24vh',
      endX: '110vw',
      endY: '14vh',
      delay: 1.25,
      duration: 7.7,
      scale: 0.88,
      flapSpeed: 0.39,
      angleStart: -18,
      angleMid: -14,
      angleEnd: -8,
      hue: 'ivory',
    },
    {
      id: 4,
      startX: '112vw',
      startY: '56vh',
      midX1: '76vw',
      midY1: '34vh',
      midX2: '40vw',
      midY2: '22vh',
      endX: '-10vw',
      endY: '32vh',
      delay: 1.85,
      duration: 8.0,
      scale: 0.68,
      flapSpeed: 0.33,
      angleStart: 18,
      angleMid: 6,
      angleEnd: -6,
      hue: 'champagne',
    },
    {
      id: 5,
      startX: '-10vw',
      startY: '78vh',
      midX1: '28vw',
      midY1: '58vh',
      midX2: '64vw',
      midY2: '42vh',
      endX: '112vw',
      endY: '20vh',
      delay: 2.35,
      duration: 7.9,
      scale: 0.64,
      flapSpeed: 0.36,
      angleStart: -22,
      angleMid: -14,
      angleEnd: -12,
      hue: 'amber',
    },
  ],
];

const PALETTES = {
  champagne: {
    wingStart: '#FBF3DE',
    wingMid: '#E5CFA0',
    wingEnd: '#B38E4C',
    halo: 'rgba(229, 207, 160, 0.55)',
    spark: '#F7E7BE',
  },
  amber: {
    wingStart: '#FCEAB8',
    wingMid: '#F0BC5A',
    wingEnd: '#AE7622',
    halo: 'rgba(240, 188, 90, 0.55)',
    spark: '#FFD57E',
  },
  ivory: {
    wingStart: '#FFFDF7',
    wingMid: '#EBD9B2',
    wingEnd: '#C9AC77',
    halo: 'rgba(245, 232, 200, 0.5)',
    spark: '#FFF4D8',
  },
} as const;

const SPARKLE_OFFSETS = [
  { x: -18, y: 12, size: 3.5, delay: 0 },
  { x: -34, y: 20, size: 2.5, delay: 0.18 },
  { x: -50, y: 10, size: 3, delay: 0.36 },
  { x: -64, y: 24, size: 2, delay: 0.54 },
  { x: -80, y: 16, size: 2.5, delay: 0.72 },
];

function ButterflyGlyph({
  hue,
  flapSpeed,
  goingLeft,
  idSuffix,
}: {
  hue: FlightSpec['hue'];
  flapSpeed: number;
  goingLeft: boolean;
  idSuffix: string;
}) {
  const palette = PALETTES[hue];
  const gradId = `bf-grad-${idSuffix}`;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{
        perspective: '220px',
        transform: goingLeft ? 'scaleX(-1)' : undefined,
      }}
    >
      {/* Warm amber/champagne ambient halo */}
      <div
        aria-hidden="true"
        className="absolute h-16 w-16 rounded-full blur-xl"
        style={{ backgroundColor: palette.halo }}
      />

      {/* Trailing light dust sparkles */}
      {SPARKLE_OFFSETS.map((s, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="butterfly-sparkle absolute rounded-full"
          style={{
            width: s.size,
            height: s.size,
            left: `calc(50% + ${s.x}px)`,
            top: `calc(50% + ${s.y}px)`,
            backgroundColor: palette.spark,
            boxShadow: `0 0 8px 1px ${palette.halo}`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}

      {/* Sculpted golden SVG butterfly with independent 3D flapping wings */}
      <div className="relative h-12 w-14" style={{ transformStyle: 'preserve-3d' }}>
        <svg
          viewBox="0 0 64 52"
          className="h-full w-full overflow-visible drop-shadow-[0_0_10px_rgba(229,207,160,0.75)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={palette.wingStart} stopOpacity="0.96" />
              <stop offset="52%" stopColor={palette.wingMid} stopOpacity="0.88" />
              <stop offset="100%" stopColor={palette.wingEnd} stopOpacity="0.72" />
            </linearGradient>
          </defs>

          {/* Left wing pair */}
          <g
            className="butterfly-wing-left"
            style={{
              transformOrigin: '32px 26px',
              animationDuration: `${flapSpeed}s`,
            }}
          >
            <path
              d="M31 24 C23 8, 6 4, 4 17 C2 26, 16 30, 31 27 Z"
              fill={`url(#${gradId})`}
              stroke={palette.wingStart}
              strokeWidth="0.6"
              strokeOpacity="0.85"
            />
            <path
              d="M31 27 C22 29, 10 34, 13 43 C16 49, 28 41, 31 31 Z"
              fill={`url(#${gradId})`}
              stroke={palette.wingStart}
              strokeWidth="0.5"
              strokeOpacity="0.7"
            />
            <path
              d="M30 24 C22 17, 13 13, 8 15"
              fill="none"
              stroke="#7A5A20"
              strokeWidth="0.45"
              strokeOpacity="0.4"
            />
          </g>

          {/* Right wing pair */}
          <g
            className="butterfly-wing-right"
            style={{
              transformOrigin: '32px 26px',
              animationDuration: `${flapSpeed}s`,
            }}
          >
            <path
              d="M33 24 C41 8, 58 4, 60 17 C62 26, 48 30, 33 27 Z"
              fill={`url(#${gradId})`}
              stroke={palette.wingStart}
              strokeWidth="0.6"
              strokeOpacity="0.85"
            />
            <path
              d="M33 27 C42 29, 54 34, 51 43 C48 49, 36 41, 33 31 Z"
              fill={`url(#${gradId})`}
              stroke={palette.wingStart}
              strokeWidth="0.5"
              strokeOpacity="0.7"
            />
            <path
              d="M34 24 C42 17, 51 13, 56 15"
              fill="none"
              stroke="#7A5A20"
              strokeWidth="0.45"
              strokeOpacity="0.4"
            />
          </g>

          {/* Delicate luminous thorax & antennae */}
          <ellipse cx="32" cy="26" rx="1.6" ry="7.5" fill="#FFF4D8" />
          <path
            d="M31.2 19 C29.5 14, 27.5 12, 26.2 11.5 M32.8 19 C34.5 14, 36.5 12, 37.8 11.5"
            fill="none"
            stroke="#E5CFA0"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

/**
 * Ambient non-interactive flock of glowing golden butterflies that glide
 * across the viewport in staggered cinematic arcs every 30 seconds.
 * Clears cleanly between bursts and pauses automatically under reduced motion.
 */
export function GoldenButterfliesFX() {
  const [burstId, setBurstId] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setBurstId(null);
      return;
    }

    let count = 0;
    let clearTimer: number | undefined;

    const triggerBurst = () => {
      count += 1;
      setBurstId(count);
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setBurstId(null);
      }, BURST_LIFETIME_MS);
    };

    const initialTimer = window.setTimeout(triggerBurst, INITIAL_DELAY_MS);
    const intervalTimer = window.setInterval(triggerBurst, BURST_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [reducedMotion]);

  const flock = useMemo(() => {
    if (burstId === null) return [];
    return FLIGHT_PATTERNS[(burstId - 1) % FLIGHT_PATTERNS.length];
  }, [burstId]);

  if (reducedMotion || burstId === null) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden"
    >
      {/* Gentle atmospheric warm champagne shimmer pulse across the scene */}
      <motion.div
        key={`shimmer-${burstId}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.14, 0.06, 0.12, 0] }}
        transition={{ duration: 9.5, ease: 'easeInOut' }}
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(229,207,160,0.42)_0%,rgba(240,188,90,0.12)_42%,transparent_72%)]"
      />

      {/* Staggered gliding butterfly arcs */}
      {flock.map((spec) => {
        const goingLeft = parseFloat(spec.endX) < parseFloat(spec.startX);
        return (
          <motion.div
            key={`${burstId}-${spec.id}`}
            initial={{
              x: spec.startX,
              y: spec.startY,
              scale: spec.scale * 0.85,
              rotate: spec.angleStart,
              opacity: 0,
            }}
            animate={{
              x: [spec.startX, spec.midX1, spec.midX2, spec.endX],
              y: [spec.startY, spec.midY1, spec.midY2, spec.endY],
              scale: [
                spec.scale * 0.85,
                spec.scale * 1.06,
                spec.scale * 0.94,
                spec.scale * 0.8,
              ],
              rotate: [
                spec.angleStart,
                spec.angleMid,
                spec.angleMid * -0.5,
                spec.angleEnd,
              ],
              opacity: [0, 0.95, 0.92, 0],
            }}
            transition={{
              duration: spec.duration,
              delay: spec.delay,
              ease: [0.35, 0.05, 0.35, 0.95],
              opacity: {
                times: [0, 0.14, 0.84, 1],
                duration: spec.duration,
                delay: spec.delay,
              },
            }}
            className="absolute left-0 top-0 will-change-transform"
          >
            <ButterflyGlyph
              hue={spec.hue}
              flapSpeed={spec.flapSpeed}
              goingLeft={goingLeft}
              idSuffix={`${burstId}-${spec.id}`}
            />
          </motion.div>
        );
      })}
    </div>
  );
}
