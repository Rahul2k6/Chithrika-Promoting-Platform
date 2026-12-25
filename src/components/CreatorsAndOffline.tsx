import { MEDIA_ASSETS } from '../data/studioData';
import { FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

const CREATOR_CARDS = [
  {
    index: '01',
    role: 'Indie Filmmakers',
    line: 'A whole production desk in one bag.',
    image: MEDIA_ASSETS.screenplay,
    alt: 'Screenplay manuscript in warm natural light',
  },
  {
    index: '02',
    role: 'Film Students',
    line: 'Learn cinema from script to multicam.',
    image: MEDIA_ASSETS.storyboard,
    alt: 'Storyboard sketches beside director viewfinder',
  },
  {
    index: '03',
    role: 'Production Crews',
    line: 'Every camera aligned on location.',
    image: MEDIA_ASSETS.cameraRig,
    alt: 'Cinema camera rig on set',
  },
] as const;

const OFFLINE_ITEMS = [
  'Screenplay Studio',
  'Storyboards & Pitch Decks',
  'Budgets & PDF Exports',
  'Local Master Capture',
  'CineLink LAN / Hotspot',
] as const;

const ONLINE_ITEMS = [
  'Optional Gemini AI',
  'WebRTC Remote Relay',
] as const;

export function CreatorsSection() {
  return (
    <section
      id="creators"
      className="border-t border-[#201C17] bg-[#0B0A08] py-20 text-[#F5F2EC] sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <FilmReveal>
          <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
            Built For
          </p>
          <h2 className="mt-4 font-serif text-[clamp(2.25rem,4.5vw,3.75rem)] font-medium leading-[1.04] text-[#FAF8F4]">
            Every kind of filmmaker.
          </h2>
        </FilmReveal>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {CREATOR_CARDS.map((card, idx) => (
            <FilmReveal key={card.index} delay={idx * 0.08}>
              <div className="group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden border border-[#25211C] bg-[#12100D]">
                <div className="live-ken-burns absolute inset-0">
                  <SafeImage
                    src={card.image}
                    alt={card.alt}
                    dark
                    className="h-full w-full object-cover opacity-72 transition-opacity duration-500 group-hover:opacity-95"
                  />
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/92 via-[#070605]/35 to-transparent" />
                <div className="relative z-10 p-6">
                  <span className="font-mono text-[11px] tabular text-[#C9AC77]">
                    {card.index}
                  </span>
                  <h3 className="mt-1 font-serif text-[28px] font-medium leading-tight text-[#FAF8F4]">
                    {card.role}
                  </h3>
                  <p className="mt-1 text-[13.5px] text-[#CFC9BE]">
                    {card.line}
                  </p>
                </div>
              </div>
            </FilmReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function OfflinePhilosophySection() {
  return (
    <section
      id="philosophy"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-28"
    >
      {/* Full-bleed atmospheric slow-moving mountain location backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="live-ken-burns h-full w-full">
          <SafeImage
            src={MEDIA_ASSETS.offlineFilmmaker}
            alt="Filmmaker working offline in a remote mountain landscape"
            dark
            className="h-full w-full object-cover opacity-35"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#070605]/92 via-[#070605]/72 to-[#070605]/92" />
      </div>

      <div className="relative z-10 mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-6">
          <FilmReveal>
            <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
              Offline-First
            </p>
            <h2 className="mt-4 font-serif text-[clamp(2.5rem,5vw,4.35rem)] font-medium leading-[1.02] text-[#FAF8F4]">
              No signal.
              <br />
              <span className="italic text-[#C9AC77]">Still rolling.</span>
            </h2>
          </FilmReveal>
        </div>

        <FilmReveal delay={0.12} className="lg:col-span-6">
          <div className="grid grid-cols-1 gap-8 border border-white/12 bg-[#0B0A08]/78 p-7 backdrop-blur-xl sm:grid-cols-2 sm:p-9">
            <div>
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                Works Offline
              </p>
              <ul className="mt-5 divide-y divide-[#25211C]">
                {OFFLINE_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="py-3 font-serif text-[20px] font-medium text-[#FAF8F4]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#9ECBFF] uppercase">
                Optional Online
              </p>
              <ul className="mt-5 divide-y divide-[#25211C]">
                {ONLINE_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="py-3 font-serif text-[20px] font-medium text-[#DCEEFF]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </FilmReveal>
      </div>
    </section>
  );
}
