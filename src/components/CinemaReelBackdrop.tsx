import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { MEDIA_ASSETS } from '../data/studioData';
import { CINEMA_EASE } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

export interface ReelSlide {
  id: string;
  label: string;
  src: string;
  alt: string;
  motionClass: 'reel-motion-0' | 'reel-motion-1' | 'reel-motion-2';
}

export const SHOWREEL_SLIDES: ReelSlide[] = [
  {
    id: 'set',
    label: '01 Soundstage',
    src: MEDIA_ASSETS.heroCinemaSet,
    alt: 'Cinema soundstage illuminated by warm tungsten backlight',
    motionClass: 'reel-motion-0',
  },
  {
    id: 'rig',
    label: '02 Cinema Rig',
    src: MEDIA_ASSETS.cameraRig,
    alt: 'Matte-black cinema camera rig framed against obsidian light',
    motionClass: 'reel-motion-1',
  },
  {
    id: 'monitor',
    label: '03 CineLink',
    src: MEDIA_ASSETS.directorSet,
    alt: 'Director watching live wireless field monitor on set',
    motionClass: 'reel-motion-2',
  },
  {
    id: 'horizon',
    label: '04 Location',
    src: MEDIA_ASSETS.offlineFilmmaker,
    alt: 'Independent filmmaker working on location at golden hour',
    motionClass: 'reel-motion-0',
  },
];

interface CinemaReelBackdropProps {
  slides?: ReelSlide[];
  activeIndex?: number;
  onIndexChange?: (idx: number) => void;
  paused?: boolean;
  intervalMs?: number;
  opacityClass?: string;
  showSweep?: boolean;
}

/**
 * GPU-composited looping cinema showreel backdrop.
 * Cycles smoothly across high-resolution frames with alternating dolly/pan motion
 * and soft anamorphic light sweeps to create a film-trailer atmosphere without CPU lag.
 */
export function CinemaReelBackdrop({
  slides = SHOWREEL_SLIDES,
  activeIndex: controlledIndex,
  onIndexChange,
  paused = false,
  intervalMs = 5200,
  opacityClass = 'opacity-60',
  showSweep = true,
}: CinemaReelBackdropProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const currentIdx = controlledIndex ?? internalIndex;
  const activeSlide = slides[currentIdx % slides.length];

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      const next = (currentIdx + 1) % slides.length;
      if (onIndexChange) {
        onIndexChange(next);
      } else {
        setInternalIndex(next);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [currentIdx, intervalMs, onIndexChange, paused, slides.length]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#070605]"
    >
      <AnimatePresence mode="sync">
        <motion.div
          key={activeSlide.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.35, ease: CINEMA_EASE }}
          className="absolute inset-0"
        >
          <div className={`${activeSlide.motionClass} h-full w-full`}>
            <SafeImage
              src={activeSlide.src}
              alt={activeSlide.alt}
              loading="eager"
              dark
              className={`h-full w-full object-cover ${opacityClass}`}
            />
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Atmospheric vignette & cinema grading scrim */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#070605]/72 via-[#070605]/36 to-[#070605]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,6,5,0.12)_0%,rgba(7,6,5,0.86)_78%)]" />

      {/* Optical anamorphic warm light sweep */}
      {showSweep && (
        <div className="anamorphic-sweep absolute inset-y-0 left-0 w-[34%] bg-gradient-to-r from-transparent via-[#E5CFA0]/[0.12] to-transparent" />
      )}

      {/* Subtle texture */}
      <div className="film-grain absolute inset-0 opacity-[0.045]" />
      <div className="scanlines absolute inset-0 opacity-20" />
    </div>
  );
}
