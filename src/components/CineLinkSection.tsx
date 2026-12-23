import { motion } from 'framer-motion';
import { Camera, Film, Globe, HardDrive, Monitor, Wifi } from 'lucide-react';
import { useState } from 'react';
import { CINELINK_PILLARS, MEDIA_ASSETS } from '../data/studioData';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

type LinkMode = 'lan' | 'webrtc';

function CineLinkTopologyDiagram({ mode }: { mode: LinkMode }) {
  const isLan = mode === 'lan';

  return (
    <div className="relative overflow-hidden border border-[#25211C] bg-[#0D0C0A] p-6 sm:p-10">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-20" />

      <div className="relative z-10 flex flex-col justify-between gap-4 border-b border-[#25211C] pb-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#C9AC77] uppercase">
            Signal Architecture
          </p>
          <p className="mt-1 font-serif text-2xl text-[#FAF8F4]">
            {isLan
              ? 'Offline LAN & Hotspot (Primary Path)'
              : 'Internet & WebRTC (Secondary Path)'}
          </p>
        </div>
        <p className="font-mono text-[11.5px] text-[#B8B1A5]">
          {isLan ? 'No internet required' : 'Remote session relay'}
        </p>
      </div>

      {/* Responsive interactive architecture grid */}
      <div className="relative z-10 mt-8 grid grid-cols-1 items-center gap-6 lg:grid-cols-11">
        {/* Column 1: Multi-Camera Sources */}
        <div className="space-y-3 lg:col-span-3">
          {['Camera A', 'Camera B', 'Camera C'].map((cam) => (
            <div
              key={cam}
              className="flex items-center justify-between border border-[#2C2822] bg-[#14120F] px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <Camera className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
                <span className="text-[13.5px] font-medium text-[#F5F2EC]">
                  {cam}
                </span>
              </div>
              <span className="font-mono text-[10.5px] text-[#938C80]">
                Rec Local
              </span>
            </div>
          ))}
        </div>

        {/* Column 2: Animated Flow Paths (Desktop SVG) */}
        <div className="hidden h-48 items-center justify-center lg:col-span-2 lg:flex">
          <svg
            viewBox="0 0 120 160"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {[26, 80, 134].map((y, i) => (
              <g key={y}>
                <path
                  d={`M0,${y} C55,${y} 65,80 120,80`}
                  fill="none"
                  stroke="#2C2822"
                  strokeWidth="1.25"
                />
                <motion.path
                  key={`${mode}-${i}`}
                  d={`M0,${y} C55,${y} 65,80 120,80`}
                  fill="none"
                  stroke={isLan ? '#C9AC77' : '#9ECBFF'}
                  strokeWidth="2"
                  strokeDasharray="6 8"
                  initial={{ strokeDashoffset: 40, opacity: 0.45 }}
                  animate={{ strokeDashoffset: 0, opacity: 1 }}
                  transition={{
                    duration: isLan ? 0.9 : 1.5,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: 'linear',
                  }}
                />
              </g>
            ))}
          </svg>
        </div>

        {/* Column 3: Active Connection Hub + Separate Master Isolation */}
        <div className="space-y-4 lg:col-span-3">
          <motion.div
            key={mode}
            initial={{ opacity: 0.65, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: CINEMA_EASE }}
            className={`border px-5 py-5 transition-colors ${
              isLan
                ? 'border-[#C9AC77]/80 bg-[#1B1711] shadow-[0_0_28px_rgba(201,172,119,0.12)]'
                : 'border-[#9ECBFF]/65 bg-[#121820] shadow-[0_0_28px_rgba(158,203,255,0.12)]'
            }`}
          >
            <div className="flex items-center gap-3">
              {isLan ? (
                <Wifi className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
              ) : (
                <Globe className="h-4 w-4 stroke-[1.5] text-[#9ECBFF]" aria-hidden="true" />
              )}
              <span className="text-[13px] font-medium text-[#FAF8F4]">
                {isLan ? 'Local LAN / Hotspot' : 'WebRTC Relay'}
              </span>
            </div>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#CFC9BE]">
              {isLan
                ? 'Low-latency adaptive live preview routed directly across devices on location.'
                : 'Secondary remote preview path when cast, producers, or crew connect over internet.'}
            </p>
          </motion.div>

          <div className="border border-[#2C2822] bg-[#14120F] px-5 py-4">
            <div className="flex items-center gap-3">
              <HardDrive
                className="h-4 w-4 stroke-[1.5] text-[#F5F2EC]"
                aria-hidden="true"
              />
              <span className="text-[13px] font-medium text-[#F5F2EC]">
                Local Master Recording
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#9E978B]">
              Kept strictly separate from preview streams to protect full capture
              quality on each device.
            </p>
          </div>
        </div>

        {/* Column 4: Outgoing Arrow */}
        <div className="hidden h-24 items-center justify-center lg:col-span-1 lg:flex">
          <svg viewBox="0 0 60 40" className="h-full w-full" aria-hidden="true">
            <line
              x1="0"
              y1="20"
              x2="58"
              y2="20"
              stroke={isLan ? '#C9AC77' : '#9ECBFF'}
              strokeWidth="1.75"
              strokeDasharray="4 6"
            />
            <polygon
              points="52,15 60,20 52,25"
              fill={isLan ? '#C9AC77' : '#9ECBFF'}
            />
          </svg>
        </div>

        {/* Column 5: Director Monitor & Post Sync */}
        <div className="space-y-3 lg:col-span-2">
          <div className="border border-[#2C2822] bg-[#14120F] px-4 py-4">
            <Monitor className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
            <p className="mt-2.5 text-[13px] font-medium text-[#FAF8F4]">
              Director Monitor
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#938C80]">
              Adaptive live preview
            </p>
          </div>
          <div className="border border-[#2C2822] bg-[#14120F] px-4 py-4">
            <Film className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
            <p className="mt-2.5 text-[13px] font-medium text-[#FAF8F4]">
              Multicam Export
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#938C80]">
              Resilient transfer &amp; sync
            </p>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="relative z-10 mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#25211C] pt-5 text-[11.5px] text-[#938C80]">
        <span>Adaptive preview stream separated from master capture</span>
        <span aria-hidden="true">·</span>
        <span>Conceptual system diagram</span>
      </div>
    </div>
  );
}

