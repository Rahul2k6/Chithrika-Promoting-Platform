import { AnimatePresence, motion } from 'framer-motion';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface CinemaFXContextValue {
  /** Triggers Hollywood-grade canvas lightning, volumetric storm flash, shockwave sparks, shattered glass & optional thunder crack on user click. */
  triggerStrike: (withSound?: boolean) => void;
  /** Triggers a snappy RGB horizontal signal glitch for navigation/tab transitions. */
  triggerGlitch: () => void;
  /** True during the brief physical screen shock recoil. */
  isShocking: boolean;
}

const CinemaFXContext = createContext<CinemaFXContextValue>({
  triggerStrike: () => {},
  triggerGlitch: () => {},
  isShocking: false,
});

export function useCinemaFX() {
  return useContext(CinemaFXContext);
}

interface Point {
  x: number;
  y: number;
}

interface BoltSegment {
  a: Point;
  b: Point;
  depth: number;
  width: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface CrackLine {
  points: Point[];
  width: number;
  tint: 'white' | 'cyan' | 'gold';
}

interface GlassShard {
  pts: Point[];
  alpha: number;
  tint: string;
  vx: number;
  vy: number;
  rot: number;
}

/** Synthesizes a brief cinema thunder crack + sub-bass rumble strictly on user click. */
function playSynthesizedThunder() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. White-noise snap crack + filtered thunder roll
    const duration = 1.65;
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const env = Math.pow(1 - i / data.length, 2.2);
      // Slight double-boom envelope
      const crack = i < sampleRate * 0.08 ? 1.4 : 0.72 + 0.28 * Math.sin(i / 650);
      data[i] = (Math.random() * 2 - 1) * env * crack;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(2400, now);
    lowpass.frequency.exponentialRampToValueAtTime(110, now + duration);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(lowpass);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);
    noise.start(now);

    // 2. Sub-bass cinema shock drop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.26, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(subGain);
    subGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.75);

    window.setTimeout(() => {
      void ctx.close();
    }, 2000);
  } catch {
    // Gracefully stay visual-only if audio context is unavailable
  }
}

/** Fractal midpoint-displacement lightning bolt generator. */
function buildFractalBolt(
  start: Point,
  end: Point,
  displacement: number,
  depth: number,
  width: number,
  out: BoltSegment[],
  branchProb = 0.28
) {
  if (depth <= 0) {
    out.push({ a: start, b: end, depth: 0, width });
    return;
  }

  const mid: Point = {
    x: (start.x + end.x) / 2 + (Math.random() - 0.5) * displacement,
    y: (start.y + end.y) / 2 + (Math.random() - 0.5) * (displacement * 0.35),
  };

  buildFractalBolt(start, mid, displacement * 0.52, depth - 1, width, out, branchProb);
  buildFractalBolt(mid, end, displacement * 0.52, depth - 1, width, out, branchProb);

  // Spawn jagged organic forks
  if (depth >= 2 && Math.random() < branchProb) {
    const angle =
      Math.atan2(end.y - start.y, end.x - start.x) +
      (Math.random() < 0.5 ? -1 : 1) * (0.38 + Math.random() * 0.52);
    const len = Math.hypot(end.x - start.x, end.y - start.y) * (0.45 + Math.random() * 0.38);
    const forkEnd: Point = {
      x: mid.x + Math.cos(angle) * len,
      y: mid.y + Math.sin(angle) * len,
    };
    buildFractalBolt(
      mid,
      forkEnd,
      displacement * 0.42,
      Math.max(1, depth - 2),
      Math.max(0.75, width * 0.48),
      out,
      branchProb * 0.45
    );
  }
}

