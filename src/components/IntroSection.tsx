import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowDown,
  Download,
  Pause,
  Play,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { RELEASE_CONFIG } from '../config/release';
import { MEDIA_ASSETS } from '../data/studioData';
import { CinemaReelBackdrop, SHOWREEL_SLIDES } from './CinemaReelBackdrop';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE } from './MotionPrimitives';

export function IntroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [reelIndex, setReelIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1, 1.1]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 0.72], ['0px', '42px']);

  return (
    <section
      id="intro"
      ref={sectionRef}
      className="relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-[#070605] text-[#F5F2EC]"
    >
      {/* Looping full-bleed cinema showreel background */}
      <motion.div
        style={{ y: bgY, scale: bgScale }}
        className="absolute inset-0"
      >
        <CinemaReelBackdrop
          activeIndex={reelIndex}
          onIndexChange={setReelIndex}
          paused={paused}
          intervalMs={4800}
          opacityClass="opacity-62"
        />
      </motion.div>

      {/* Theatrical 2.39:1 cinema letterbox shutter opening */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 1.05, ease: CINEMA_EASE }}
        style={{ transformOrigin: 'top center' }}
        className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[14vh] bg-[#040302]"
      />
      <motion.div
        aria-hidden="true"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 1.05, ease: CINEMA_EASE }}
        style={{ transformOrigin: 'bottom center' }}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[14vh] bg-[#040302]"
      />

      {/* Precision camera viewfinder frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 bottom-8 top-24 hidden lg:block lg:inset-x-10"
      >
        <span className="absolute left-0 top-0 h-7 w-7 border-l border-t border-[#C9AC77]/55" />
        <span className="absolute right-0 top-0 h-7 w-7 border-r border-t border-[#C9AC77]/55" />
        <span className="absolute bottom-0 left-0 h-7 w-7 border-b border-l border-[#C9AC77]/55" />
        <span className="absolute bottom-0 right-0 h-7 w-7 border-b border-r border-[#C9AC77]/55" />
        <div className="absolute left-5 top-4 flex items-center gap-3 font-mono text-[11px] text-[#B8B1A5]">
          <span className="text-[#C9AC77]">TC</span>
          <LiveTimecode className="text-[#FAF8F4]" />
          <span>·</span>
          <span>24 FPS</span>
        </div>
        <div className="absolute right-5 top-4 font-mono text-[11px] text-[#B8B1A5]">
          2.39 : 1 · {RELEASE_CONFIG.version}
        </div>
      </div>

      {/* Theatrical opening title lockup */}
      <motion.div
        style={{ opacity: contentOpacity, y: contentY }}
        className="relative z-10 mx-auto flex w-full max-w-[1000px] flex-col items-center px-5 pb-24 pt-24 text-center sm:px-6 sm:pt-28"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.82, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, ease: CINEMA_EASE }}
          className="relative mb-6 flex items-center justify-center sm:mb-7"
        >
          <div
            aria-hidden="true"
            className="download-halo absolute inset-0 scale-[1.85] rounded-full bg-[#C9AC77]/22 blur-3xl"
          />
          <div className="relative h-24 w-24 sm:h-36 sm:w-36">
            <img
              src={MEDIA_ASSETS.logo}
              alt="Chithrika golden fountain pen nib and cinema reel emblem"
              referrerPolicy="no-referrer"
              className="logo-screen h-full w-full object-contain drop-shadow-[0_0_38px_rgba(201,172,119,0.4)]"
            />
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.14, ease: CINEMA_EASE }}
          className="font-mono text-[10.5px] tracking-[0.2em] text-[#E5CFA0] uppercase sm:text-[11.5px] sm:tracking-[0.26em]"
        >
          Android Filmmaking Studio · {RELEASE_CONFIG.version}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 20, scale: 1.04 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.95, delay: 0.22, ease: CINEMA_EASE }}
          className="mt-4 font-serif text-[clamp(2.35rem,10vw,7.4rem)] font-medium leading-[0.95] tracking-[0.12em] text-[#FAF8F4] uppercase sm:tracking-[0.2em]"
        >
          Chithrika
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.36, ease: CINEMA_EASE }}
          className="mt-4 font-serif text-[clamp(1.25rem,2.7vw,2.15rem)] font-normal italic tracking-[0.04em] text-[#C9AC77]"
        >
          Write. Shoot. Direct. Cut.
        </motion.p>

        {/* Highlighted direct download action right in the intro */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: CINEMA_EASE }}
          className="mt-10 flex w-full flex-col items-center justify-center gap-4 sm:w-auto sm:flex-row"
        >
          <div className="relative w-full sm:w-auto">
            <div
              aria-hidden="true"
              className="download-halo pointer-events-none absolute -inset-1.5 bg-[#C9AC77]/35 blur-xl"
            />
            <a
              href={RELEASE_CONFIG.apkUrl}
              download={RELEASE_CONFIG.apkFilename}
              rel="noopener noreferrer"
              className="cta-sheen-auto relative inline-flex h-14 w-full items-center justify-center gap-3 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-9 text-[13.5px] font-semibold tracking-[0.08em] text-[#070605] shadow-[0_14px_40px_-8px_rgba(201,172,119,0.5)] transition-colors duration-200 hover:bg-[#E5CFA0] sm:w-auto"
            >
              <Download className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              Download APK ({RELEASE_CONFIG.version})
            </a>
          </div>

          <a
            href="#hero"
            className="inline-flex h-14 w-full items-center justify-center gap-2.5 whitespace-nowrap border border-white/25 bg-[#070605]/50 px-8 text-[13px] font-medium tracking-[0.07em] text-[#FAF8F4] backdrop-blur-md transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#E5CFA0] sm:w-auto"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            Live App Preview
          </a>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.65 }}
          className="mt-5 font-mono text-[11px] tracking-[0.08em] text-[#B8B1A5]"
        >
          chithrika.apk · {RELEASE_CONFIG.minAndroid} · {RELEASE_CONFIG.architecture}
        </motion.p>
      </motion.div>

      {/* Bottom trailer reel selector + scroll cue */}
      <div className="absolute inset-x-0 bottom-7 z-20 mx-auto flex max-w-[1320px] items-center justify-between px-6 lg:px-14">
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label="Background showreel scenes"
        >
          <button
            type="button"
            aria-label={paused ? 'Play showreel background' : 'Pause showreel background'}
            onClick={() => setPaused((p) => !p)}
            className="inline-flex h-8 w-8 items-center justify-center border border-white/20 bg-[#070605]/60 text-[#FAF8F4] backdrop-blur-md transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
          >
            {paused ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <Pause className="h-3 w-3" />
            )}
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            {SHOWREEL_SLIDES.map((slide, idx) => {
              const active = idx === reelIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setReelIndex(idx)}
                  className={`relative h-8 overflow-hidden px-3 font-mono text-[10px] transition-colors ${
                    active
                      ? 'text-[#E5CFA0]'
                      : 'text-[#8E877B] hover:text-[#FAF8F4]'
                  }`}
                >
                  {slide.label}
                  {active && (
                    <motion.span
                      layoutId="reel-underline"
                      className="absolute inset-x-2 bottom-0 h-[1.5px] bg-[#C9AC77]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <motion.a
          href="#hero"
          aria-label="Scroll to live preview"
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 2.1, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
          className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#C8C1B4] uppercase transition-colors hover:text-[#E5CFA0]"
        >
          <span>Scroll</span>
          <ArrowDown className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
        </motion.a>
      </div>
    </section>
  );
}
