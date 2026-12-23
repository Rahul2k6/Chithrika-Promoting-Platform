import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, Download, Zap } from 'lucide-react';
import { useRef } from 'react';
import { MEDIA_ASSETS } from '../data/studioData';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

export function IntroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const { triggerStrike, triggerGlitch } = useCinemaFX();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.02, 1.12]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 0.75], ['0px', '36px']);

  return (
    <section
      id="intro"
      ref={sectionRef}
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#070605] text-[#F5F2EC]"
    >
      {/* Slow parallax cinema set with live Ken Burns motion */}
      <motion.div
        style={{ y: bgY, scale: bgScale }}
        className="pointer-events-none absolute inset-0"
      >
        <div className="live-ken-burns h-full w-full">
          <SafeImage
            src={MEDIA_ASSETS.heroCinemaSet}
            alt="Minimalist film set illuminated by warm tungsten backlight"
            loading="eager"
            dark
            className="h-full w-full object-cover opacity-55"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#070605]/72 via-[#070605]/48 to-[#070605]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,6,5,0.18)_0%,rgba(7,6,5,0.9)_76%)]" />
      </motion.div>

      {/* Distant storm lightning horizon glow */}
      <div
        aria-hidden="true"
        className="storm-glow pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_45%_at_50%_0%,rgba(220,238,255,0.6)_0%,rgba(201,172,119,0.22)_45%,transparent_80%)]"
      />

      {/* Live animated film grain + subtle cinema scanlines */}
      <div
        aria-hidden="true"
        className="film-grain film-grain-live pointer-events-none absolute -inset-4 opacity-[0.06]"
      />
      <div
        aria-hidden="true"
        className="scanlines pointer-events-none absolute inset-0 opacity-25"
      />

      {/* Live viewfinder corner brackets */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-8 hidden border border-white/[0.04] lg:block"
      >
        <span className="absolute -left-px -top-px h-6 w-6 border-l border-t border-[#C9AC77]/45" />
        <span className="absolute -right-px -top-px h-6 w-6 border-r border-t border-[#C9AC77]/45" />
        <span className="absolute -bottom-px -left-px h-6 w-6 border-b border-l border-[#C9AC77]/45" />
        <span className="absolute -bottom-px -right-px h-6 w-6 border-b border-r border-[#C9AC77]/45" />
        <div className="absolute bottom-4 left-5 flex items-center gap-3 text-[11px] font-mono text-[#938C80]">
          <span className="text-[#C9AC77]">TC</span>
          <LiveTimecode className="text-[#C8C1B4]" />
          <span>·</span>
          <span>24 FPS</span>
        </div>
        <div className="absolute bottom-4 right-5 text-[11px] font-mono text-[#938C80]">
          2.39 : 1 ANAMORPHIC
        </div>
      </div>

      {/* Opening credits lockup */}
      <motion.div
        style={{ opacity: contentOpacity, y: contentY }}
        className="relative z-10 mx-auto flex w-full max-w-[960px] flex-col items-center px-6 pb-20 pt-28 text-center"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: CINEMA_EASE }}
          className="relative mb-8 flex items-center justify-center"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 scale-150 rounded-full bg-[#C9AC77]/15 blur-3xl"
          />
          <div className="relative h-28 w-28 sm:h-32 sm:w-32">
            <img
              src={MEDIA_ASSETS.logo}
              alt="Chithrika golden fountain pen nib and cinema reel emblem"
              referrerPolicy="no-referrer"
              className="logo-screen h-full w-full object-contain drop-shadow-[0_0_28px_rgba(201,172,119,0.28)]"
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.14, ease: CINEMA_EASE }}
          className="relative"
        >
          <h1 className="ambient-glitch-title font-serif text-[clamp(3.15rem,8.4vw,6.6rem)] font-medium leading-[0.95] tracking-[0.22em] text-[#FAF8F4] uppercase">
            Chithrika
          </h1>
          {/* Subtle RGB split echo layer triggered briefly on arrival */}
          <span
            aria-hidden="true"
            className="glitch-layer-cyan pointer-events-none absolute inset-0 select-none font-serif text-[clamp(3.15rem,8.4vw,6.6rem)] font-medium leading-[0.95] tracking-[0.22em] text-[#9ECBFF] uppercase"
          >
            Chithrika
          </span>
          <span
            aria-hidden="true"
            className="glitch-layer-gold pointer-events-none absolute inset-0 select-none font-serif text-[clamp(3.15rem,8.4vw,6.6rem)] font-medium leading-[0.95] tracking-[0.22em] text-[#E5CFA0] uppercase"
          >
            Chithrika
          </span>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.28, ease: CINEMA_EASE }}
          className="mt-5 font-serif text-[clamp(1.25rem,2.4vw,1.9rem)] font-normal italic tracking-[0.06em] text-[#C9AC77]"
        >
          The art of making cinema.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4, ease: CINEMA_EASE }}
          className="mt-6 max-w-xl text-[15px] leading-relaxed text-[#CFC9BE] sm:text-base"
        >
          A complete filmmaking studio, from the first idea to the final frame.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.52, ease: CINEMA_EASE }}
          className="mt-10 flex w-full flex-col items-center justify-center gap-4 sm:w-auto sm:flex-row"
        >
          <a
            href="#hero"
            onClick={() => triggerGlitch()}
            className="cta-sheen relative inline-flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-7 text-[13px] font-semibold tracking-[0.06em] text-[#070605] transition-colors duration-200 hover:bg-[#E5CFA0] sm:w-auto"
          >
            Explore Chithrika
            <ArrowRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          </a>

          <a
            href="#download"
            onClick={() => triggerGlitch()}
            className="inline-flex h-12 w-full items-center justify-center gap-2.5 whitespace-nowrap border border-[#C9AC77]/55 bg-[#0C0B09]/65 px-7 text-[13px] font-medium tracking-[0.06em] text-[#F5F2EC] backdrop-blur-sm transition-colors duration-200 hover:border-[#E5CFA0] hover:bg-[#C9AC77]/15 sm:w-auto"
          >
            <Download className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            Download for Android
          </a>

          <button
            type="button"
            onClick={() => triggerStrike(true)}
            className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap border border-[#322C24] bg-[#0C0B09]/80 px-5 text-[12px] font-medium tracking-[0.06em] text-[#DCEEFF] transition-colors duration-200 hover:border-[#9ECBFF]/70 hover:bg-[#17212E]/70 sm:w-auto"
          >
            <Zap className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            Trigger Strike FX
          </button>
        </motion.div>
      </motion.div>

      {/* Quiet bottom scroll cue */}
      <motion.a
        href="#hero"
        aria-label="Scroll to live preview"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.75 }}
        className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 text-[12px] tracking-[0.14em] text-[#9E978B] transition-colors hover:text-[#FAF8F4]"
      >
        <span>Scroll</span>
        <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
      </motion.a>
    </section>
  );
}