/** Generates organic curved glass cracks & prismatic shard polygons from impact origin. */
function buildGlassShatter(cx: number, cy: number, w: number, h: number) {
  const maxR = Math.hypot(w, h) * 0.72;
  const spokeCount = 13;
  const cracks: CrackLine[] = [];
  const rings: Point[][] = [[], [], []];
  const shards: GlassShard[] = [];

  for (let i = 0; i < spokeCount; i += 1) {
    const baseAngle =
      (i / spokeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
    const pts: Point[] = [{ x: cx, y: cy }];
    let curAngle = baseAngle;
    let dist = 0;
    const ringHits = [
      42 + Math.random() * 34,
      128 + Math.random() * 76,
      275 + Math.random() * 140,
    ];

    for (let step = 0; step < 6; step += 1) {
      dist += (step === 0 ? 52 : 92) + Math.random() * 68;
      if (dist > maxR) break;
      curAngle += (Math.random() - 0.5) * 0.16;
      const p: Point = {
        x: cx + Math.cos(curAngle) * dist,
        y: cy + Math.sin(curAngle) * dist,
      };
      pts.push(p);

      // Capture connecting ring vertices
      for (let r = 0; r < 3; r += 1) {
        if (!rings[r][i] && dist >= ringHits[r]) {
          rings[r][i] = p;
        }
      }

      // Secondary hairline fracture spur
      if (step >= 1 && step <= 3 && Math.random() < 0.65) {
        const spurAngle =
          curAngle + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.55);
        const spurLen = 40 + Math.random() * 110;
        cracks.push({
          points: [
            p,
            {
              x: p.x + Math.cos(spurAngle) * spurLen * 0.55 + (Math.random() - 0.5) * 14,
              y: p.y + Math.sin(spurAngle) * spurLen * 0.55 + (Math.random() - 0.5) * 14,
            },
            {
              x: p.x + Math.cos(spurAngle) * spurLen,
              y: p.y + Math.sin(spurAngle) * spurLen,
            },
          ],
          width: 0.75 + Math.random() * 0.5,
          tint: Math.random() < 0.4 ? 'cyan' : 'white',
        });
      }
    }

    cracks.push({
      points: pts,
      width: 1.15 + Math.random() * 0.85,
      tint: i % 4 === 0 ? 'gold' : i % 3 === 0 ? 'cyan' : 'white',
    });
  }

  // Concentric spiderweb shatter bridges + reflective triangular glass panes
  rings.forEach((ringPts, rIdx) => {
    for (let i = 0; i < spokeCount; i += 1) {
      const a = ringPts[i];
      const b = ringPts[(i + 1) % spokeCount];
      if (!a || !b) continue;
      if (rIdx === 2 && Math.random() < 0.42) continue;
      cracks.push({
        points: [a, b],
        width: rIdx === 0 ? 1.2 : 0.85,
        tint: rIdx === 0 ? 'white' : Math.random() < 0.5 ? 'cyan' : 'gold',
      });

      if (rIdx < 2 && Math.random() < 0.58) {
        const inner = rIdx === 0 ? { x: cx, y: cy } : rings[rIdx - 1][i];
        if (!inner) continue;
        shards.push({
          pts: [inner, a, b],
          alpha: 0.08 + Math.random() * 0.14,
          tint: Math.random() < 0.55 ? '210,236,255' : '229,207,160',
          vx: ((a.x + b.x) / 2 - cx) * 0.04,
          vy: ((a.y + b.y) / 2 - cy) * 0.04 + 0.6,
          rot: (Math.random() - 0.5) * 0.008,
        });
      }
    }
  });

  return { cracks, shards };
}

