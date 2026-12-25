import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { WORKSPACE_MODULES, type WorkspaceModule } from '../data/studioData';
import { CINEMA_EASE, FilmReveal } from './MotionPrimitives';
import { SafeImage } from './SafeImage';

export function WorkspaceSection() {
  const [selected, setSelected] = useState<WorkspaceModule | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  return (
    <section
      id="workspace"
      className="border-t border-[#201C17] bg-[#0B0A08] py-24 text-[#F5F2EC] sm:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="flex flex-col justify-between gap-4 border-b border-[#25211C] pb-10 sm:flex-row sm:items-end">
          <div>
            <FilmReveal>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                Six Modules
              </p>
            </FilmReveal>
            <FilmReveal delay={0.08}>
              <h2 className="mt-4 font-serif text-[clamp(2.35rem,4.8vw,4rem)] font-medium leading-[1.02] text-[#FAF8F4]">
                The complete studio.
              </h2>
            </FilmReveal>
          </div>
          <FilmReveal delay={0.14}>
            <p className="font-mono text-[11.5px] tracking-[0.08em] text-[#938C80]">
              Tap any frame to inspect
            </p>
          </FilmReveal>
        </div>

        {/* Full-bleed asymmetric visual cinema gallery */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {WORKSPACE_MODULES.map((mod, idx) => {
            const spanClass =
              idx === 0 || idx === 5
                ? 'lg:col-span-7'
                : idx === 2 || idx === 3
                ? 'lg:col-span-6'
                : 'lg:col-span-5';

            return (
              <FilmReveal key={mod.id} delay={(idx % 2) * 0.08} className={spanClass}>
                <button
                  type="button"
                  onClick={() => setSelected(mod)}
                  className="group relative flex aspect-[16/10] w-full flex-col justify-end overflow-hidden border border-[#25211C] bg-[#12100D] text-left transition-colors duration-300 hover:border-[#C9AC77]/75"
                >
                  <div className="absolute inset-0">
                    <SafeImage
                      src={mod.image ?? ''}
                      alt={mod.imageAlt ?? mod.title}
                      dark
                      className="h-full w-full object-cover opacity-82 transition-transform duration-700 ease-out group-hover:scale-[1.06] group-hover:opacity-100"
                    />
                  </div>
                  <div className="scanlines pointer-events-none absolute inset-0 opacity-20 transition-opacity group-hover:opacity-35" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/92 via-[#070605]/30 to-transparent" />

                  <div className="relative z-10 flex items-end justify-between gap-4 p-6 sm:p-7">
                    <div>
                      <span className="font-mono text-[11px] tabular text-[#C9AC77]">
                        {mod.index}
                      </span>
                      <h3 className="mt-1.5 font-serif text-[clamp(1.65rem,2.5vw,2.2rem)] font-medium leading-[1.1] text-[#FAF8F4] transition-colors group-hover:text-[#E5CFA0]">
                        {mod.title}
                      </h3>
                    </div>
                    <span
                      aria-hidden="true"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-white/25 bg-[#070605]/55 text-[#FAF8F4] backdrop-blur-sm transition-colors duration-200 group-hover:border-[#C9AC77] group-hover:bg-[#C9AC77] group-hover:text-[#070605]"
                    >
                      <ArrowUpRight className="h-4 w-4 stroke-[1.6]" />
                    </span>
                  </div>
                </button>
              </FilmReveal>
            );
          })}
        </div>
      </div>

      {/* Studio detail inspection drawer */}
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
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.36, ease: CINEMA_EASE }}
              className="relative z-10 flex h-full w-full max-w-[500px] flex-col overflow-y-auto border-l border-[#C9AC77]/30 bg-[#0F0E0B]/95 px-7 py-8 text-[#F5F2EC] shadow-2xl backdrop-blur-xl sm:px-10 sm:py-10"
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

              {selected.image && (
                <div className="mt-6 overflow-hidden border border-[#25211C]">
                  <SafeImage
                    src={selected.image}
                    alt={selected.imageAlt ?? selected.title}
                    dark
                    className="aspect-[16/9] w-full object-cover"
                  />
                </div>
              )}

              <h3
                id="workspace-drawer-title"
                className="mt-6 font-serif text-4xl font-medium leading-[1.08] text-[#FAF8F4]"
              >
                {selected.title}
              </h3>

              <p className="mt-4 text-[15px] leading-[1.68] text-[#C8C1B4]">
                {selected.summary}
              </p>

              <ul className="mt-7 divide-y divide-[#25211C] border-t border-[#25211C]">
                {selected.capabilities.map((cap) => (
                  <li
                    key={cap}
                    className="py-3.5 text-[14px] leading-relaxed text-[#E8E2D7]"
                  >
                    {cap}
                  </li>
                ))}
              </ul>

              <div className="mt-auto space-y-3 border-t border-[#25211C] pt-6 text-[13px]">
                <div className="flex justify-between gap-4">
                  <span className="text-[#938C80]">Outputs</span>
                  <span className="text-right font-medium text-[#FAF8F4]">
                    {selected.outputs}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#938C80]">Mode</span>
                  <span className="text-right font-medium text-[#C9AC77]">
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