export function CineLinkSection() {
  const [mode, setMode] = useState<LinkMode>('lan');
  const { triggerStrike } = useCinemaFX();

  const handleModeSwitch = (nextMode: LinkMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    triggerStrike();
  };

  return (
    <section
      id="cinelink"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-32 lg:py-36"
    >
      <div
        aria-hidden="true"
        className="storm-glow pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_40%_at_75%_20%,rgba(158,203,255,0.22)_0%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="film-grain pointer-events-none absolute inset-0 opacity-[0.045]"
      />

      <div className="relative z-10 mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
                CineLink Production System
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-5 font-serif text-[clamp(2.5rem,5vw,4.45rem)] font-medium leading-[1.02] text-[#FAF8F4]">
                The set. Connected.
              </h2>
            </FilmReveal>
            <FilmReveal delay={0.14}>
              <p className="mt-4 font-serif text-xl italic text-[#C9AC77]">
                CineLink — Built for filmmaking collaboration.
              </p>
            </FilmReveal>
          </div>

          {/* Functional connection mode switcher with strike FX */}
          <FilmReveal delay={0.18} className="lg:col-span-5 lg:justify-self-end">
            <div
              role="tablist"
              aria-label="CineLink connection method"
              className="inline-flex w-full border border-[#2F2A23] bg-[#12100D] p-1 sm:w-auto"
            >
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'lan'}
                onClick={() => handleModeSwitch('lan')}
                className={`flex-1 whitespace-nowrap px-4 py-2.5 text-[12px] font-semibold tracking-wide transition-colors sm:flex-none ${
                  mode === 'lan'
                    ? 'bg-[#C9AC77] text-[#070605]'
                    : 'text-[#CFC9BE] hover:text-[#FAF8F4]'
                }`}
              >
                LAN &amp; Hotspot
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'webrtc'}
                onClick={() => handleModeSwitch('webrtc')}
                className={`flex-1 whitespace-nowrap px-4 py-2.5 text-[12px] font-semibold tracking-wide transition-colors sm:flex-none ${
                  mode === 'webrtc'
                    ? 'bg-[#DCEEFF] text-[#070605]'
                    : 'text-[#CFC9BE] hover:text-[#FAF8F4]'
                }`}
              >
                Internet / WebRTC
              </button>
            </div>
          </FilmReveal>
        </div>

        {/* Cinematic director monitoring live-framed hero photograph */}
        <FilmReveal delay={0.12} className="mt-12">
          <div className="relative overflow-hidden border border-[#25211C] bg-[#0F0E0C]">
            <div className="live-ken-burns">
              <SafeImage
                src={MEDIA_ASSETS.directorSet}
                alt="Director watching wireless field monitor while cameras operate on soundstage"
                dark
                className="aspect-[16/9] max-h-[540px] w-full object-cover"
              />
            </div>
            <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/85 via-transparent to-[#070605]/30" />

            {/* Live viewfinder corner marks */}
            <div className="pointer-events-none absolute left-5 top-5 flex items-center gap-3 bg-[#070605]/70 px-3 py-1.5 font-mono text-[11px] text-[#FAF8F4] backdrop-blur-sm">
              <span className="text-[#C9AC77]">MONITOR</span>
              <LiveTimecode startFrames={41204} />
            </div>

            <div className="absolute bottom-6 left-6 right-6 flex flex-col justify-between gap-2 text-[12px] text-[#E6E0D6] sm:flex-row sm:items-end">
              <span className="font-serif text-lg italic text-[#FAF8F4]">
                Multi-camera oversight without leaving the director&apos;s sightline.
              </span>
              <span className="font-mono text-[11px] text-[#C9AC77]">
                {mode === 'lan'
                  ? 'Active Path: Offline LAN / Hotspot'
                  : 'Active Path: Internet / WebRTC'}
              </span>
            </div>
          </div>
        </FilmReveal>

        {/* Interactive architecture topology */}
        <FilmReveal delay={0.18} className="mt-10">
          <CineLinkTopologyDiagram mode={mode} />
        </FilmReveal>

        {/* 6 CineLink pillars */}
        <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-10 border-t border-[#25211C] pt-14 md:grid-cols-2 lg:grid-cols-3">
          {CINELINK_PILLARS.map((pillar, idx) => (
            <FilmReveal key={pillar.title} delay={(idx % 3) * 0.06}>
              <div className="flex h-full flex-col border-b border-[#25211C] pb-8">
                <span className="text-[11.5px] font-medium tracking-[0.12em] text-[#C9AC77] uppercase">
                  {pillar.tag}
                </span>
                <h3 className="mt-3 font-serif text-[26px] font-medium leading-[1.18] text-[#FAF8F4]">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-[14.5px] leading-[1.68] text-[#B8B1A5]">
                  {pillar.detail}
                </p>
              </div>
            </FilmReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
