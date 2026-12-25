import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Instagram,
  Linkedin,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CINEMA_EASE, FilmReveal, RuleDraw } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

interface MemberLink {
  label: string;
  href: string;
  icon: 'linkedin' | 'instagram' | 'portfolio';
}

interface HireBenefit {
  title: string;
  detail: string;
}

interface TeamMemberProfile {
  id: string;
  name: string;
  firstName: string;
  kicker: string;
  tagline: string;
  cardSummary: string;
  highlights: string;
  image: string;
  imageAlt: string;
  imageBg: string;
  imageFit: string;
  popupPitch: string;
  benefits: HireBenefit[];
  links: MemberLink[];
  group: 'leadership' | 'growth';
}

const TEAM_MEMBERS: TeamMemberProfile[] = [
  {
    id: 'rahul',
    name: 'Rahul Medapati',
    firstName: 'Rahul',
    kicker: 'Founder · App Developer · Writer · Director',
    tagline: 'From operating systems to directing cinema.',
    cardSummary:
      'Creator of Chithrika, custom OS & emulator builder, writer, and director—engineering ambitious software with a filmmaker’s eye.',
    highlights: 'App Dev · OS & Emulator · Writing & Direction',
    image:
      '/assets/aistudio/WhatsApp_Image_2026-12-24_at_3.05.59_PM_1401737a.jpeg',
    imageAlt:
      'Portrait of Rahul Medapati, Founder and Developer of Chithrika',
    imageBg: 'bg-[#12100E]',
    // Tight clean crop to align the pre-cut inner portrait circle seamlessly inside the gold ring
    imageFit:
      'h-full w-full rounded-full object-cover object-[50%_50%] scale-[1.23]',
    popupPitch:
      'Hire someone who doesn’t just build screens—he builds entire platforms, systems, and stories from first principles.',
    benefits: [
      {
        title: 'Full-Stack App Development',
        detail:
          'Builds complete, reliable Android and product ecosystems—proven by shipping Chithrika from vision to v1.0.0.',
      },
      {
        title: 'OS & Emulator Engineering',
        detail:
          'Created a custom operating system, emulator, and OS-based applications demonstrating rare low-level engineering depth.',
      },
      {
        title: 'Writer & Director Vision',
        detail:
          'Combines technical execution with cinematic storytelling, screenplay craft, and clear creative direction.',
      },
      {
        title: 'Builder of Chithrika',
        detail:
          'End-to-end ownership across architecture, offline-first design, workflow thinking, and final delivery.',
      },
    ],
    links: [
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/medapatirahul4222',
        icon: 'linkedin',
      },
    ],
    group: 'leadership',
  },
  {
    id: 'venkat',
    name: 'Venkat Balguri',
    firstName: 'Venkat',
    kicker: 'Guidance · QA Tester · Social Media Manager',
    tagline: 'Turning creative pages into 50.5K+ strong audiences.',
    cardSummary:
      'Guided and tested Chithrika while building @chalanachitram1.0 to 50.5K+ followers and launching his own digital marketing service.',
    highlights: '50.5K+ IG Growth · Digital Marketing · QA & Guidance',
    image:
      '/assets/aistudio/WhatsApp_Image_2026-12-24_at_2.03.54_PM_9129956d.jpeg',
    imageAlt:
      'Portrait of Venkat Balguri, Guidance and Application Tester for Chithrika',
    imageBg: 'bg-[#12100E]',
    // Tight clean crop to align the pre-cut inner portrait circle seamlessly inside the gold ring
    imageFit:
      'h-full w-full rounded-full object-cover object-[50%_50%] scale-[1.23]',
    popupPitch:
      'Work with a strategist who knows how to test a product rigorously—and grow a real audience around it.',
    benefits: [
      {
        title: '50.5K+ Followers on @chalanachitram1.0',
        detail:
          'Built and scaled an active Instagram cinema community through consistent content strategy and audience intuition.',
      },
      {
        title: 'Digital Marketing Service',
        detail:
          'Started his own digital marketing service and has already partnered with real clients to elevate their online reach.',
      },
      {
        title: 'Application Testing & Guidance',
        detail:
          'Acted as a key tester and guiding voice behind Chithrika, catching friction early and sharpening usability.',
      },
      {
        title: 'Audience-First Growth',
        detail:
          'Blends hands-on social media management with a sharp instinct for what makes viewers follow, share, and stay.',
      },
    ],
    links: [
      {
        label: 'Portfolio',
        href: 'https://snake-0mfth6.my.canva.site/',
        icon: 'portfolio',
      },
      {
        label: '@chalanachitram1.0',
        href: 'https://www.instagram.com/chalanachitram1.0/?hl=en',
        icon: 'instagram',
      },
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/venkatbalguri/',
        icon: 'linkedin',
      },
    ],
    group: 'leadership',
  },
  {
    id: 'nagendra',
    name: 'Nagendra Bonkuri',
    firstName: 'Nagendra',
    kicker: 'Script Writer · Social Media Marketer',
    tagline: 'Turning a filmmaking app into a movement.',
    cardSummary:
      'Script writer, @introvertabbayi creator (1K+ followers), social media marketer, and travels transporter bringing real-world grit.',
    highlights: 'Script Writing · @introvertabbayi (1K+) · Travels Logistics',
    image:
      '/assets/aistudio/WhatsApp_Image_2026-12-24_at_11.34.55_AM_b405497f.jpeg',
    imageAlt:
      'Portrait of Nagendra Bonkuri, Script Writer and Social Media Marketer',
    imageBg: 'bg-[#FFFFFF]',
    imageFit: 'h-full w-full rounded-full object-cover object-top',
    popupPitch:
      'Bring on a creator who writes gripping stories, builds engaging social feeds, and delivers with real-world hustle.',
    benefits: [
      {
        title: 'Script Writing & Hooks',
        detail:
          'Writes crisp, engaging scripts and narrative beats built to capture attention fast and hold emotion.',
      },
      {
        title: '@introvertabbayi · 1K+ Followers',
        detail:
          'Runs his own engaging Instagram page, crafting relatable content that builds real audience connection.',
      },
      {
        title: 'Social Media Marketing',
        detail:
          'Turns product updates and film stories into energetic campaigns designed to spread naturally across feeds.',
      },
      {
        title: 'Real-World Discipline',
        detail:
          'Experience as a transporter in travels adds grounded reliability, coordination, and follow-through under pressure.',
      },
    ],
    links: [
      {
        label: '@introvertabbayi',
        href: 'https://www.instagram.com/introvertabbayi/?hl=en',
        icon: 'instagram',
      },
    ],
    group: 'growth',
  },
  {
    id: 'chethan',
    name: 'Chethan Neelapu',
    firstName: 'Chethan',
    kicker: 'Social Media Manager · Marketing Strategist',
    tagline: 'The voice that keeps the spotlight burning.',
    cardSummary:
      'Social media manager with deep marketing knowledge—driving sharp campaigns, brand presence, and unstoppable momentum.',
    highlights: 'Social Management · Marketing Depth · Campaign Strategy',
    image:
      '/assets/aistudio/WhatsApp_Image_2026-12-24_at_11.21.19_AM_f0146ee1.jpeg',
    imageAlt:
      'Portrait of Chethan Neelapu, Social Media Manager and Marketing Strategist',
    imageBg: 'bg-[#FFFFFF]',
    imageFit: 'h-full w-full rounded-full object-cover object-top',
    popupPitch:
      'Partner with a sharp marketing mind focused on turning great work into unmistakable brand presence.',
    benefits: [
      {
        title: 'Strong Marketing Knowledge',
        detail:
          'Brings strategic command of modern marketing principles, positioning, and audience psychology.',
      },
      {
        title: 'Social Media Management',
        detail:
          'Runs consistent, structured brand channels that build credibility, trust, and long-term visibility.',
      },
      {
        title: 'High-Impact Campaigns',
        detail:
          'Transforms launches, stories, and announcements into memorable moments that cut through crowded feeds.',
      },
      {
        title: 'Growth-Focused Execution',
        detail:
          'Dedicated to aligning creative energy with clear marketing outcomes for brands and creators.',
      },
    ],
    links: [],
    group: 'growth',
  },
];