export function CinemaFXProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const [glitchPulse, setGlitchPulse] = useState(0);
  const [isShocking, setIsShocking] = useState(false);
  const glitchTimer = useRef<number | null>(null);
  const shockTimer = useRef<number | null>(null);

  const prefersReducedMotion = useCallback(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const triggerGlitch = useCallback(() => {
    if (prefersReducedMotion()) return;
    setGlitchPulse((n) => n + 1);
    if (glitchTimer.current) window.clearTimeout(glitchTimer.current);
    glitchTimer.current = window.setTimeout(() => setGlitchPulse(0), 300);
  }, [prefersReducedMotion]);

  const triggerStrike = useCallback(
    (withSound = false) => {
      if (prefersReducedMotion()) return;
      if (withSound) playSynthesizedThunder();

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Randomize storm strike origin & glass impact coordinate
      const startX = w * (0.28 + Math.random() * 0.44);
      const impactX = w * (0.34 + Math.random() * 0.32);
      const impactY = h * (0.42 + Math.random() * 0.24);

      const mainBolt: BoltSegment[] = [];
      buildFractalBolt(
        { x: startX, y: -12 },
        { x: impactX, y: impactY },
        Math.min(w, h) * 0.22,
        6,
        3.8,
        mainBolt,
        0.48
      );

      // Secondary after-discharge bolt for realism
      const secondaryBolt: BoltSegment[] = [];
      buildFractalBolt(
        { x: startX + (Math.random() - 0.5) * 90, y: -12 },
        { x: impactX + (Math.random() - 0.5) * 40, y: impactY },
        Math.min(w, h) * 0.16,
        5,
        2.1,
        secondaryBolt,
        0.28
      );

      const { cracks, shards } = buildGlassShatter(impactX, impactY, w, h);

      // High-energy molten spark burst
      const sparks: SparkParticle[] = Array.from({ length: 72 }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 14;
        return {
          x: impactX,
          y: impactY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          life: 0,
          maxLife: 340 + Math.random() * 680,
          size: 1 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#DCEEFF' : '#E5CFA0',
        };
      });

      // Trigger synced micro-shake + RGB tear right on return stroke
      setIsShocking(true);
      triggerGlitch();
      if (shockTimer.current) window.clearTimeout(shockTimer.current);
      shockTimer.current = window.setTimeout(() => setIsShocking(false), 480);

      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      const startTime = performance.now();
      const totalDuration = 1550;

      const drawBolt = (
        segments: BoltSegment[],
        alpha: number,
        progressCap = 1
      ) => {
        if (alpha <= 0.01) return;
        const maxCount = Math.floor(segments.length * progressCap);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer electric cyan plasma halo
        ctx.strokeStyle = `rgba(130, 200, 255, ${alpha * 0.42})`;
        ctx.shadowColor = '#7FC4FF';
        ctx.shadowBlur = 28;
        for (let i = 0; i < maxCount; i += 1) {
          const seg = segments[i];
          ctx.lineWidth = seg.width * 4.4;
          ctx.beginPath();
          ctx.moveTo(seg.a.x, seg.a.y);
          ctx.lineTo(seg.b.x, seg.b.y);
          ctx.stroke();
        }

        // Mid champagne-white energy sheath
        ctx.strokeStyle = `rgba(229, 207, 160, ${alpha * 0.7})`;
        ctx.shadowBlur = 12;
        for (let i = 0; i < maxCount; i += 1) {
          const seg = segments[i];
          ctx.lineWidth = seg.width * 1.9;
          ctx.beginPath();
          ctx.moveTo(seg.a.x, seg.a.y);
          ctx.lineTo(seg.b.x, seg.b.y);
          ctx.stroke();
        }

        // Blinding white-hot filament core
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 6;
        for (let i = 0; i < maxCount; i += 1) {
          const seg = segments[i];
          ctx.lineWidth = Math.max(0.65, seg.width * 0.85);
          ctx.beginPath();
          ctx.moveTo(seg.a.x, seg.a.y);
          ctx.lineTo(seg.b.x, seg.b.y);
          ctx.stroke();
        }
        ctx.restore();
      };

      const frame = (now: number) => {
        const elapsed = now - startTime;
        if (elapsed >= totalDuration) {
          ctx.clearRect(0, 0, w, h);
          rafRef.current = null;
          return;
        }

        ctx.clearRect(0, 0, w, h);

        // 1. Volumetric storm cloud flash & horizon illumination
        let flashAlpha = 0;
        if (elapsed < 90) flashAlpha = (elapsed / 90) * 0.45;
        else if (elapsed < 180) flashAlpha = 0.72 * (1 - (elapsed - 90) / 140);
        else if (elapsed > 230 && elapsed < 310)
          flashAlpha = 0.42 * (1 - (elapsed - 230) / 80);

        if (flashAlpha > 0.01) {
          const grad = ctx.createRadialGradient(
            startX,
            0,
            10,
            impactX,
            impactY * 0.55,
            Math.max(w, h) * 0.92
          );
          grad.addColorStop(0, `rgba(235, 246, 255, ${flashAlpha * 0.85})`);
          grad.addColorStop(0.28, `rgba(170, 212, 255, ${flashAlpha * 0.35})`);
          grad.addColorStop(0.55, `rgba(201, 172, 119, ${flashAlpha * 0.14})`);
          grad.addColorStop(1, 'rgba(7, 6, 5, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Stepped leader descent (0..85ms) -> full return stroke -> double flicker
        if (elapsed < 85) {
          drawBolt(mainBolt, 0.95, Math.min(1, elapsed / 75));
        } else if (elapsed < 220) {
          const a = 1 - (elapsed - 85) / 160;
          drawBolt(mainBolt, a, 1);
        } else if (elapsed > 245 && elapsed < 340) {
          drawBolt(secondaryBolt, 0.85 * (1 - (elapsed - 245) / 95), 1);
        } else if (elapsed > 380 && elapsed < 445) {
          drawBolt(mainBolt, 0.52 * (1 - (elapsed - 380) / 65), 1);
        }

        // 3. Expanding crisp impact shockwave rings
        if (elapsed > 75 && elapsed < 660) {
          const t = (elapsed - 75) / 585;
          const ease = 1 - Math.pow(1 - t, 3);
          const radius = 16 + ease * Math.max(w, h) * 0.52;
          const ringAlpha = (1 - t) * 0.85;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath();
          ctx.arc(impactX, impactY, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(220, 238, 255, ${ringAlpha})`;
          ctx.lineWidth = Math.max(0.8, (1 - t) * 5);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(impactX, impactY, radius * 0.78, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(229, 207, 160, ${ringAlpha * 0.65})`;
          ctx.lineWidth = Math.max(0.5, (1 - t) * 2.5);
          ctx.stroke();
          ctx.restore();
        }

        // 4. Shattered glass fissures & prismatic pane reflections (appear at impact)
        if (elapsed > 75) {
          const crackAge = elapsed - 75;
          let crackAlpha = 0;
          if (crackAge < 90) crackAlpha = crackAge / 90;
          else if (crackAge < 620) crackAlpha = 0.96;
          else crackAlpha = Math.max(0, 1 - (crackAge - 620) / 850);

          if (crackAlpha > 0.01) {
            // Subtle impact flash bloom
            if (crackAge < 260) {
              const bAlpha = (1 - crackAge / 260) * 0.82;
              const ig = ctx.createRadialGradient(
                impactX,
                impactY,
                4,
                impactX,
                impactY,
                190
              );
              ig.addColorStop(0, `rgba(255, 255, 255, ${bAlpha})`);
              ig.addColorStop(0.35, `rgba(205, 234, 255, ${bAlpha * 0.45})`);
              ig.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = ig;
              ctx.fillRect(impactX - 200, impactY - 200, 400, 400);
            }

            // Reflective fractured glass shards
            const drift = Math.max(0, (crackAge - 280) / 900);
            for (const s of shards) {
              ctx.beginPath();
              ctx.moveTo(s.pts[0].x + s.vx * drift * 12, s.pts[0].y + s.vy * drift * 18);
              ctx.lineTo(s.pts[1].x + s.vx * drift * 12, s.pts[1].y + s.vy * drift * 18);
              ctx.lineTo(s.pts[2].x + s.vx * drift * 12, s.pts[2].y + s.vy * drift * 18);
              ctx.closePath();
              ctx.fillStyle = `rgba(${s.tint}, ${s.alpha * crackAlpha})`;
              ctx.fill();
            }

            // Crisp dark undercut shadow for real glass thickness
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (const c of cracks) {
              ctx.beginPath();
              c.points.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.strokeStyle = `rgba(0, 0, 0, ${crackAlpha * 0.65})`;
              ctx.lineWidth = c.width + 1.4;
              ctx.stroke();
            }

            // Specular edge glint with subtle cyan / gold prism dispersion
            for (const c of cracks) {
              ctx.beginPath();
              c.points.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              const color =
                c.tint === 'cyan'
                  ? `rgba(210, 238, 255, ${crackAlpha * 0.92})`
                  : c.tint === 'gold'
                    ? `rgba(240, 218, 174, ${crackAlpha * 0.88})`
                    : `rgba(255, 255, 255, ${crackAlpha})`;
              ctx.strokeStyle = color;
              ctx.lineWidth = c.width;
              ctx.stroke();
            }
          }
        }

        // 5. Incandescent molten sparks bursting from impact
        if (elapsed > 75) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const sp of sparks) {
            sp.life += 16.6;
            if (sp.life > sp.maxLife) continue;
            const prevX = sp.x;
            const prevY = sp.y;
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.vx *= 0.955;
            sp.vy = sp.vy * 0.96 + 0.24; // gravity

            const a = 1 - sp.life / sp.maxLife;
            ctx.strokeStyle =
              sp.color === '#DCEEFF'
                ? `rgba(220, 238, 255, ${a})`
                : `rgba(235, 206, 148, ${a})`;
            ctx.lineWidth = sp.size;
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(sp.x, sp.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        rafRef.current = requestAnimationFrame(frame);
      };

      rafRef.current = requestAnimationFrame(frame);
    },
    [prefersReducedMotion, triggerGlitch]
  );

  // Brief crisp opening silent thunder arrival
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const t = window.setTimeout(() => {
      triggerStrike(false);
    }, 520);
    return () => {
      window.clearTimeout(t);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (glitchTimer.current) window.clearTimeout(glitchTimer.current);
      if (shockTimer.current) window.clearTimeout(shockTimer.current);
    };
  }, [prefersReducedMotion, triggerStrike]);

  const value = useMemo(
    () => ({ triggerStrike, triggerGlitch, isShocking }),
    [triggerStrike, triggerGlitch, isShocking]
  );

  return (
    <CinemaFXContext.Provider value={value}>
      <div className={isShocking ? 'cinema-shock-active' : ''}>{children}</div>

      {/* High-FPS Canvas Thunder, Shockwave, Sparks & Glass Shatter Engine */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[92] h-full w-full"
      />

      {/* Crisp horizontal chromatic glitch tear bands */}
      <AnimatePresence>
        {glitchPulse > 0 && (
          <motion.div
            key={glitchPulse}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.35, 0.85, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, times: [0, 0.16, 0.45, 0.72, 1] }}
            className="pointer-events-none fixed inset-0 z-[88] overflow-hidden"
            aria-hidden="true"
          >
            <div className="scanlines absolute inset-0 opacity-65" />
            <motion.div
              initial={{ x: '-5%' }}
              animate={{ x: ['5%', '-4%', '2%', '0%'] }}
              transition={{ duration: 0.26 }}
              className="absolute inset-x-0 top-[24%] h-6 bg-gradient-to-r from-[#87CEFA]/32 via-white/15 to-[#C9AC77]/28 mix-blend-screen"
            />
            <motion.div
              initial={{ x: '6%' }}
              animate={{ x: ['-6%', '3%', '0%'] }}
              transition={{ duration: 0.24 }}
              className="absolute inset-x-0 top-[58%] h-3 bg-gradient-to-r from-[#C9AC77]/40 via-white/30 to-[#87CEFA]/30 mix-blend-screen"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </CinemaFXContext.Provider>
  );
}
