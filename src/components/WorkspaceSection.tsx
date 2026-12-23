import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { WORKSPACE_MODULES, type WorkspaceModule } from '../data/studioData';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';
import { useCinemaFX } from './ThunderGlitchFX';

function EditorialModuleVisual({ module }: { module: WorkspaceModule }) {
  if (module.visualKind === 'photo' && module.image) {
    return (
      <div className="relative aspect-[16/10] w-full overflow-hidden border border-[#25211C] bg-[#14120F] transition-colors duration-300 group-hover:border-[#C9AC77]/55">
        <SafeImage
          src={module.image}
          alt={module.imageAlt ?? module.title}
          dark
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A08]/62 via-transparent to-transparent" />
        <div className="scanlines pointer-events-none absolute inset-0 opacity-15 transition-opacity group-hover:opacity-30" />
      </div>
    );
  }

  if (module.visualKind === 'pitch') {
    return (
      <div className="flex aspect-[16/10] w-full flex-col justify-between border border-[#25211C] bg-[#12100D] p-6 text-[#F5F2EC] transition-colors group-hover:border-[#C9AC77]/50">
        <div className="flex items-center justify-between font-mono text-[10.5px] text-[#938C80]">
          <span className="text-[#C9AC77]">TREATMENT DECK</span>
          <span>16 : 9</span>
        </div>
        <div className="border-t border-[#25211C] pt-4">
          <p className="font-serif text-2xl italic text-[#FAF8F4]">
            Visual Direction &amp; Story World
          </p>
          <p className="mt-2 text-xs text-[#B8B1A5]">
            Structured frames pairing logline, tone, and production scope.
          </p>
        </div>
      </div>
    );
  }

  if (module.visualKind === 'budget') {
    return (
      <div className="flex aspect-[16/10] w-full flex-col justify-between border border-[#25211C] bg-[#12100D] p-6 text-[#F5F2EC] transition-colors group-hover:border-[#C9AC77]/50">
        <div className="flex items-center justify-between font-mono text-[10.5px] text-[#938C80]">
          <span className="text-[#C9AC77]">PRODUCTION SHEET</span>
          <span>BUDGET</span>
        </div>
        <div className="space-y-2 border-t border-[#25211C] pt-4 text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#B8B1A5]">Camera &amp; Lenses</span>
            <span className="font-mono tabular text-[#E5CFA0]">Dept 01</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#B8B1A5]">Art &amp; Location</span>
            <span className="font-mono tabular text-[#E5CFA0]">Dept 02</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#B8B1A5]">Sound &amp; Post</span>
            <span className="font-mono tabular text-[#E5CFA0]">Dept 03</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex aspect-[16/10] w-full flex-col justify-between border border-[#25211C] bg-[#12100D] p-6 text-[#F5F2EC] transition-colors group-hover:border-[#C9AC77]/50">
      <div className="flex items-center justify-between font-mono text-[10.5px] text-[#938C80]">
        <span className="text-[#C9AC77]">DOCUMENT EXPORT</span>
        <span>PDF</span>
      </div>
      <div className="border-t border-[#25211C] pt-4">
        <p className="font-serif text-2xl text-[#FAF8F4]">
          Clean, printable packets.
        </p>
        <p className="mt-2 text-xs text-[#B8B1A5]">
          Screenplays · Shot sheets · Pitch decks · Budgets
        </p>
      </div>
    </div>
  );
}

export function WorkspaceSection() {
  const [selected, setSelected] = useState<WorkspaceModule | null>(null);
  const { triggerGlitch } = useCinemaFX();

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const handleOpenModule = (mod: WorkspaceModule) => {
    triggerGlitch();
    setSelected(mod);
  };

  return (
    <section
      id="workspace"
      className="border-t border-[#201C17] bg-[#0B0A08] py-24 text-[#F5F2EC] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-8 border-b border-[#25211C] pb-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <FilmReveal>
              <p className="text-[12px] font-medium tracking-[0.16em] text-[#C9AC77] uppercase">
                The Creative Workspace
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-5 font-serif text-[clamp(2.25rem,4.6vw,3.9rem)] font-medium leading-[1.04] text-[#FAF8F4]">
                Your entire film. One workspace.
              </h2>
            </FilmReveal>
          </div>
          <FilmReveal delay={0.14} className="lg:col-span-5">
            <p className="text-[15.5px] leading-[1.7] text-[#C8C1B4]">
              Instead of scattering drafts across note apps, spreadsheets, slide
              tools, and camera utilities, Chithrika brings every discipline of
              production into a single dark-mode cinema architecture.
            </p>
          </FilmReveal>
        </div>

        {/* Asymmetric editorial grid */}
        <div className="mt-14 grid grid-cols-1 gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-12">
          {WORKSPACE_MODULES.map((mod, idx) => {
            const spanClass = mod.featured ? 'lg:col-span-7' : 'lg:col-span-5';
            const orderClass =
              idx === 2 || idx === 3 ? 'lg:col-span-6' : spanClass;

            return (
              <FilmReveal key={mod.id} delay={(idx % 2) * 0.08} className={orderClass}>
                <button
                  type="button"
                  onClick={() => handleOpenModule(mod)}
                  className="group flex h-full w-full flex-col text-left focus-visible:outline-offset-4"
                >
                  <EditorialModuleVisual module={mod} />

                  <div className="mt-6 flex items-start justify-between gap-4 border-b border-[#25211C] pb-5">
                    <div>
                      <div className="flex items-center gap-2.5 text-[12px] text-[#938C80]">
                        <span className="font-mono tabular text-[#C9AC77]">
                          {mod.index}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{mod.outputs}</span>
                      </div>
                      <h3 className="mt-2 font-serif text-[28px] font-medium leading-[1.15] text-[#FAF8F4] transition-colors group-hover:text-[#E5CFA0]">
                        {mod.title}
                      </h3>
                      <p className="mt-2 max-w-lg text-[15px] leading-[1.65] text-[#B8B1A5]">
                        {mod.shortDesc}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#2F2A23] text-[#F5F2EC] transition-colors duration-200 group-hover:border-[#C9AC77] group-hover:bg-[#C9AC77] group-hover:text-[#070605]"
                    >
                      <ArrowUpRight className="h-4 w-4 stroke-[1.5]" />
                    </span>
                  </div>
                </button>
              </FilmReveal>
            );
          })}
        </div>

        <p className="mt-12 text-[12.5px] text-[#938C80]">
          Visual plates are illustrative editorial representations of Chithrika&apos;s
          capabilities. Select any studio module above to inspect workflow details.
        </p>
      </div>

      {/* Studio detail inspection drawer (obsidian cinema) */}
      <AnimatePresence>
        {selected && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-drawer-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.button
              type="button"
              aria-label="Close studio details"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setSelected(null)}
              className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.36, ease: CINEMA_EASE }}
              className="relative z-10 flex h-full w-full max-w-[520px] flex-col overflow-y-auto border-l border-[#25211C] bg-[#0F0E0B] px-7 py-8 text-[#F5F2EC] shadow-2xl sm:px-10 sm:py-10"
            >
              <div className="flex items-center justify-between border-b border-[#25211C] pb-5">
                <span className="font-mono text-[12px] tabular text-[#C9AC77]">
                  Module {selected.index}
                </span>
                <button
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => setSelected(null)}
                  className="inline-flex h-10 w-10 items-center justify-center border border-[#2F2A23] text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>

              <h3
                id="workspace-drawer-title"
                className="mt-8 font-serif text-4xl font-medium leading-[1.1] text-[#FAF8F4]"
              >
                {selected.title}
              </h3>

              <p className="mt-5 text-[15.5px] leading-[1.7] text-[#C8C1B4]">
                {selected.summary}
              </p>

              <div className="mt-8 border-t border-[#25211C] pt-6">
                <p className="text-[11.5px] font-medium tracking-[0.12em] text-[#938C80] uppercase">
                  Workflow Highlights
                </p>
                <ul className="mt-4 divide-y divide-[#25211C]">
                  {selected.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="py-3.5 text-[14.5px] leading-relaxed text-[#E8E2D7]"
                    >
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-auto space-y-4 border-t border-[#25211C] pt-6">
                <div className="flex flex-col gap-1">
                  <span className="text-[11.5px] tracking-[0.1em] text-[#938C80] uppercase">
                    Deliverables
                  </span>
                  <span className="text-[14px] font-medium text-[#FAF8F4]">
                    {selected.outputs}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11.5px] tracking-[0.1em] text-[#938C80] uppercase">
                    Connectivity
                  </span>
                  <span className="text-[14px] font-medium text-[#C9AC77]">
                    {selected.offlineMode}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
