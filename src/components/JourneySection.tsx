import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  JOURNEY_STAGES,
  MEDIA_ASSETS,
  type JourneyStage,
} from '../data/studioData';
import { LiveScreenplayPreview } from './LiveScreenplayPreview';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

const PLAN_SLIDES = [
  {
    id: 'lookbook',
    label: 'Lookbook',
    title: 'Visual Lookbook',
    meta: 'Slide 01 / 03',
    caption: 'Tone frames, lighting palette, and director’s visual statement.',
    image: MEDIA_ASSETS.pitchDeck,
    alt: 'Open film pitch deck lookbook on dark table with warm lighting',
  },
  {
    id: 'budget',
    label: 'Budget',
    title: 'Production Budget',
    meta: 'Slide 02 / 03',
    caption: 'Organized department schedules, call sheets, and gear planning.',
    image: MEDIA_ASSETS.budgetPlan,
    alt: 'Film production slate and printed schedule sheets',
  },
  {
    id: 'packet',
    label: 'PDF',
    title: 'Export Packet',
    meta: 'Slide 03 / 03',
    caption: 'Clean printable PDF binders ready for cast, crew, and investors.',
    image: MEDIA_ASSETS.pdfExport,
    alt: 'Printed screenplay binder and tablet on dark stone',
  },
] as const;

