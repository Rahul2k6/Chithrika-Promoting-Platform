import { motion } from 'framer-motion';
import { ArrowUpRight, Download } from 'lucide-react';
import { RELEASE_CONFIG } from '../config/release';
import { MEDIA_ASSETS } from '../data/studioData';
import { CinemaReelBackdrop } from './CinemaReelBackdrop';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

export function DownloadSection() {
  return (
    <section
      id="download"
      className="relative overflow-hidden border-t border-[#C9AC77]/25 bg-[#070605] py-20 text-[#F5F2EC] sm:py-32 lg:py-36"
    >
      {/* Looping full-bleed video-style background showreel behind the download stage */}
      <CinemaReelBackdrop intervalMs={4400} opacityClass="opacity-45" />

      <div className="relative z-10 mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-14 px-5 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Highlighted direct APK download stage */}
        <div className="lg:col-span-7">
          <FilmReveal>
            <div className="flex items-center gap-3.5 sm:gap-4">
              <div className="h-12 w-12 shrink-0 overflow-hidden border border-[#C9AC77]/50 bg-[#070605]/80 p-1.5 backdrop-blur-md sm:h-14 sm:w-14 sm:p-2">
                <img
                  src={MEDIA_ASSETS.logo}
                  alt="Chithrika Android app icon"
                  referrerPolicy="no-referrer"
                  className="logo-screen h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#E5CFA0] uppercase sm:text-[11.5px] sm:tracking-[0.2em]">
                  Direct Android Release · {RELEASE_CONFIG.version}
                </p>
                <p className="mt-0.5 text-[12.5px] text-[#B8B1A5] sm:text-[13px]">
                  {RELEASE_CONFIG.channel}
                </p>
              </div>
            </div>
          </FilmReveal>

          <FilmReveal delay={0.08}>
            <h2 className="mt-7 font-serif text-[clamp(2.45rem,6vw,5.4rem)] font-medium leading-[0.98] text-[#FAF8F4] sm:mt-8">
              Get Chithrika
              <br />
              <span className="italic text-[#C9AC77]">on Android.</span>
            </h2>
          </FilmReveal>

          {/* Clean unboxed spec strip */}
          <FilmReveal delay={0.14}>
            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-white/15 py-4 font-mono text-[11px] tracking-[0.06em] text-[#FAF8F4] sm:mt-8 sm:gap-x-6 sm:py-5 sm:text-[12px]">
              <span className="text-[#E5CFA0]">{RELEASE_CONFIG.version}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>chithrika.apk</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>{RELEASE_CONFIG.minAndroid}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>{RELEASE_CONFIG.architecture}</span>
            </div>
          </FilmReveal>

          {/* Prominent glowing download button */}
          <FilmReveal delay={0.2}>
            <div className="mt-8 flex flex-col items-stretch gap-4 sm:mt-10 sm:flex-row sm:items-center sm:gap-5">
              <div className="relative w-full sm:w-auto">
                <div
                  aria-hidden="true"
                  className="download-halo pointer-events-none absolute -inset-2 bg-[#C9AC77]/40 blur-2xl"
                />
                <a
                  href={RELEASE_CONFIG.apkUrl}
                  download={RELEASE_CONFIG.apkFilename}
                  rel="noopener noreferrer"
                  className="cta-sheen-auto relative inline-flex h-14 w-full items-center justify-center gap-3 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-7 text-[13.5px] font-semibold tracking-[0.07em] text-[#070605] shadow-[0_20px_55px_-10px_rgba(201,172,119,0.6)] transition-colors duration-200 hover:bg-[#E5CFA0] sm:h-[60px] sm:w-auto sm:px-10 sm:text-[14px]"
                >
                  <Download className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
                  Download chithrika.apk
                </a>
              </div>

              <a
                href={RELEASE_CONFIG.releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-14 w-full items-center justify-center gap-2 whitespace-nowrap border border-white/25 bg-[#070605]/55 px-7 text-[13px] font-medium tracking-[0.05em] text-[#FAF8F4] backdrop-blur-md transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#E5CFA0] sm:h-[60px] sm:w-auto"
              >
                GitHub Release
                <ArrowUpRight className="h-4 w-4 stroke-[1.6]" aria-hidden="true" />
              </a>
            </div>
          </FilmReveal>
        </div>

        {/* Floating Android frame showcasing glowing brand emblem */}
        <FilmReveal delay={0.18} className="flex justify-center lg:col-span-5">
          <div className="cinema-float relative w-full max-w-[300px] sm:max-w-[335px]">
            <div
              aria-hidden="true"
              className="download-halo absolute -inset-8 rounded-[68px] bg-[radial-gradient(circle,rgba(201,172,119,0.34)_0%,rgba(158,203,255,0.12)_50%,transparent_72%)] blur-2xl"
            />
            <motion.div
              whileHover={{ rotateY: 5, scale: 1.02 }}
              transition={{ duration: 0.45, ease: CINEMA_EASE }}
              style={{ transformPerspective: 1100 }}
              className="relative overflow-hidden rounded-[46px] border-[6px] border-[#2A251F] bg-[#070605] shadow-[0_44px_100px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(201,172,119,0.3)]"
            >
              <div className="flex h-8 items-center justify-center bg-[#070605]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[#1C1A17] ring-1 ring-white/15"
                />
              </div>

              <div className="relative flex aspect-[9/17] flex-col items-center justify-between overflow-hidden bg-[#070605] px-7 pb-10 pt-12 text-center">
                <div className="live-ken-burns pointer-events-none absolute inset-0">
                  <SafeImage
                    src={MEDIA_ASSETS.cameraRig}
                    alt="Cinema camera matte-box backdrop"
                    dark
                    className="h-full w-full object-cover opacity-45"
                  />
                </div>
                <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070605]/55 via-[#070605]/70 to-[#070605]" />

                <div className="relative z-10 mt-10 flex flex-col items-center">
                  <div className="h-28 w-28">
                    <img
                      src={MEDIA_ASSETS.logo}
                      alt="Chithrika emblem"
                      referrerPolicy="no-referrer"
                      className="logo-screen h-full w-full object-contain drop-shadow-[0_0_32px_rgba(201,172,119,0.45)]"
                    />
                  </div>
                  <p className="mt-6 font-serif text-3xl font-medium tracking-[0.22em] text-[#FAF8F4] uppercase">
                    Chithrika
                  </p>
                  <p className="mt-2 font-serif text-base italic text-[#C9AC77]">
                    Ready to roll.
                  </p>
                </div>

                <a
                  href={RELEASE_CONFIG.apkUrl}
                  download={RELEASE_CONFIG.apkFilename}
                  rel="noopener noreferrer"
                  className="relative z-10 inline-flex w-full items-center justify-center gap-2 border border-[#C9AC77]/65 bg-[#C9AC77]/15 py-3 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#E5CFA0] uppercase backdrop-blur-md transition-colors hover:bg-[#C9AC77] hover:text-[#070605]"
                >
                  <Download className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  Install {RELEASE_CONFIG.version}
                </a>
              </div>
            </motion.div>
          </div>
        </FilmReveal>
      </div>
    </section>
  );
}
