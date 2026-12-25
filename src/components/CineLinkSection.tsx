import { motion } from 'framer-motion';
import { Camera, Film, Globe, HardDrive, Monitor, Wifi } from 'lucide-react';
import { useState } from 'react';
import { MEDIA_ASSETS } from '../data/studioData';
import { LiveTimecode } from './LiveTimecode';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

type LinkMode = 'lan' | 'webrtc';

const COMPACT_SPECS = [
  { tag: 'Primary', title: 'LAN & Hotspot' },
  { tag: 'Fallback', title: 'WebRTC Relay' },
  { tag: 'Preview', title: 'Adaptive Stream' },
  { tag: 'Safety', title: 'Isolated Local Master' },
  { tag: 'Transfer', title: 'Resilient Sync' },
  { tag: 'Post', title: 'Multicam Timeline' },
] as const;

function CineLinkTopologyDiagram({ mode }: { mode: LinkMode }) {
  const isLan = mode === 'lan';

  return (
    <div className="relative overflow-hidden border border-[#25211C] bg-[#0D0C0A] p-6 sm:p-9">
      <div className="scanlines pointer-events-none absolute inset-0 opacity-20" />

      <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-11">
        {/* Multi-Camera Sources */}
        <div className="space-y-3 lg:col-span-3">
          {['Cam A', 'Cam B', 'Cam C'].map((cam) => (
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
              <span className="font-mono text-[10px] text-[#938C80]">
                LOCAL REC
              </span>
            </div>
          ))}
        </div>

        {/* Animated Signal Flow Paths */}
        <div className="hidden h-44 items-center justify-center lg:col-span-2 lg:flex">
          <svg viewBox="0 0 120 160" className="h-full w-full overflow-visible" aria-hidden="true">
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
                  strokeWidth="2.2"
                  strokeDasharray="6 8"
                  initial={{ strokeDashoffset: 40, opacity: 0.5 }}
                  animate={{ strokeDashoffset: 0, opacity: 1 }}
                  transition={{
                    duration: isLan ? 0.85 : 1.4,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: 'linear',
                  }}
                />
              </g>
            ))}
          </svg>
        </div>

        {/* Active Hub + Local Master */}
        <div className="space-y-3 lg:col-span-3">
          <motion.div
            key={mode}
            initial={{ opacity: 0.65, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: CINEMA_EASE }}
            className={`border px-5 py-4 transition-colors ${
              isLan
                ? 'border-[#C9AC77]/80 bg-[#1B1711] shadow-[0_0_28px_rgba(201,172,119,0.16)]'
                : 'border-[#9ECBFF]/65 bg-[#121820] shadow-[0_0_28px_rgba(158,203,255,0.16)]'
            }`}
          >
            <div className="flex items-center gap-3">
              {isLan ? (
                <Wifi className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
              ) : (
                <Globe className="h-4 w-4 stroke-[1.5] text-[#9ECBFF]" aria-hidden="true" />
              )}
              <span className="text-[13.5px] font-medium text-[#FAF8F4]">
                {isLan ? 'Offline LAN / Hotspot' : 'Internet / WebRTC'}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[10.5px] text-[#9E978B]">
              {isLan ? 'Zero internet needed' : 'Remote relay path'}
            </p>
          </motion.div>

          <div className="flex items-center gap-3 border border-[#2C2822] bg-[#14120F] px-5 py-3.5">
            <HardDrive className="h-4 w-4 stroke-[1.5] text-[#F5F2EC]" aria-hidden="true" />
            <span className="text-[13px] font-medium text-[#F5F2EC]">
              Isolated Local Master
            </span>
          </div>
        </div>

        {/* Outgoing Arrow */}
        <div className="hidden h-20 items-center justify-center lg:col-span-1 lg:flex">
          <svg viewBox="0 0 60 40" className="h-full w-full" aria-hidden="true">
            <line
              x1="0"
              y1="20"
              x2="58"
              y2="20"
              stroke={isLan ? '#C9AC77' : '#9ECBFF'}
              strokeWidth="1.8"
              strokeDasharray="4 6"
            />
            <polygon
              points="52,15 60,20 52,25"
              fill={isLan ? '#C9AC77' : '#9ECBFF'}
            />
          </svg>
        </div>

        {/* Output Monitors */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center gap-3 border border-[#2C2822] bg-[#14120F] px-4 py-3.5">
            <Monitor className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
            <span className="text-[13px] font-medium text-[#FAF8F4]">Director View</span>
          </div>
          <div className="flex items-center gap-3 border border-[#2C2822] bg-[#14120F] px-4 py-3.5">
            <Film className="h-4 w-4 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
            <span className="text-[13px] font-medium text-[#FAF8F4]">Multicam Sync</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CineLinkSection() {
  const [mode, setMode] = useState<LinkMode>('lan');

  return (
    <section
      id="cinelink"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-28"
    >
      <div className="relative z-10 mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <FilmReveal>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                CineLink System
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-4 font-serif text-[clamp(2.5rem,5.2vw,4.6rem)] font-medium leading-[1.0] text-[#FAF8F4]">
                The set. <span className="italic text-[#C9AC77]">Connected.</span>
              </h2>
            </FilmReveal>
          </div>

          <FilmReveal delay={0.14} className="w-full sm:w-auto">
            <div
              role="tablist"
              aria-label="CineLink connection method"
              className="inline-flex w-full border border-[#2F2A23] bg-[#12100D] p-1 sm:w-auto"
            >
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'lan'}
                onClick={() => setMode('lan')}
                className={`min-h-[44px] flex-1 whitespace-nowrap px-4 py-2.5 text-[12px] font-semibold tracking-wide transition-colors sm:min-h-0 sm:flex-none sm:px-5 ${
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
                onClick={() => setMode('webrtc')}
                className={`min-h-[44px] flex-1 whitespace-nowrap px-4 py-2.5 text-[12px] font-semibold tracking-wide transition-colors sm:min-h-0 sm:flex-none sm:px-5 ${
                  mode === 'webrtc'
                    ? 'bg-[#DCEEFF] text-[#070605]'
                    : 'text-[#CFC9BE] hover:text-[#FAF8F4]'
                }`}
              >
                WebRTC
              </button>
            </div>
          </FilmReveal>
        </div>

        {/* Full-bleed live animated director monitor */}
        <FilmReveal delay={0.12} className="mt-8 sm:mt-10">
          <div className="relative overflow-hidden border border-[#25211C] bg-[#0F0E0C]">
            <div className="live-ken-burns">
              <SafeImage
                src={MEDIA_ASSETS.directorSet}
                alt="Director watching wireless field monitor while cameras operate on soundstage"
                dark
                className="aspect-[16/10] max-h-[500px] w-full object-cover sm:aspect-[16/9]"
              />
            </div>
            <div className="scanlines pointer-events-none absolute inset-0 opacity-28" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/85 via-transparent to-[#070605]/30" />

            <span className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-[#C9AC77]/75 sm:left-4 sm:top-4 sm:h-5 sm:w-5" />
            <span className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-[#C9AC77]/75 sm:right-4 sm:top-4 sm:h-5 sm:w-5" />

            <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 bg-[#070605]/72 px-2.5 py-1 font-mono text-[10px] text-[#FAF8F4] backdrop-blur-sm sm:left-6 sm:top-6 sm:gap-3 sm:px-3 sm:py-1.5 sm:text-[11px]">
              <span className="text-[#C9AC77]">MONITOR</span>
              <LiveTimecode startFrames={41204} />
            </div>

            <div className="absolute bottom-3.5 right-4 font-mono text-[10px] tracking-[0.08em] text-[#E5CFA0] sm:bottom-5 sm:right-6 sm:text-[11px]">
              {mode === 'lan' ? 'ACTIVE · LAN / HOTSPOT' : 'ACTIVE · WEBRTC'}
            </div>
          </div>
        </FilmReveal>

        {/* Animated interactive signal diagram */}
        <FilmReveal delay={0.16} className="mt-8">
          <CineLinkTopologyDiagram mode={mode} />
        </FilmReveal>

        {/* Ultra-crisp 6-spec strip */}
        <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-[#25211C] pt-8 md:grid-cols-3 lg:grid-cols-6">
          {COMPACT_SPECS.map((spec) => (
            <div key={spec.title}>
              <p className="font-mono text-[10.5px] tracking-[0.14em] text-[#C9AC77] uppercase">
                {spec.tag}
              </p>
              <p className="mt-1.5 font-serif text-xl font-medium text-[#FAF8F4]">
                {spec.title}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