function PitchInteractivePlate() {
  const [slideIdx, setSlideIdx] = useState(0);
  const { triggerGlitch } = useCinemaFX();
  const active = PLAN_SLIDES[slideIdx];

  return (
    <div
      className="relative flex aspect-[4/3] w-full flex-col overflow-hidden border border-[#25211C] bg-[#0F0E0B]"
      onClick={(e) => e.stopPropagation()}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={active.id}
          initial={{ opacity: 0.3, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.25, scale: 0.99 }}
          transition={{ duration: 0.32, ease: CINEMA_EASE }}
          className="absolute inset-0"
        >
          <SafeImage
            src={active.image}
            alt={active.alt}
            dark
            className="h-full w-full object-cover"
          />
        </motion.div>
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/92 via-[#070605]/25 to-[#070605]/55" />

      {/* Interactive slide switcher bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 p-4">
        <div className="flex items-center gap-1 border border-white/15 bg-[#070605]/70 p-1 backdrop-blur-md">
          {PLAN_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSlideIdx(idx);
                triggerGlitch();
              }}
              className={`px-2.5 py-1 font-mono text-[10px] font-medium transition-colors ${
                idx === slideIdx
                  ? 'bg-[#C9AC77] text-[#070605]'
                  : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="bg-[#070605]/70 px-2 py-1 font-mono text-[10px] text-[#E5CFA0] backdrop-blur-sm">
          {active.meta}
        </span>
      </div>

      {/* Slide caption footer */}
      <div className="relative z-10 mt-auto p-4 pt-0">
        <p className="font-serif text-xl font-medium text-[#FAF8F4]">
          {active.title}
        </p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#CFC9BE]">
          {active.caption}
        </p>
      </div>
    </div>
  );
}

const PRODUCE_FEEDS = [
  {
    id: 'cam-a',
    label: 'Cam A',
    lens: '50mm T1.5',
    image: MEDIA_ASSETS.directorSet,
    alt: 'Director monitoring wireless Camera A feed on set',
    tcOffset: 41204,
  },
  {
    id: 'cam-b',
    label: 'Cam B',
    lens: '35mm Prime',
    image: MEDIA_ASSETS.heroCinemaSet,
    alt: 'Dolly camera illuminated by warm tungsten backlight',
    tcOffset: 41228,
  },
  {
    id: 'cam-c',
    label: 'Cam C',
    lens: 'Matte Box',
    image: MEDIA_ASSETS.cameraRig,
    alt: 'Studio digital cinema camera angle preview',
    tcOffset: 41264,
  },
] as const;

function ProduceInteractivePlate() {
  const [feedIdx, setFeedIdx] = useState(0);
  const { triggerGlitch } = useCinemaFX();
  const feed = PRODUCE_FEEDS[feedIdx];

  return (
    <div
      className="relative flex aspect-[4/3] w-full flex-col overflow-hidden border border-[#25211C] bg-[#0B0A09]"
      onClick={(e) => e.stopPropagation()}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={feed.id}
          initial={{ opacity: 0.35, filter: 'contrast(1.35)' }}
          animate={{ opacity: 1, filter: 'contrast(1)' }}
          exit={{ opacity: 0.25 }}
          transition={{ duration: 0.24, ease: CINEMA_EASE }}
          className="absolute inset-0"
        >
          <div className="live-ken-burns h-full w-full">
            <SafeImage
              src={feed.image}
              alt={feed.alt}
              dark
              className="h-full w-full object-cover"
            />
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="scanlines pointer-events-none absolute inset-0 opacity-30" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/88 via-transparent to-[#070605]/60" />

      {/* Live viewfinder corners */}
      <span className="pointer-events-none absolute left-3 top-3 h-3 w-3 border-l border-t border-[#C9AC77]/80" />
      <span className="pointer-events-none absolute right-3 top-3 h-3 w-3 border-r border-t border-[#C9AC77]/80" />

      <div className="relative z-10 flex items-center justify-between p-4">
        <div className="flex items-center gap-1 border border-white/15 bg-[#070605]/70 p-1 backdrop-blur-md">
          {PRODUCE_FEEDS.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFeedIdx(idx);
                triggerGlitch();
              }}
              className={`px-2.5 py-1 font-mono text-[10px] font-medium transition-colors ${
                idx === feedIdx
                  ? 'bg-[#C9AC77] text-[#070605]'
                  : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="bg-[#070605]/75 px-2.5 py-1 font-mono text-[10px] text-[#FAF8F4] backdrop-blur-sm">
          <LiveTimecode startFrames={feed.tcOffset} />
        </span>
      </div>

      <div className="relative z-10 mt-auto flex items-end justify-between p-4">
        <div>
          <p className="font-mono text-[10px] text-[#C9AC77]">
            CineLink LAN · Local Master
          </p>
          <p className="font-serif text-lg text-[#FAF8F4]">
            {feed.label} — {feed.lens}
          </p>
        </div>
        <span className="font-mono text-[10px] text-[#C8C1B4]">LIVE VIEW</span>
      </div>
    </div>
  );
}

const MULTICAM_TRACKS = [
  {
    id: 'a',
    track: 'Cam A — Master',
    bar: 'w-[86%] bg-[#C9AC77]',
    image: MEDIA_ASSETS.directorSet,
    alt: 'Master camera wide shot preview',
  },
  {
    id: 'b',
    track: 'Cam B — Dolly',
    bar: 'w-[68%] bg-[#8C6E3B]',
    image: MEDIA_ASSETS.heroCinemaSet,
    alt: 'Dolly camera shot preview',
  },
  {
    id: 'c',
    track: 'Cam C — Rig',
    bar: 'w-[78%] bg-[#9ECBFF]/75',
    image: MEDIA_ASSETS.cameraRig,
    alt: 'Studio prime lens camera shot preview',
  },
] as const;

function MulticamVisualPlate() {
  const [activeTrack, setActiveTrack] = useState(0);
  const { triggerGlitch } = useCinemaFX();
  const track = MULTICAM_TRACKS[activeTrack];

  return (
    <div
      className="relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden border border-[#25211C] bg-[#0B0A09] p-4 text-[#F5F2EC]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Active synchronized monitor window with real photography */}
      <div className="relative flex-1 overflow-hidden border border-[#25211C] bg-[#14120F]">
        <AnimatePresence mode="wait">
          <motion.div
            key={track.id}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.2 }}
            transition={{ duration: 0.22 }}
            className="h-full w-full"
          >
            <SafeImage
              src={track.image}
              alt={track.alt}
              dark
              className="h-full w-full object-cover"
            />
          </motion.div>
        </AnimatePresence>
        <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/85 via-transparent to-transparent" />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10.5px]">
          <span className="font-mono text-[#E5CFA0]">{track.track}</span>
          <LiveTimecode className="text-[#FAF8F4]" startFrames={20708} />
        </div>
      </div>

      {/* Interactive multicam timeline tracks + live sweeping playhead */}
      <div className="relative mt-3 space-y-2 pt-1">
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0 z-10 overflow-hidden">
          <div className="live-playhead h-full w-px bg-[#DCEEFF]/90 shadow-[0_0_10px_rgba(220,238,255,0.85)]" />
        </div>
        {MULTICAM_TRACKS.map((item, idx) => {
          const isSelected = idx === activeTrack;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTrack(idx);
                triggerGlitch();
              }}
              className="block w-full text-left"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className={isSelected ? 'text-[#C9AC77]' : 'text-[#938C80]'}>
                  {item.track}
                </span>
                <span className="font-mono text-[9.5px] text-[#706A60]">
                  {isSelected ? 'Active Cut' : 'Select'}
                </span>
              </div>
              <div
                className={`mt-1 h-2 w-full bg-[#191613] transition-opacity ${
                  isSelected ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                }`}
              >
                <div className={`h-full ${item.bar}`} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StageVisual({ stage }: { stage: JourneyStage }) {
  if (stage.visualType === 'screenplay') {
    return (
      <div
        className="aspect-[4/3] w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <LiveScreenplayPreview />
      </div>
    );
  }
  if (stage.visualType === 'pitch') return <PitchInteractivePlate />;
  if (stage.visualType === 'produce') return <ProduceInteractivePlate />;
  if (stage.visualType === 'edit') return <MulticamVisualPlate />;
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#25211C] bg-[#14120F]">
      <div className="live-ken-burns h-full w-full">
        <SafeImage
          src={stage.image ?? ''}
          alt={stage.imageAlt ?? stage.phase}
          dark
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/45 via-transparent to-transparent" />
      <div className="scanlines pointer-events-none absolute inset-0 opacity-20" />
    </div>
  );
}

export function JourneySection() {
  const railRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { triggerGlitch } = useCinemaFX();

  const scrollToStage = (index: number) => {
    const clamped = Math.max(0, Math.min(JOURNEY_STAGES.length - 1, index));
    setActiveIndex(clamped);
    triggerGlitch();
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.children[clamped] as HTMLElement | undefined;
    if (card) {
      rail.scrollTo({ left: card.offsetLeft - 24, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const onScroll = () => {
      const center = rail.scrollLeft + rail.clientWidth * 0.25;
      let nearest = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      Array.from(rail.children).forEach((child, idx) => {
        const el = child as HTMLElement;
        const dist = Math.abs(el.offsetLeft - center);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = idx;
        }
      });
      setActiveIndex(nearest);
    };
    rail.addEventListener('scroll', onScroll, { passive: true });
    return () => rail.removeEventListener('scroll', onScroll);
  }, []);

  const progress = ((activeIndex + 1) / JOURNEY_STAGES.length) * 100;

  return (
    <section
      id="journey"
      className="border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
                The Filmmaking Journey
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-5 font-serif text-[clamp(2.25rem,4.6vw,3.9rem)] font-medium leading-[1.04] text-[#FAF8F4]">
                From an idea to the big screen.
              </h2>
            </FilmReveal>
          </div>

          <FilmReveal delay={0.14} className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous stage"
              disabled={activeIndex === 0}
              onClick={() => scrollToStage(activeIndex - 1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-[#2F2A23] text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#2F2A23] disabled:hover:bg-transparent disabled:hover:text-[#F5F2EC]"
            >
              <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            </button>
            <button
              type="button"
              aria-label="Next stage"
              disabled={activeIndex === JOURNEY_STAGES.length - 1}
              onClick={() => scrollToStage(activeIndex + 1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-[#2F2A23] text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#2F2A23] disabled:hover:bg-transparent disabled:hover:text-[#F5F2EC]"
            >
              <ArrowRight className="h-4 w-4 stroke-[1.5]" />
            </button>
          </FilmReveal>
        </div>

        {/* Interactive chapter index */}
        <div
          role="tablist"
          aria-label="Filmmaking journey stages"
          className="no-scrollbar mt-10 flex items-center gap-6 overflow-x-auto border-b border-[#25211C] pb-4 sm:gap-10"
        >
          {JOURNEY_STAGES.map((stage, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={stage.index}
                role="tab"
                type="button"
                aria-selected={isCurrent}
                onClick={() => scrollToStage(idx)}
                className={`group flex shrink-0 items-baseline gap-2.5 whitespace-nowrap pb-1 text-left transition-colors ${
                  isCurrent
                    ? 'text-[#FAF8F4]'
                    : 'text-[#817A6F] hover:text-[#E5CFA0]'
                }`}
              >
                <span className="font-mono text-[11px] tabular text-[#C9AC77]">
                  {stage.index}
                </span>
                <span className="font-serif text-xl font-medium tracking-wide">
                  {stage.phase}
                </span>
              </button>
            );
          })}
        </div>

        {/* Glowing champagne scroll progress */}
        <div className="relative h-px w-full bg-[#25211C]">
          <motion.div
            animate={{ scaleX: progress / 100 }}
            transition={{ duration: 0.45, ease: CINEMA_EASE }}
            style={{ transformOrigin: 'left center' }}
            className="h-px w-full bg-[#C9AC77] shadow-[0_0_10px_rgba(201,172,119,0.7)]"
          />
        </div>
      </div>

      {/* Horizontal cinematic reel */}
      <div
        ref={railRef}
        className="no-scrollbar mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-4 lg:gap-8 lg:px-[max(3rem,calc((100vw-1320px)/2+3rem))]"
      >
        {JOURNEY_STAGES.map((stage, idx) => (
          <article
            key={stage.index}
            onClick={() => {
              setActiveIndex(idx);
              triggerGlitch();
            }}
            className="group w-[86vw] shrink-0 snap-start cursor-pointer sm:w-[450px] lg:w-[490px]"
          >
            <StageVisual stage={stage} />

            <div className="mt-6 flex items-baseline gap-3">
              <span className="font-mono text-[12px] tabular text-[#C9AC77]">
                {stage.index}
              </span>
              <span aria-hidden="true" className="text-[#4F483E]">
                —
              </span>
              <span className="text-[12px] font-medium tracking-[0.14em] text-[#C8C1B4] uppercase">
                {stage.phase}
              </span>
            </div>

            <h3 className="mt-3 font-serif text-[28px] font-medium leading-[1.18] text-[#FAF8F4] transition-colors group-hover:text-[#E5CFA0]">
              {stage.headline}
            </h3>

            <p className="mt-3 text-[15px] leading-[1.68] text-[#B8B1A5]">
              {stage.description}
            </p>

            <p className="mt-5 border-t border-[#25211C] pt-3.5 text-[12.5px] text-[#938C80]">
              {stage.deliverable}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