function LinkIcon({ type }: { type: MemberLink['icon'] }) {
  if (type === 'linkedin') {
    return <Linkedin className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />;
  }
  if (type === 'instagram') {
    return <Instagram className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />;
  }
  return <ExternalLink className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />;
}

function MemberSpotlightCard({
  member,
  delay,
  onOpenModal,
}: {
  member: TeamMemberProfile;
  delay: number;
  onOpenModal: (m: TeamMemberProfile) => void;
}) {
  return (
    <FilmReveal delay={delay}>
      <article className="group relative flex h-full flex-col items-center overflow-hidden border border-[#C9AC77]/30 bg-gradient-to-b from-[#15120D] via-[#0D0B09] to-[#0A0907] px-5 py-9 text-center shadow-[0_30px_80px_-28px_rgba(0,0,0,0.9)] transition-colors duration-300 hover:border-[#E5CFA0]/75 sm:px-10 sm:py-12">
        {/* Warm spotlight halo behind portrait */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-7 h-48 w-48 -translate-x-1/2 rounded-full bg-[#C9AC77]/16 blur-3xl transition-opacity duration-500 group-hover:opacity-100 sm:h-56 sm:w-56"
        />

        <div className="relative h-40 w-40 shrink-0 rounded-full border-2 border-[#C9AC77]/70 bg-[#14120F] p-1.5 shadow-[0_24px_65px_-16px_rgba(201,172,119,0.28)] transition-transform duration-500 ease-out group-hover:scale-[1.03] sm:h-52 sm:w-52 sm:p-2">
          <div className={`h-full w-full overflow-hidden rounded-full ${member.imageBg}`}>
            <SafeImage
              src={member.image}
              alt={member.imageAlt}
              dark
              className={member.imageFit}
            />
          </div>
        </div>

        <p className="relative mt-7 text-[11.5px] font-medium tracking-[0.15em] text-[#E5CFA0] uppercase">
          {member.kicker}
        </p>

        <h3 className="relative mt-2.5 font-serif text-[clamp(2rem,3vw,2.65rem)] font-medium leading-[1.08] text-[#FAF8F4]">
          {member.name}
        </h3>

        <p className="relative mt-3 font-serif text-xl italic text-[#C9AC77]">
          “{member.tagline}”
        </p>

        <p className="relative mt-4 max-w-md text-[14.5px] leading-[1.72] text-[#CFC9BE]">
          {member.cardSummary}
        </p>

        <p className="relative mt-5 text-[12px] font-medium tracking-[0.07em] text-[#9E978B]">
          {member.highlights}
        </p>

        {/* Actions */}
        <div className="relative mt-auto flex w-full flex-col items-center gap-4 pt-8">
          <div className="h-px w-full bg-[#2C261F]" />
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenModal(member)}
              className="cta-sheen relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-6 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
            >
              Work with {member.firstName}
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.9]" aria-hidden="true" />
            </button>

            {member.links[0] && (
              <a
                href={member.links[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap border border-[#322C24] px-5 text-[12.5px] font-medium tracking-wide text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
              >
                <LinkIcon type={member.links[0].icon} />
                {member.links[0].label}
              </a>
            )}
          </div>
        </div>
      </article>
    </FilmReveal>
  );
}

export function TeamSection() {
  const [selected, setSelected] = useState<TeamMemberProfile | null>(null);

  useEffect(() => {
    if (!selected) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selected]);

  const leaders = TEAM_MEMBERS.filter((m) => m.group === 'leadership');
  const growth = TEAM_MEMBERS.filter((m) => m.group === 'growth');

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

        {/* Elevated Leadership Spotlight */}
        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.18em] text-[#C9AC77] uppercase">
                Founder &amp; Guidance
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h3 className="mt-4 font-serif text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.06] text-[#FAF8F4]">
                The builders behind Chithrika’s vision.
              </h3>
            </FilmReveal>
          </div>
          <FilmReveal delay={0.14} className="lg:col-span-5">
            <p className="text-[15px] leading-[1.7] text-[#B8B1A5]">
              Engineering depth paired with real-world testing and audience
              growth. Select <strong className="font-medium text-[#E5CFA0]">Work with</strong> on any profile to see what they bring to your next project.
            </p>
          </FilmReveal>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-10">
          {leaders.map((person, idx) => (
            <MemberSpotlightCard
              key={person.id}
              member={person}
              delay={idx * 0.08}
              onOpenModal={setSelected}
            />
          ))}
        </div>

        {/* Elevated Marketing & Growth Force */}
        <RuleDraw className="mt-20" />

        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.18em] text-[#C9AC77] uppercase">
                The Growth &amp; Spotlight Duo
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h3 className="mt-4 font-serif text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.06] text-[#FAF8F4]">
                The force carrying Chithrika to every screen.
              </h3>
            </FilmReveal>
          </div>
          <FilmReveal delay={0.14} className="lg:col-span-5">
            <p className="text-[15px] leading-[1.7] text-[#B8B1A5]">
              Nagendra Bonkuri and Chethan Neelapu power Chithrika’s voice,
              storytelling, and reach—turning launches into cultural momentum.
            </p>
          </FilmReveal>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-10">
          {growth.map((member, idx) => (
            <MemberSpotlightCard
              key={member.id}
              member={member}
              delay={idx * 0.08}
              onOpenModal={setSelected}
            />
          ))}
        </div>
      </div>

      {/* Cinematic Glassmorphic Hiring / Collaboration Modal */}
      <AnimatePresence>
        {selected && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hire-modal-title"
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
          >
            {/* Dark atmospheric blurred backdrop */}
            <motion.button
              type="button"
              aria-label="Close collaboration profile"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setSelected(null)}
              className="absolute inset-0 bg-[#050403]/75 backdrop-blur-md"
            />

            {/* Glassmorphic cinema card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.34, ease: CINEMA_EASE }}
              className="relative z-10 max-h-[90vh] w-full max-w-[680px] overflow-y-auto border border-[#C9AC77]/45 bg-[#12100D]/80 text-[#F5F2EC] shadow-[0_40px_110px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(229,207,160,0.28)] backdrop-blur-2xl"
            >
              {/* Soft internal glass light refraction orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#C9AC77]/18 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#DCEEFF]/[0.07] blur-3xl"
              />

              <div className="relative p-7 sm:p-10">
                {/* Close button */}
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setSelected(null)}
                  className="absolute right-6 top-6 inline-flex h-10 w-10 items-center justify-center border border-white/15 bg-white/[0.04] text-[#F5F2EC] backdrop-blur-md transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
                >
                  <X className="h-4 w-4 stroke-[1.6]" />
                </button>

                {/* Header with portrait + editorial name */}
                <div className="flex flex-col items-center gap-5 pt-2 text-center sm:flex-row sm:items-center sm:gap-6 sm:pr-8 sm:pt-0 sm:text-left">
                  <div className="h-24 w-24 shrink-0 rounded-full border-2 border-[#C9AC77]/75 bg-[#14120F] p-1 shadow-[0_14px_40px_-10px_rgba(201,172,119,0.35)] sm:h-28 sm:w-28">
                    <div className={`h-full w-full overflow-hidden rounded-full ${selected.imageBg}`}>
                      <SafeImage
                        src={selected.image}
                        alt={selected.imageAlt}
                        dark
                        className={selected.imageFit}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium tracking-[0.16em] text-[#E5CFA0] uppercase">
                      {selected.kicker}
                    </p>
                    <h3
                      id="hire-modal-title"
                      className="mt-1.5 font-serif text-[clamp(2rem,4vw,2.85rem)] font-medium leading-[1.04] text-[#FAF8F4]"
                    >
                      {selected.name}
                    </h3>
                    <p className="mt-1.5 font-serif text-lg italic text-[#C9AC77]">
                      “{selected.tagline}”
                    </p>
                  </div>
                </div>

                {/* Pitch statement */}
                <p className="mt-7 border-y border-white/10 py-5 text-[15.5px] leading-[1.68] text-[#EFEAE1]">
                  {selected.popupPitch}
                </p>

                {/* Benefits of Hiring grid */}
                <div className="mt-7">
                  <p className="text-[11.5px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
                    Why Hire {selected.firstName}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {selected.benefits.map((b) => (
                      <div
                        key={b.title}
                        className="border border-white/10 bg-white/[0.035] p-4 backdrop-blur-md transition-colors hover:border-[#C9AC77]/45"
                      >
                        <div className="flex items-start gap-2.5">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 stroke-[2] text-[#C9AC77]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-serif text-[19px] font-medium leading-snug text-[#FAF8F4]">
                              {b.title}
                            </p>
                            <p className="mt-1 text-[13px] leading-[1.6] text-[#C8C1B4]">
                              {b.detail}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action links row */}
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                  <div className="flex flex-wrap items-center gap-3">
                    {selected.links.map((link, idx) => (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex h-11 items-center gap-2 whitespace-nowrap px-5 text-[12.5px] font-semibold tracking-[0.04em] transition-colors ${
                          idx === 0
                            ? 'bg-[#C9AC77] text-[#070605] hover:bg-[#E5CFA0]'
                            : 'border border-white/20 bg-white/[0.05] text-[#FAF8F4] hover:border-[#C9AC77] hover:text-[#E5CFA0]'
                        }`}
                      >
                        <LinkIcon type={link.icon} />
                        {link.label}
                        <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />
                      </a>
                    ))}
                    {selected.links.length === 0 && (
                      <a
                        href="#team"
                        onClick={() => setSelected(null)}
                        className="inline-flex h-11 items-center gap-2 border border-[#C9AC77]/50 bg-[#C9AC77]/10 px-5 text-[12.5px] font-medium text-[#E5CFA0]"
                      >
                        Available for collaborations via Chithrika
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="text-[12.5px] font-medium tracking-wide text-[#9E978B] transition-colors hover:text-[#FAF8F4]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
