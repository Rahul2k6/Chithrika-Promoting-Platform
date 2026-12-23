import { motion } from 'framer-motion';
import { ArrowUpRight, Download } from 'lucide-react';
import { RELEASE_CONFIG } from '../config/release';
import { MEDIA_ASSETS } from '../data/studioData';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

export function DownloadSection() {
  const { triggerStrike, triggerGlitch } = useCinemaFX();

  return (
    <section
      id="download"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#0B0A08] py-24 text-[#F5F2EC] sm:py-32 lg:py-36"
    >
      {/* Distant ambient storm flash */}
      <div
        aria-hidden="true"
        className="storm-glow pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_75%_50%,rgba(220,238,255,0.22)_0%,rgba(201,172,119,0.12)_45%,transparent_80%)]"
      />
      <div
        aria-hidden="true"
        className="film-grain pointer-events-none absolute inset-0 opacity-[0.04]"
      />

      <div className="relative z-10 mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-16 px-6 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Left editorial download CTA */}
        <div className="lg:col-span-7">
          <FilmReveal>
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 overflow-hidden border border-[#2C261F] bg-[#070605] p-2">
                <img
                  src={MEDIA_ASSETS.logo}
                  alt="Chithrika Android app icon"
                  referrerPolicy="no-referrer"
                  className="logo-screen h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="font-serif text-lg font-medium tracking-[0.14em] text-[#FAF8F4] uppercase">
                  Chithrika for Android
                </p>
                <p className="text-[12.5px] text-[#938C80]">
                  {RELEASE_CONFIG.channel}
                </p>
              </div>
            </div>
          </FilmReveal>

          <FilmReveal delay={0.08}>
            <h2 className="mt-8 font-serif text-[clamp(2.5rem,5.2vw,4.55rem)] font-medium leading-[1.02] text-[#FAF8F4]">
              Your next film starts here.
            </h2>
          </FilmReveal>

          <FilmReveal delay={0.14}>
            <p className="mt-6 max-w-xl text-[16.5px] leading-[1.7] text-[#C8C1B4]">
              Step into a filmmaking workspace designed to bring your creative
              vision to life — from the first screenplay scene to production
              monitoring on set.
            </p>
          </FilmReveal>

          {/* Release metadata table */}
          <FilmReveal delay={0.2}>
            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 border-y border-[#25211C] py-6 sm:grid-cols-4">
              <div>
                <dt className="text-[11px] tracking-[0.12em] text-[#938C80] uppercase">
                  Version
                </dt>
                <dd className="mt-1 font-mono text-[13px] tabular text-[#C9AC77]">
                  {RELEASE_CONFIG.version}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.12em] text-[#938C80] uppercase">
                  Package
                </dt>
                <dd className="mt-1 font-mono text-[13px] tabular text-[#FAF8F4]">
                  {RELEASE_CONFIG.fileSize}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.12em] text-[#938C80] uppercase">
                  Platform
                </dt>
                <dd className="mt-1 font-mono text-[13px] tabular text-[#FAF8F4]">
                  {RELEASE_CONFIG.minAndroid}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-[0.12em] text-[#938C80] uppercase">
                  ABI
                </dt>
                <dd className="mt-1 font-mono text-[13px] tabular text-[#FAF8F4]">
                  {RELEASE_CONFIG.architecture}
                </dd>
              </div>
            </dl>
          </FilmReveal>

          <FilmReveal delay={0.24}>
            <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
              <a
                href={RELEASE_CONFIG.apkUrl}
                download={RELEASE_CONFIG.apkFilename}
                rel="noopener noreferrer"
                onClick={() => triggerStrike(true)}
                className="cta-sheen relative inline-flex h-13 w-full items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-8 text-[13px] font-semibold tracking-[0.06em] text-[#070605] transition-colors duration-200 hover:bg-[#E5CFA0] sm:w-auto"
              >
                <Download className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                Download Chithrika for Android
              </a>

              <a
                href={RELEASE_CONFIG.releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerGlitch()}
                className="inline-flex h-13 w-full items-center justify-center gap-2 whitespace-nowrap border border-[#2F2A23] px-7 text-[13px] font-medium tracking-[0.05em] text-[#F5F2EC] transition-colors duration-200 hover:border-[#C9AC77] hover:text-[#E5CFA0] sm:w-auto"
              >
                View v1.0.0 release
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
              </a>
            </div>
          </FilmReveal>

          <FilmReveal delay={0.28}>
            <p className="mt-5 text-[12.5px] leading-relaxed text-[#938C80]">
              Direct release asset:{' '}
              <span className="font-mono text-[11.5px] text-[#C8C1B4]">
                chithrika.apk
              </span>{' '}
              ({RELEASE_CONFIG.version}) via GitHub Releases. Enable “Install
              unknown apps” on Android if prompted.
            </p>
          </FilmReveal>
        </div>

        {/* Right premium Android presentation */}
        <FilmReveal delay={0.18} className="flex justify-center lg:col-span-5">
          <motion.div
            whileHover={{ y: -6 }}
            transition={{ duration: 0.45, ease: CINEMA_EASE }}
            className="relative w-full max-w-[340px]"
          >
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[64px] bg-[radial-gradient(circle,rgba(201,172,119,0.22)_0%,rgba(158,203,255,0.1)_50%,transparent_72%)] blur-2xl"
            />
            <div className="relative overflow-hidden rounded-[44px] border-[6px] border-[#26221C] bg-[#070605] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.88),0_0_0_1px_rgba(201,172,119,0.2)]">
              <div className="flex h-8 items-center justify-center bg-[#070605]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[#1C1A17] ring-1 ring-white/15"
                />
              </div>

              <div className="relative flex aspect-[9/17] flex-col items-center justify-between overflow-hidden bg-[#070605] px-7 pb-10 pt-12 text-center text-[#F5F2EC]">
                <div className="live-ken-burns pointer-events-none absolute inset-0">
                  <SafeImage
                    src={MEDIA_ASSETS.cameraRig}
                    alt="Cinema camera matte-box backdrop"
                    dark
                    className="h-full w-full object-cover opacity-35"
                  />
                </div>
                <div className="scanlines pointer-events-none absolute inset-0 opacity-25" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070605]/65 via-[#070605]/75 to-[#070605]" />

                <div className="relative z-10 mt-10 flex flex-col items-center">
                  <div className="h-24 w-24">
                    <img
                      src={MEDIA_ASSETS.logo}
                      alt="Chithrika emblem"
                      referrerPolicy="no-referrer"
                      className="logo-screen h-full w-full object-contain drop-shadow-[0_0_24px_rgba(201,172,119,0.3)]"
                    />
                  </div>
                  <p className="ambient-glitch-title mt-6 font-serif text-3xl font-medium tracking-[0.22em] text-[#FAF8F4] uppercase">
                    Chithrika
                  </p>
                  <p className="mt-2 font-serif text-base italic text-[#C9AC77]">
                    The art of making cinema.
                  </p>
                </div>

                <div className="relative z-10 w-full border-t border-[#25211C] pt-5 text-[11px] tracking-[0.1em] text-[#B8B1A5]">
                  {RELEASE_CONFIG.version} · Android Studio
                </div>
              </div>
            </div>
          </motion.div>
        </FilmReveal>
      </div>
    </section>
  );
}
