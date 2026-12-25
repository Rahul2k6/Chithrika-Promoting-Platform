import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  Clapperboard,
  Download,
  FileText,
  Film,
  Radio,
} from 'lucide-react';
import { useState } from 'react';
import { RELEASE_CONFIG } from '../config/release';
import { MEDIA_ASSETS } from '../data/studioData';
import { LiveScreenplayPreview } from './LiveScreenplayPreview';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

type ConceptTab = 'screenplay' | 'storyboard' | 'cinelink' | 'export';

const CONCEPT_TABS: { id: ConceptTab; label: string }[] = [
  { id: 'screenplay', label: 'Script' },
  { id: 'storyboard', label: 'Board' },
  { id: 'cinelink', label: 'CineLink' },
  { id: 'export', label: 'Export' },
];

const EQ_DELAYS = [0, 0.14, 0.28, 0.08, 0.36, 0.2, 0.42, 0.1];

function AndroidLivePreviewScreen({ activeTab }: { activeTab: ConceptTab }) {
  return (
    <AnimatePresence mode="wait">
      {activeTab === 'screenplay' && (
        <motion.div
          key="screenplay"
          initial={{ opacity: 0, x: -10, filter: 'contrast(1.3)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.35)' }}
          transition={{ duration: 0.28, ease: CINEMA_EASE }}
          className="h-full"
        >
          <LiveScreenplayPreview compact />
        </motion.div>
      )}

      {activeTab === 'storyboard' && (
        <motion.div
          key="storyboard"
          initial={{ opacity: 0, x: -10, filter: 'contrast(1.3)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.35)' }}
          transition={{ duration: 0.28, ease: CINEMA_EASE }}
          className="flex h-full flex-col justify-between bg-[#0E0D0B] p-5 text-[#F5F2EC]"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#25211C] pb-3 text-[11px] text-[#938C80]">
              <span className="font-mono tabular text-[#C9AC77]">Board 04</span>
              <span>Scene 14 · 35mm</span>
            </div>
            <div className="relative mt-4 overflow-hidden border border-[#2C261F] bg-[#14120F]">
              <div className="live-ken-burns">
                <SafeImage
                  src={MEDIA_ASSETS.storyboard}
                  alt="Storyboard sequence frame layout"
                  dark
                  className="aspect-[4/3] w-full object-cover opacity-95"
                />
              </div>
              <div className="scanlines pointer-events-none absolute inset-0 opacity-30" />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#25211C] pt-3 text-[11px]">
              <span className="font-medium text-[#FAF8F4]">Shot 14A — Wide Dolly</span>
              <span className="font-mono tabular text-[#C9AC77]">2.39:1</span>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[#25211C] pt-3 text-[10px] text-[#938C80]">
            <span>Shot sheet ready</span>
            <span className="font-mono text-[#C9AC77]">SEQ 14</span>
          </div>
        </motion.div>
      )}

      {activeTab === 'cinelink' && (
        <motion.div
          key="cinelink"
          initial={{ opacity: 0, x: -10, filter: 'contrast(1.4)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.4)' }}
          transition={{ duration: 0.28, ease: CINEMA_EASE }}
          className="flex h-full flex-col justify-between bg-[#090807] p-5 text-[#F5F2EC]"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#25211C] pb-3 text-[11px] text-[#938C80]">
              <span>CineLink Monitor</span>
              <span className="font-mono text-[#C9AC77]">LAN</span>
            </div>

            <div className="relative mt-4 overflow-hidden border border-[#C9AC77]/50">
              <div className="live-ken-burns">
                <SafeImage
                  src={MEDIA_ASSETS.directorSet}
                  alt="Director monitoring live camera feed"
                  dark
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <div className="scanlines pointer-events-none absolute inset-0 opacity-35" />
              <span className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-[#C9AC77]/80" />
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 bg-[#070605]/75 px-2.5 py-0.5 text-[10px] text-[#FAF8F4] backdrop-blur-sm">
                <LiveTimecode startFrames={28120} />
              </div>
            </div>

            <div className="mt-5 flex items-end justify-between border-y border-[#25211C] py-3.5">
              <div>
                <p className="text-[11px] text-[#FAF8F4]">Master Audio Sync</p>
                <p className="mt-0.5 font-mono text-[10px] text-[#938C80]">
                  Local capture isolated
                </p>
              </div>
              <div className="flex h-6 items-end gap-1" aria-hidden="true">
                {EQ_DELAYS.map((d, i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${d}s` }}
                    className="live-eq-bar h-full w-1 bg-[#C9AC77]"
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="font-mono text-[10px] text-[#938C80]">
            Hotspot / LAN · WebRTC Fallback
          </div>
        </motion.div>
      )}

      {activeTab === 'export' && (
        <motion.div
          key="export"
          initial={{ opacity: 0, x: -10, filter: 'contrast(1.3)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.35)' }}
          transition={{ duration: 0.28, ease: CINEMA_EASE }}
          className="flex h-full flex-col justify-between bg-[#0E0D0B] p-5 text-[#F5F2EC]"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#25211C] pb-3 text-[11px] text-[#938C80]">
              <span>PDF Export</span>
              <span>On-Device</span>
            </div>
            <div className="mt-5 divide-y divide-[#25211C] border-y border-[#25211C]">
              {[
                { name: 'Screenplay Draft 03', type: 'PDF', icon: FileText },
                { name: 'Storyboard Sheet', type: 'PDF', icon: Clapperboard },
                { name: 'Pitch Lookbook', type: 'PDF', icon: Film },
                { name: 'Department Budget', type: 'PDF', icon: Radio },
              ].map((doc) => (
                <div
                  key={doc.name}
                  className="flex items-center justify-between py-4 text-[12px]"
                >
                  <span className="font-medium text-[#FAF8F4]">{doc.name}</span>
                  <span className="font-mono text-[10px] text-[#C9AC77]">
                    {doc.type}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-[#25211C] pt-3 text-[10px] text-[#938C80]">
            Zero cloud upload required
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const GUIDE_TARGET: Record<ConceptTab, { target: ConceptTab; col: number; label: string } | null> = {
  screenplay: { target: 'storyboard', col: 1, label: 'Tap Board' },
  storyboard: { target: 'cinelink', col: 2, label: 'Next: CineLink' },
  cinelink: { target: 'export', col: 3, label: 'Next: Export' },
  export: null,
};

export function HeroSection() {
  const [activeTab, setActiveTab] = useState<ConceptTab>('screenplay');
  const [guideDismissed, setGuideDismissed] = useState(false);

  const guide = guideDismissed ? null : GUIDE_TARGET[activeTab];

  const handleTabChange = (tab: ConceptTab) => {
    setActiveTab(tab);
    if (tab === 'export') {
      setGuideDismissed(true);
    }
  };

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#0B0A08] py-16 text-[#F5F2EC] sm:py-28 lg:py-32"
    >
      {/* Subtle drifting studio lighting behind hardware */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-10 h-[420px] w-[420px] rounded-full bg-[#C9AC77]/[0.1] blur-[130px] sm:h-[560px] sm:w-[560px] sm:blur-[150px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-[360px] w-[360px] rounded-full bg-[#7EB8FF]/[0.05] blur-[120px] sm:h-[420px] sm:w-[420px]"
      />

      <div className="relative z-10 mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-12 px-5 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Left ultra-punchy cinema statement */}
        <div className="text-center lg:col-span-6 lg:text-left">
          <FilmReveal>
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#C9AC77] uppercase sm:text-[11.5px]">
              Live Studio Preview
            </p>
          </FilmReveal>

          <FilmReveal delay={0.08}>
            <h2 className="mt-4 font-serif text-[clamp(2.45rem,6vw,5.25rem)] font-medium leading-[0.98] tracking-[-0.015em] text-[#FAF8F4] sm:mt-5">
              One studio.
              <br />
              <span className="italic text-[#C9AC77]">Zero limits.</span>
            </h2>
          </FilmReveal>

          <FilmReveal delay={0.14}>
            <p className="mx-auto mt-5 max-w-md text-[16px] leading-[1.55] text-[#C8C1B4] sm:mt-6 sm:text-[17px] lg:mx-0">
              Screenplay, storyboard, pitch deck, budget, and CineLink — pocketed in one Android studio.
            </p>
          </FilmReveal>

          {/* Compact kinetic feature row */}
          <FilmReveal delay={0.2}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2.5 border-y border-[#25211C] py-4 font-mono text-[11px] tracking-[0.07em] text-[#E5CFA0] uppercase sm:mt-9 sm:gap-x-6 sm:py-5 sm:text-[11.5px] lg:justify-start">
              <span>Offline-First</span>
              <span aria-hidden="true" className="text-[#4F483E]">·</span>
              <span>CineLink LAN</span>
              <span aria-hidden="true" className="text-[#4F483E]">·</span>
              <span>PDF Engine</span>
              <span aria-hidden="true" className="text-[#4F483E]">·</span>
              <span>Multicam</span>
            </div>
          </FilmReveal>

          <FilmReveal delay={0.26}>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-4 sm:mt-9 sm:flex-row sm:items-center lg:justify-start">
              <a
                href={RELEASE_CONFIG.apkUrl}
                download={RELEASE_CONFIG.apkFilename}
                rel="noopener noreferrer"
                className="cta-sheen-auto relative inline-flex h-13 items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-7 text-[13px] font-semibold tracking-[0.07em] text-[#070605] shadow-[0_12px_36px_-8px_rgba(201,172,119,0.42)] transition-colors duration-200 hover:bg-[#E5CFA0] sm:px-8"
              >
                <Download className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                Get chithrika.apk
              </a>

              <a
                href="#journey"
                className="group inline-flex h-11 items-center justify-center whitespace-nowrap text-[13px] font-medium tracking-[0.06em] text-[#FAF8F4]"
              >
                <span className="border-b border-[#C9AC77]/65 pb-0.5 transition-colors group-hover:border-[#E5CFA0]">
                  Watch the workflow
                </span>
              </a>
            </div>
          </FilmReveal>
        </div>

        {/* Right floating sculpted Android hardware stage */}
        <FilmReveal delay={0.14} className="flex flex-col items-center lg:col-span-6">
          <div className="cinema-float relative w-full max-w-[330px] sm:max-w-[355px]">
            <div
              aria-hidden="true"
              className="download-halo absolute -inset-6 rounded-[64px] bg-[radial-gradient(circle,rgba(201,172,119,0.28)_0%,rgba(126,184,255,0.09)_46%,transparent_72%)] blur-2xl sm:-inset-8 sm:rounded-[72px]"
            />

            <motion.div
              whileHover={{ rotateY: -4, rotateX: 2, scale: 1.015 }}
              transition={{ duration: 0.45, ease: CINEMA_EASE }}
              style={{ transformPerspective: 1100 }}
              className="relative overflow-hidden rounded-[40px] border-[5px] border-[#2A251F] bg-[#070605] shadow-[0_38px_90px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(201,172,119,0.24)] sm:rounded-[46px] sm:border-[6px]"
            >
              {/* Hardware top bar */}
              <div className="flex h-8 items-center justify-between bg-[#0E0D0B] px-5 text-[10px] font-medium text-[#C8C1B4] sm:px-6">
                <span className="font-mono tabular">09:41</span>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[#030303] ring-1 ring-white/15"
                />
                <span className="font-mono tabular text-[#C9AC77]">LIVE</span>
              </div>

              {/* Dynamic preview screen */}
              <div className="h-[420px] overflow-hidden border-y border-[#25211C] sm:h-[465px]">
                <AndroidLivePreviewScreen activeTab={activeTab} />
              </div>

              {/* Guided interactive arrow indicator pointing at the next tab */}
              <div className="relative bg-[#0B0A08] pt-2">
                <AnimatePresence mode="wait">
                  {guide && (
                    <motion.div
                      key={guide.target}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 2 }}
                      transition={{ duration: 0.25, ease: CINEMA_EASE }}
                      className="grid grid-cols-4 px-2"
                    >
                      <div
                        style={{ gridColumnStart: guide.col + 1 }}
                        className="flex flex-col items-center justify-center pb-1"
                      >
                        <span className="whitespace-nowrap font-mono text-[9px] font-medium tracking-[0.06em] text-[#E5CFA0]">
                          {guide.label}
                        </span>
                        <motion.span
                          animate={{ y: [0, 4, 0] }}
                          transition={{
                            duration: 1.05,
                            repeat: Number.POSITIVE_INFINITY,
                            ease: 'easeInOut',
                          }}
                          className="text-[#C9AC77]"
                          aria-hidden="true"
                        >
                          <ArrowDown className="h-3.5 w-3.5 stroke-[2.2]" />
                        </motion.span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Interactive tab bar */}
                <div
                  role="tablist"
                  aria-label="Live workspace preview tabs"
                  className="grid grid-cols-4 px-2 pb-3.5 pt-0.5"
                >
                  {CONCEPT_TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const isGuided = guide?.target === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={isActive}
                        onClick={() => handleTabChange(tab.id)}
                        className={`relative min-h-[44px] whitespace-nowrap px-1 py-2 text-[11px] font-medium tracking-wide transition-colors ${
                          isActive
                            ? 'text-[#E5CFA0]'
                            : isGuided
                            ? 'bg-[#C9AC77]/12 text-[#FAF8F4] ring-1 ring-inset ring-[#C9AC77]/65'
                            : 'text-[#817A6F] hover:text-[#FAF8F4]'
                        }`}
                      >
                        {tab.label}
                        {isActive && (
                          <motion.span
                            layoutId="phone-tab-bar"
                            className="absolute inset-x-3 bottom-1 h-[1.5px] bg-[#C9AC77]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          <p className="mt-5 text-center font-mono text-[11px] tracking-[0.06em] text-[#9E978B]">
            {guide
              ? `Starts on Script · Tap ${guide.target === 'storyboard' ? 'Board' : guide.target === 'cinelink' ? 'CineLink' : 'Export'} above`
              : 'Tap any tab on the phone to explore'}
          </p>
        </FilmReveal>
      </div>
    </section>
  );
}
