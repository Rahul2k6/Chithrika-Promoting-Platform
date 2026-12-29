import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_SCREENS,
  SCREEN_CATEGORIES,
  type AppScreen,
  type ScreenCategory,
} from '../data/appScreens';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

const SLIDE_DURATION_MS = 3500;

export function AppScreensSection() {
  const [category, setCategory] = useState<ScreenCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const visibleScreens = useMemo<AppScreen[]>(() => {
    if (category === 'all') return APP_SCREENS;
    return APP_SCREENS.filter((screen) => screen.category === category);
  }, [category]);

  const safeIndex = activeIndex < visibleScreens.length ? activeIndex : 0;
  const activeScreen = visibleScreens[safeIndex] ?? APP_SCREENS[0];

  const goTo = useCallback(
    (nextIndex: number) => {
      if (visibleScreens.length === 0) return;
      const wrapped =
        ((nextIndex % visibleScreens.length) + visibleScreens.length) %
        visibleScreens.length;
      setActiveIndex(wrapped);
    },
    [visibleScreens.length]
  );

  const handleNext = useCallback(() => goTo(safeIndex + 1), [goTo, safeIndex]);
  const handlePrev = useCallback(() => goTo(safeIndex - 1), [goTo, safeIndex]);

  const handleCategoryChange = (next: ScreenCategory) => {
    setCategory(next);
    setActiveIndex(0);
    setIsPlaying(false);
  };

  // Auto-advance slideshow ONLY when the user explicitly clicks Play
  useEffect(() => {
    if (!isPlaying || visibleScreens.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleScreens.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, visibleScreens.length]);

  // Keep active thumbnail smoothly scrolled into view inside the horizontal filmstrip
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const el = strip.querySelector<HTMLButtonElement>(
      `[data-screen-idx="${safeIndex}"]`
    );
    if (!el) return;
    const left = el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [safeIndex]);

  // Fullscreen slideshow keyboard controls
  useEffect(() => {
    if (!lightboxOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % visibleScreens.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex(
          (prev) =>
            (prev - 1 + visibleScreens.length) % visibleScreens.length
        );
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, visibleScreens.length]);

  return (
    <section
      id="screens"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        {/* Section header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#25211C] pb-8 lg:flex-row lg:items-end">
          <div>
            <FilmReveal>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                App Interface
              </p>
            </FilmReveal>
            <FilmReveal delay={0.06}>
              <h2 className="mt-3 font-serif text-[clamp(2.25rem,4.6vw,3.9rem)] font-medium leading-[1.03] text-[#FAF8F4]">
                Every screen, in 4K detail.
              </h2>
            </FilmReveal>
            <FilmReveal delay={0.1}>
              <p className="mt-3 text-[14px] text-[#938C80]">
                11 individual screens
                <span aria-hidden="true" className="mx-2 text-[#453E34]">
                  ·
                </span>
                Splash screen excluded
                <span aria-hidden="true" className="mx-2 text-[#453E34]">
                  ·
                </span>
                Click any frame or press Play to start slideshow
              </p>
            </FilmReveal>
          </div>

          {/* Interactive category filter bar */}
          <FilmReveal delay={0.12}>
            <div
              role="tablist"
              aria-label="Filter app screens by stage"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-[#25211C] bg-[#0F0E0B] p-1"
            >
              {SCREEN_CATEGORIES.map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleCategoryChange(tab.id)}
                    className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-[12px] font-medium transition-colors duration-200 ${
                      active
                        ? 'bg-[#C9AC77] text-[#070605]'
                        : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </FilmReveal>
        </div>

        {/* Main featured showcase stage */}
        <div className="mt-12 grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Phone preview stage */}
          <div className="relative flex items-center justify-center lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mx-auto max-w-[360px] rounded-full bg-[radial-gradient(circle,rgba(201,172,119,0.16)_0%,transparent_70%)] blur-2xl"
            />

            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous screen"
              className="absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center border border-[#2E2922] bg-[#0C0B09]/85 text-[#FAF8F4] backdrop-blur-sm transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#C9AC77] sm:left-4"
            >
              <ChevronLeft className="h-5 w-5 stroke-[1.6]" />
            </button>

            <div className="relative w-full max-w-[290px] sm:max-w-[320px]">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={`Inspect ${activeScreen.title} fullscreen`}
                className="group relative block w-full overflow-hidden rounded-[38px] border-[5px] border-[#2C2721] bg-[#0D0D0F] shadow-[0_38px_90px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(201,172,119,0.28)] transition-colors duration-200 hover:border-[#C9AC77]/70"
              >
                <div className="relative aspect-[1/1.9] w-full overflow-hidden bg-[#0D0D0F]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeScreen.id}
                      initial={{ opacity: 0, x: 24, scale: 0.985 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -24, scale: 0.985 }}
                      transition={{ duration: 0.34, ease: CINEMA_EASE }}
                      className="absolute inset-0"
                    >
                      <SafeImage
                        src={activeScreen.src}
                        alt={activeScreen.alt}
                        dark
                        className="h-full w-full object-contain bg-[#0C0C0E]"
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Subtle hover affordance to expand fullscreen */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-black/75 via-black/30 to-transparent pb-5 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-[#FAF8F4]">
                      <Maximize2 className="h-3.5 w-3.5 stroke-[1.8]" />
                      View 4K fullscreen
                    </span>
                  </div>
                </div>
              </button>

              {/* Progress rail visible only when slideshow playback is active */}
              {isPlaying && (
                <div
                  aria-hidden="true"
                  className="mx-auto mt-4 h-[2px] w-44 overflow-hidden bg-[#25211C]"
                >
                  <motion.div
                    key={`${activeScreen.id}-${safeIndex}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: SLIDE_DURATION_MS / 1000,
                      ease: 'linear',
                    }}
                    style={{ transformOrigin: 'left center' }}
                    className="h-full w-full bg-[#C9AC77]"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next screen"
              className="absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center border border-[#2E2922] bg-[#0C0B09]/85 text-[#FAF8F4] backdrop-blur-sm transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#C9AC77] sm:right-4"
            >
              <ChevronRight className="h-5 w-5 stroke-[1.6]" />
            </button>
          </div>

          {/* Right editorial details & controls */}
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-[12px] text-[#938C80]">
              <span className="font-mono tabular text-[#C9AC77]">
                {String(safeIndex + 1).padStart(2, '0')} /{' '}
                {String(visibleScreens.length).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeScreen.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular">
                {activeScreen.resolution}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeScreen.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24, ease: CINEMA_EASE }}
              >
                <h3 className="mt-4 font-serif text-[clamp(2.2rem,4vw,3.35rem)] font-medium leading-[1.06] text-[#FAF8F4]">
                  {activeScreen.index}. {activeScreen.title}
                </h3>
                <p className="mt-4 max-w-[52ch] text-[15.5px] leading-[1.68] text-[#C8C1B4]">
                  {activeScreen.description}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Primary controls — slideshow starts ONLY on click */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap bg-[#C9AC77] px-5 text-[13px] font-semibold tracking-[0.04em] text-[#070605] transition-colors duration-200 hover:bg-[#E5CFA0]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    Pause Slideshow
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    Play Slideshow
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border border-[#2F2A23] bg-[#0F0E0B] px-5 text-[13px] font-medium text-[#FAF8F4] transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#E5CFA0]"
              >
                <Maximize2 className="h-4 w-4 stroke-[1.7]" aria-hidden="true" />
                Fullscreen
              </button>

              <a
                href={activeScreen.src}
                download={activeScreen.downloadName}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border border-[#2F2A23] bg-transparent px-5 text-[13px] font-medium text-[#C8C1B4] transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#FAF8F4]"
              >
                <Download className="h-4 w-4 stroke-[1.7]" aria-hidden="true" />
                Download 4K
              </a>
            </div>

            {/* Clean metadata readout list */}
            <dl className="mt-10 divide-y divide-[#25211C] border-y border-[#25211C] text-[13px]">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-[#938C80]">Playback</dt>
                <dd className="text-right font-medium text-[#FAF8F4]">
                  {isPlaying ? 'Playing slideshow (3.5s per screen)' : 'Paused until clicked'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-[#938C80]">Individual capture</dt>
                <dd className="font-mono tabular text-right text-[#E5CFA0]">
                  {activeScreen.resolution} WebP
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-[#938C80]">Workflow order</dt>
                <dd className="text-right text-[#C8C1B4]">
                  Welcome to Final Export (splash removed)
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Scrollable 11-screen filmstrip selector */}
        <div className="mt-14 border-t border-[#25211C] pt-8">
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-[12.5px] font-medium text-[#938C80]">
              Individual screens strip
            </p>
            <p className="font-mono text-[11.5px] tabular text-[#938C80]">
              {visibleScreens.length} items
            </p>
          </div>

          <div
            ref={stripRef}
            className="no-scrollbar flex gap-4 overflow-x-auto pb-2"
          >
            {visibleScreens.map((screen, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={screen.id}
                  type="button"
                  data-screen-idx={idx}
                  onClick={() => {
                    setActiveIndex(idx);
                    setLightboxOpen(false);
                  }}
                  aria-label={`Show screen ${screen.index}: ${screen.title}`}
                  aria-pressed={isSelected}
                  className={`group flex w-[112px] shrink-0 flex-col text-left transition-transform duration-200 sm:w-[126px] ${
                    isSelected ? '-translate-y-1' : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div
                    className={`relative aspect-[1/1.9] w-full overflow-hidden rounded-[14px] border bg-[#0D0D0F] transition-colors duration-200 ${
                      isSelected
                        ? 'border-[#C9AC77] ring-1 ring-[#C9AC77]/45'
                        : 'border-[#26211B] opacity-72 group-hover:border-[#6B5B41] group-hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={screen.src}
                      alt={screen.alt}
                      dark
                      className="h-full w-full object-contain bg-[#0C0C0E]"
                    />
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-1.5">
                    <span
                      className={`font-mono text-[10.5px] tabular ${
                        isSelected ? 'text-[#C9AC77]' : 'text-[#7A7367]'
                      }`}
                    >
                      {screen.index}
                    </span>
                    <span
                      className={`truncate text-[12px] font-medium ${
                        isSelected
                          ? 'text-[#FAF8F4]'
                          : 'text-[#A8A196] group-hover:text-[#FAF8F4]'
                      }`}
                    >
                      {screen.shortLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Immersive click-triggered 4K fullscreen slideshow modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="screen-lightbox-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] flex flex-col bg-[#070605]/96 text-[#F5F2EC] backdrop-blur-xl"
          >
            {/* Top control bar */}
            <div className="flex items-center justify-between gap-4 border-b border-[#25211C] px-5 py-4 sm:px-8">
              <div className="min-w-0">
                <p className="font-mono text-[11px] tabular text-[#C9AC77]">
                  {String(safeIndex + 1).padStart(2, '0')} /{' '}
                  {String(visibleScreens.length).padStart(2, '0')} ·{' '}
                  {activeScreen.resolution}
                </p>
                <h3
                  id="screen-lightbox-title"
                  className="truncate font-serif text-xl font-medium text-[#FAF8F4] sm:text-2xl"
                >
                  {activeScreen.title}
                </h3>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap bg-[#C9AC77] px-4 text-[12px] font-semibold text-[#070605] transition-colors hover:bg-[#E5CFA0]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 stroke-[2]" />
                      <span className="hidden sm:inline">Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 stroke-[2]" />
                      <span className="hidden sm:inline">Play</span>
                    </>
                  )}
                </button>

                <a
                  href={activeScreen.src}
                  download={activeScreen.downloadName}
                  className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap border border-[#2F2A23] px-3.5 text-[12px] font-medium text-[#FAF8F4] transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
                >
                  <Download className="h-3.5 w-3.5 stroke-[1.8]" />
                  <span className="hidden sm:inline">Download 4K</span>
                </a>

                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close fullscreen preview"
                  className="inline-flex h-10 w-10 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
                >
                  <X className="h-4 w-4 stroke-[1.7]" />
                </button>
              </div>
            </div>

            {/* Active 4K screen stage */}
            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-6 sm:px-14">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous screen"
                className="absolute left-3 z-10 inline-flex h-12 w-12 items-center justify-center border border-[#2F2A23] bg-[#0C0B09]/85 text-[#FAF8F4] transition-colors hover:border-[#C9AC77] hover:text-[#C9AC77] sm:left-8"
              >
                <ChevronLeft className="h-6 w-6 stroke-[1.6]" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next screen"
                className="flex h-full max-h-[78vh] w-full max-w-[430px] items-center justify-center focus-visible:outline-[#C9AC77]"
                aria-describedby="lightbox-hint"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeScreen.id}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.28, ease: CINEMA_EASE }}
                    className="h-full max-h-[78vh] overflow-hidden rounded-[32px] border-[4px] border-[#2C2721] bg-[#0C0C0E] shadow-[0_32px_90px_rgba(0,0,0,0.9)]"
                  >
                    <img
                      src={activeScreen.src}
                      alt={activeScreen.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-auto max-w-full object-contain"
                    />
                  </motion.div>
                </AnimatePresence>
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next screen"
                className="absolute right-3 z-10 inline-flex h-12 w-12 items-center justify-center border border-[#2F2A23] bg-[#0C0B09]/85 text-[#FAF8F4] transition-colors hover:border-[#C9AC77] hover:text-[#C9AC77] sm:right-8"
              >
                <ChevronRight className="h-6 w-6 stroke-[1.6]" />
              </button>
            </div>

            {/* Bottom bar with index selector & keyboard guidance */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#25211C] px-5 py-3.5 sm:flex-row sm:px-8">
              <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
                {visibleScreens.map((screen, idx) => (
                  <button
                    key={screen.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Jump to ${screen.title}`}
                    className={`h-7 min-w-[28px] px-1.5 font-mono text-[11px] tabular transition-colors ${
                      idx === safeIndex
                        ? 'bg-[#C9AC77] font-semibold text-[#070605]'
                        : 'text-[#938C80] hover:text-[#FAF8F4]'
                    }`}
                  >
                    {screen.index}
                  </button>
                ))}
              </div>
              <p
                id="lightbox-hint"
                className="shrink-0 text-[12px] text-[#938C80]"
              >
                Click screen for next · Arrow keys navigate · Space plays
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
