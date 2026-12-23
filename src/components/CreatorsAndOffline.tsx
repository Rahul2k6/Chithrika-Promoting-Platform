import {
  CREATOR_AUDIENCES,
  MEDIA_ASSETS,
  OFFLINE_CAPABILITY_MATRIX,
} from '../data/studioData';
import { FilmReveal, RuleDraw } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

export function CreatorsSection() {
  return (
    <section
      id="creators"
      className="border-t border-[#201C17] bg-[#0B0A08] py-24 text-[#F5F2EC] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="max-w-3xl">
          <FilmReveal>
            <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
              Designed for Creators
            </p>
          </FilmReveal>
          <FilmReveal delay={0.08}>
            <h2 className="mt-5 font-serif text-[clamp(2.25rem,4.6vw,3.9rem)] font-medium leading-[1.04] text-[#FAF8F4]">
              Made for the people who make films.
            </h2>
          </FilmReveal>
        </div>

        <RuleDraw className="mt-14" />

        <div className="divide-y divide-[#25211C]">
          {CREATOR_AUDIENCES.map((audience, idx) => (
            <FilmReveal key={audience.index} delay={idx * 0.06}>
              <div className="grid grid-cols-1 gap-6 py-12 lg:grid-cols-12 lg:items-baseline lg:gap-10">
                <div className="flex items-baseline gap-4 lg:col-span-4">
                  <span className="font-mono text-[12px] tabular text-[#C9AC77]">
                    {audience.index}
                  </span>
                  <h3 className="font-serif text-[30px] font-medium leading-[1.12] text-[#FAF8F4]">
                    {audience.role}
                  </h3>
                </div>

                <div className="lg:col-span-5">
                  <p className="font-serif text-xl italic text-[#E5CFA0]">
                    {audience.headline}
                  </p>
                  <p className="mt-3 text-[15px] leading-[1.7] text-[#C8C1B4]">
                    {audience.description}
                  </p>
                </div>

                <div className="lg:col-span-3 lg:text-right">
                  <p className="text-[12.5px] tracking-wide text-[#938C80]">
                    {audience.focus}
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
      className="border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
                Offline-First Philosophy
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-5 font-serif text-[clamp(2.2rem,4.4vw,3.7rem)] font-medium leading-[1.06] text-[#FAF8F4]">
                Your creativity shouldn&apos;t need an internet connection.
              </h2>
            </FilmReveal>
            <FilmReveal delay={0.14}>
              <p className="mt-6 text-[16px] leading-[1.72] text-[#C8C1B4]">
                Soundstages have concrete walls. Location shoots sit far from
                cell towers. Chithrika stores your writing, boards, plans, PDF
                exports, and local master recordings directly on the device — so
                the work continues uninterrupted.
              </p>
            </FilmReveal>
            <FilmReveal delay={0.2}>
              <p className="mt-4 text-[15px] leading-[1.7] text-[#B8B1A5]">
                When you choose to connect, optional Gemini AI assistance and
                CineLink&apos;s secondary WebRTC relay are ready to support you.
                Not every AI capability operates offline, and Chithrika never
                forces a cloud connection to keep your film moving forward.
              </p>
            </FilmReveal>
          </div>

          <FilmReveal delay={0.16} className="lg:col-span-6">
            <div className="relative overflow-hidden border border-[#25211C] bg-[#12100D]">
              <div className="live-ken-burns">
                <SafeImage
                  src={MEDIA_ASSETS.offlineFilmmaker}
                  alt="Independent filmmaker working calmly in a remote mountain landscape at golden hour"
                  dark
                  className="aspect-[16/10] w-full object-cover opacity-90"
                />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/55 via-transparent to-transparent" />
            </div>
            <p className="mt-3 text-[12px] text-[#938C80]">
              Built for remote locations, rehearsal rooms, and quiet mornings before call time.
            </p>
          </FilmReveal>
        </div>

        {/* Transparent offline vs internet matrix */}
        <FilmReveal delay={0.12} className="mt-16">
          <div className="overflow-x-auto border-t border-[#C9AC77]/45">
            <table className="w-full min-w-[580px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#25211C] text-[11.5px] font-medium tracking-[0.12em] text-[#938C80] uppercase">
                  <th className="py-4 pr-6 font-medium">Workflow</th>
                  <th className="py-4 pr-6 font-medium">Connectivity</th>
                  <th className="py-4 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#25211C] text-[14.5px]">
                {OFFLINE_CAPABILITY_MATRIX.map((row) => {
                  const requiresNet = row.offline === 'Requires internet';
                  return (
                    <tr key={row.capability}>
                      <td className="py-4 pr-6 font-medium text-[#FAF8F4]">
                        {row.capability}
                      </td>
                      <td
                        className={`py-4 pr-6 text-[13px] font-medium whitespace-nowrap ${
                          requiresNet ? 'text-[#9ECBFF]' : 'text-[#C9AC77]'
                        }`}
                      >
                        {row.offline}
                      </td>
                      <td className="py-4 text-[#B8B1A5]">{row.notes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </FilmReveal>
      </div>
    </section>
  );
}
