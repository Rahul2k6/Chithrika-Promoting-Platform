import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Clapperboard,
  FileText,
  Film,
  Radio,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { MEDIA_ASSETS } from '../data/studioData';
import { LiveScreenplayPreview } from './LiveScreenplayPreview';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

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
          initial={{ opacity: 0, x: -8, filter: 'contrast(1.4)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.5)' }}
          transition={{ duration: 0.26, ease: CINEMA_EASE }}
          className="h-full"
        >
          <LiveScreenplayPreview compact />
        </motion.div>
      )}

      {activeTab === 'storyboard' && (
        <motion.div
          key="storyboard"
          initial={{ opacity: 0, x: -8, filter: 'contrast(1.4)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.5)' }}
          transition={{ duration: 0.26, ease: CINEMA_EASE }}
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
                  alt="Illustrative storyboard sequence layout"
                  dark
                  className="aspect-[4/3] w-full object-cover opacity-90"
                />
              </div>
              <div className="scanlines pointer-events-none absolute inset-0 opacity-30" />
            </div>
            <div className="mt-4 space-y-2 border-t border-[#25211C] pt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#FAF8F4]">Shot 14A — Wide</span>
                <span className="font-mono tabular text-[#C9AC77]">2.39:1</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#B8B1A5]">
                Slow dolly push along stone corridor toward silhouette framed in
                storm-lit glass.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[#25211C] pt-3 text-[10px] text-[#938C80]">
            <span>Ordered · Shot sheet ready</span>
            <span className="font-mono text-[#C9AC77]">SEQ 14</span>
          </div>
        </motion.div>
      )}

      {activeTab === 'cinelink' && (
        <motion.div
          key="cinelink"
          initial={{ opacity: 0, x: -8, filter: 'contrast(1.5)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.6)' }}
          transition={{ duration: 0.26, ease: CINEMA_EASE }}
          className="flex h-full flex-col justify-between bg-[#090807] p-5 text-[#F5F2EC]"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#25211C] pb-3 text-[11px] text-[#938C80]">
              <span>CineLink Live View</span>
              <span className="font-mono text-[#C9AC77]">LAN</span>
            </div>

            <div className="relative mt-4 overflow-hidden border border-[#C9AC77]/45">
              <div className="live-ken-burns">
                <SafeImage
                  src={MEDIA_ASSETS.directorSet}
                  alt="Illustrative director monitoring feed"
                  dark
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
              {/* Reticle corners */}
              <span className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-[#C9AC77]/80" />
              <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-[#C9AC77]/80" />
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 bg-[#070605]/75 px-2.5 py-0.5 text-[10px] text-[#FAF8F4] backdrop-blur-sm">
                <LiveTimecode startFrames={28120} />
              </div>
            </div>

            {/* Live animated audio meters */}
            <div className="mt-4 flex items-end justify-between border-y border-[#25211C] py-3">
              <div>
                <p className="text-[11px] text-[#CFC9BE]">Master Audio Sync</p>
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

            <div className="mt-3 flex items-center justify-between text-[11px]">
              <span className="text-[#938C80]">Preview stream</span>
              <span className="font-mono text-[#C9AC77]">Adaptive</span>
            </div>
          </div>
          <div className="text-[10px] text-[#938C80]">
            Primary: Hotspot / LAN · Secondary: WebRTC
          </div>
        </motion.div>
      )}

      {activeTab === 'export' && (
        <motion.div
          key="export"
          initial={{ opacity: 0, x: -8, filter: 'contrast(1.4)' }}
          animate={{ opacity: 1, x: 0, filter: 'contrast(1)' }}
          exit={{ opacity: 0, x: 10, filter: 'brightness(1.5)' }}
          transition={{ duration: 0.26, ease: CINEMA_EASE }}
          className="flex h-full flex-col justify-between bg-[#0E0D0B] p-5 text-[#F5F2EC]"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#25211C] pb-3 text-[11px] text-[#938C80]">
              <span>Document Export</span>
              <span>On-device PDF</span>
            </div>
            <div className="mt-5 divide-y divide-[#25211C] border-y border-[#25211C]">
              {[
                { name: 'Screenplay Draft 03', type: 'PDF', icon: FileText },
                { name: 'Storyboard Shot Sheet', type: 'PDF', icon: Clapperboard },
                { name: 'Pitch Deck Lookbook', type: 'PDF', icon: Film },
                { name: 'Department Budget', type: 'PDF', icon: Radio },
              ].map((doc) => (
                <div
                  key={doc.name}
                  className="flex items-center justify-between py-3.5 text-[11.5px]"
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
            Generated locally · Zero cloud upload required
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function HeroSection() {
  const [activeTab, setActiveTab] = useState<ConceptTab>('screenplay');
  const { triggerGlitch, triggerStrike } = useCinemaFX();

  const handleTabChange = (tab: ConceptTab) => {
    setActiveTab(tab);
    triggerGlitch();
  };

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#0B0A08] py-24 text-[#F5F2EC] sm:py-32 lg:py-36"
    >
      {/* Subtle warm obsidian ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-12 h-[540px] w-[540px] rounded-full bg-[#C9AC77]/[0.07] blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-[420px] w-[420px] rounded-full bg-[#7EB8FF]/[0.045] blur-[120px]"
      />

      <div className="relative z-10 mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-16 px-6 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Left editorial statement */}
        <div className="lg:col-span-7">
          <FilmReveal>
            <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
              Android-First Filmmaking Studio
            </p>
          </FilmReveal>

          <FilmReveal delay={0.08}>
            <h2 className="mt-6 font-serif text-[clamp(2.65rem,5.4vw,4.85rem)] font-medium leading-[1.02] tracking-[-0.015em] text-[#FAF8F4]">
              Every great film begins somewhere.
            </h2>
          </FilmReveal>

          <FilmReveal delay={0.16}>
            <p className="mt-7 max-w-xl text-[17px] leading-[1.68] text-[#C8C1B4]">
              An entire filmmaking workspace. One creative vision. From
              screenplay to production — crafted in deep cinema contrast for
              directors, writers, students, and crews on location.
            </p>
          </FilmReveal>

          <FilmReveal delay={0.24}>
            <div className="mt-10 flex flex-wrap items-center gap-5 sm:gap-7">
              <a
                href="#workspace"
                onClick={() => triggerGlitch()}
                className="cta-sheen relative inline-flex h-12 items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap bg-[#FAF8F4] px-7 text-[13px] font-semibold tracking-[0.06em] text-[#070605] transition-colors duration-200 hover:bg-[#E5CFA0]"
              >
                Explore the workspace
                <ArrowRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => triggerStrike(true)}
                className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap border border-[#2F2A23] bg-[#14120F] px-6 text-[13px] font-medium tracking-[0.04em] text-[#DCEEFF] transition-colors hover:border-[#C9AC77] hover:text-[#FAF8F4]"
              >
                <Zap className="h-3.5 w-3.5 stroke-[1.75] text-[#C9AC77]" aria-hidden="true" />
                Test Thunder Transition
              </button>
            </div>
          </FilmReveal>

          {/* Quiet dark editorial highlights */}
          <FilmReveal delay={0.3}>
            <div className="mt-14 grid max-w-xl grid-cols-1 gap-6 border-t border-[#25211C] pt-7 sm:grid-cols-3">
              <div>
                <p className="font-serif text-xl font-medium text-[#FAF8F4]">
                  Unified Studio
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#938C80]">
                  Script, storyboard, pitch, budget, and capture.
                </p>
              </div>
              <div>
                <p className="font-serif text-xl font-medium text-[#FAF8F4]">
                  Offline-First
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#938C80]">
                  Built to work reliably without cell coverage.
                </p>
              </div>
              <div>
                <p className="font-serif text-xl font-medium text-[#FAF8F4]">
                  CineLink Ready
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#938C80]">
                  Local LAN and hotspot director monitoring.
                </p>
              </div>
            </div>
          </FilmReveal>
        </div>

        {/* Right sculpted Android hardware live preview */}
        <FilmReveal delay={0.18} className="flex flex-col items-center lg:col-span-5">
          <motion.div
            whileHover={{ y: -6 }}
            transition={{ duration: 0.45, ease: CINEMA_EASE }}
            className="relative w-full max-w-[340px]"
          >
            {/* Electric champagne back rim glow */}
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[64px] bg-[radial-gradient(circle,rgba(201,172,119,0.22)_0%,rgba(126,184,255,0.08)_45%,transparent_72%)] blur-2xl"
            />

            {/* Dark brushed titanium Android frame */}
            <div className="relative overflow-hidden rounded-[44px] border-[6px] border-[#26221C] bg-[#070605] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.85),0_0_0_1px_rgba(201,172,119,0.18)]">
              {/* Top bezel with subtle camera punch-hole */}
              <div className="flex h-8 items-center justify-between bg-[#0E0D0B] px-6 text-[10px] font-medium text-[#C8C1B4]">
                <span className="font-mono tabular">09:41</span>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[#030303] ring-1 ring-white/15"
                />
                <span className="font-mono tabular text-[#C9AC77]">LIVE</span>
              </div>

              {/* Dynamic illustrative live preview screen */}
              <div className="h-[440px] overflow-hidden border-y border-[#25211C]">
                <AndroidLivePreviewScreen activeTab={activeTab} />
              </div>

              {/* Interactive tab bar inside phone */}
              <div
                role="tablist"
                aria-label="Illustrative live workspace preview sections"
                className="grid grid-cols-4 bg-[#0B0A08] px-2 pb-4 pt-2"
              >
                {CONCEPT_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => handleTabChange(tab.id)}
                      className={`whitespace-nowrap px-1 py-2 text-[10.5px] font-medium tracking-wide transition-colors ${
                        isActive
                          ? 'text-[#E5CFA0]'
                          : 'text-[#817A6F] hover:text-[#FAF8F4]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>

          <p className="mt-6 text-center text-[12px] tracking-wide text-[#938C80]">
            Illustrative live preview concept · Tap tabs for glitch transition
          </p>
        </FilmReveal>
      </div>
    </section>
  );
}
