import { ArrowUpRight } from 'lucide-react';
import { FilmReveal, RuleDraw } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

const FOUNDER_LEADERS = [
  {
    name: 'Rahul Medapati',
    role: 'Founder & Developer',
    description:
      'Creator of Chithrika — driven to build an accessible, offline-first Android filmmaking workspace for storytellers everywhere.',
    linkedin: 'https://www.linkedin.com/in/medapatirahul4222',
    image: '/assets/aistudio/WhatsApp_Image_2026-12-24_at_11.41.58_AM_4b8c00d3.jpeg',
    imageAlt: 'Portrait of Rahul Medapati, Founder and Developer of Chithrika',
    imageBg: 'bg-[#FFFFFF]',
    imageFit: 'h-full w-full rounded-full object-cover object-top',
  },
  {
    name: 'Venkat Balguri',
    role: 'Guidance & Application Tester',
    description:
      'Guided Chithrika’s direction and tested real-world filmmaking workflows to keep the experience dependable before release.',
    linkedin: 'https://www.linkedin.com/in/venkatbalguri/',
    image: '/assets/aistudio/image_3bb21a34.png',
    imageAlt: 'Portrait of Venkat Balguri, Guidance and Application Tester for Chithrika',
    imageBg: 'bg-[#191613]',
    imageFit: 'h-full w-full rounded-full object-contain',
  },
] as const;

const MARKETING_TEAM = [
  {
    name: 'Nagendra Bonkuri',
    role: 'Social Media Marketing',
    note: 'Outreach, community storytelling, and connecting Chithrika with independent filmmakers.',
    image: '/assets/aistudio/WhatsApp_Image_2026-12-24_at_11.34.55_AM_b405497f.jpeg',
    imageAlt: 'Portrait of Nagendra Bonkuri, Social Media Marketing for Chithrika',
  },
  {
    name: 'Chethan Neelapu',
    role: 'Social Media Marketing',
    note: 'Brand presence, campaign direction, and bringing the filmmaking workspace to creators.',
    image: '/assets/aistudio/WhatsApp_Image_2026-12-24_at_11.21.19_AM_f0146ee1.jpeg',
    imageAlt: 'Portrait of Chethan Neelapu, Social Media Marketing for Chithrika',
  },
] as const;

export function TeamSection() {
  return (
    <section
      id="team"
      className="relative overflow-hidden border-t border-[#201C17] bg-[#070605] py-24 text-[#F5F2EC] sm:py-32"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-10 h-[440px] w-[440px] rounded-full bg-[#C9AC77]/[0.06] blur-[130px]"
      />

      <div className="relative z-10 mx-auto max-w-[1320px] px-6 lg:px-12">
        {/* Section kicker + heading */}
        <div className="max-w-3xl">
          <FilmReveal>
            <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
              About the Developer &amp; Team
            </p>
          </FilmReveal>
          <FilmReveal delay={0.08}>
            <h2 className="mt-5 font-serif text-[clamp(2.25rem,4.6vw,3.9rem)] font-medium leading-[1.04] text-[#FAF8F4]">
              Built by filmmakers, for filmmakers.
            </h2>
          </FilmReveal>
        </div>

        {/* Shared Founding Quote */}
        <FilmReveal delay={0.14}>
          <figure className="mt-12 border-y border-[#25211C] py-10 sm:py-12">
            <blockquote className="max-w-4xl font-serif text-[clamp(1.6rem,3vw,2.5rem)] font-normal italic leading-[1.28] text-[#F5F2EC]">
              “We built Chithrika so no filmmaker has to hold back a story for
              lack of resources. Every vision deserves a complete studio—never
              limited by budget or gear.”
            </blockquote>
            <figcaption className="mt-6 flex flex-wrap items-center gap-3 text-[13px] tracking-wide text-[#C9AC77]">
              <span className="font-medium">Rahul Medapati</span>
              <span aria-hidden="true" className="text-[#4F483E]">
                &amp;
              </span>
              <span className="font-medium">Venkat Balguri</span>
            </figcaption>
          </figure>
        </FilmReveal>

        {/* Leadership portraits: Rahul Medapati & Venkat Balguri */}
        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-10">
          {FOUNDER_LEADERS.map((person, idx) => (
            <FilmReveal key={person.name} delay={idx * 0.08}>
              <article className="group flex h-full flex-col items-center border border-[#25211C] bg-[#0C0B09] px-7 py-10 text-center transition-colors duration-300 hover:border-[#C9AC77]/45 sm:px-10 sm:py-12">
                <div className="relative h-48 w-48 shrink-0 rounded-full border border-[#C9AC77]/50 bg-[#14120F] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] transition-transform duration-500 ease-out group-hover:scale-[1.02] sm:h-56 sm:w-56">
                  <div className={`h-full w-full overflow-hidden rounded-full ${person.imageBg}`}>
                    <SafeImage
                      src={person.image}
                      alt={person.imageAlt}
                      dark
                      className={person.imageFit}
                    />
                  </div>
                </div>

                <p className="mt-7 text-[11.5px] font-medium tracking-[0.14em] text-[#C9AC77] uppercase">
                  {person.role}
                </p>

                <h3 className="mt-2 font-serif text-3xl font-medium leading-tight text-[#FAF8F4]">
                  {person.name}
                </h3>

                <p className="mt-4 max-w-md text-[14.5px] leading-[1.7] text-[#C8C1B4]">
                  {person.description}
                </p>

                <div className="mt-auto w-full pt-7">
                  <div className="border-t border-[#25211C] pt-5">
                    <a
                      href={person.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-[13px] font-medium tracking-wide text-[#FAF8F4] transition-colors hover:text-[#C9AC77]"
                    >
                      LinkedIn Profile
                      <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            </FilmReveal>
          ))}
        </div>

        {/* Social Media Marketing Team — matching circular portraits */}
        <RuleDraw className="mt-16" />

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="font-serif text-2xl font-medium text-[#FAF8F4]">
            Marketing &amp; Community Team
          </h3>
          <p className="text-[12.5px] text-[#938C80]">
            Social Media Marketing
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {MARKETING_TEAM.map((member, idx) => (
            <FilmReveal key={member.name} delay={idx * 0.08}>
              <article className="group flex h-full flex-col items-center gap-6 border border-[#25211C] bg-[#0C0B09] p-7 text-center transition-colors duration-300 hover:border-[#C9AC77]/45 sm:flex-row sm:items-center sm:p-8 sm:text-left">
                <div className="relative h-28 w-28 shrink-0 rounded-full border border-[#C9AC77]/50 bg-[#14120F] p-1.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.85)] transition-transform duration-500 ease-out group-hover:scale-[1.03] sm:h-32 sm:w-32">
                  <div className="h-full w-full overflow-hidden rounded-full bg-[#FFFFFF]">
                    <SafeImage
                      src={member.image}
                      alt={member.imageAlt}
                      dark
                      className="h-full w-full rounded-full object-cover object-top"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] text-[#C9AC77] uppercase">
                    {member.role}
                  </p>
                  <h4 className="mt-1 font-serif text-2xl font-medium text-[#FAF8F4]">
                    {member.name}
                  </h4>
                  <p className="mt-2 text-[14px] leading-[1.65] text-[#B8B1A5]">
                    {member.note}
                  </p>
                </div>
              </article>
            </FilmReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
