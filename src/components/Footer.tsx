import { useCinemaFX } from './ThunderGlitchFX';

interface FooterProps {
  onOpenContact: () => void;
}

export function Footer({ onOpenContact }: FooterProps) {
  const year = new Date().getFullYear();
  const { triggerGlitch, triggerStrike } = useCinemaFX();

  return (
    <footer className="border-t border-[#201C17] bg-[#070605] text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-6 py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col justify-between gap-12 md:flex-row md:items-end">
          <div>
            <a
              href="#intro"
              onClick={() => triggerStrike()}
              className="font-serif text-3xl font-medium tracking-[0.22em] text-[#FAF8F4] uppercase transition-colors hover:text-[#C9AC77]"
            >
              Chithrika
            </a>
            <p className="mt-3 font-serif text-xl italic text-[#C9AC77]">
              Every frame has a story.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-8 gap-y-4 text-[13px] font-medium text-[#C8C1B4]"
          >
            <a
              href="#hero"
              onClick={() => triggerGlitch()}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              About Chithrika
            </a>
            <a
              href="#workspace"
              onClick={() => triggerGlitch()}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Product
            </a>
            <a
              href="#cinelink"
              onClick={() => triggerStrike()}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              CineLink
            </a>
            <a
              href="#download"
              onClick={() => triggerGlitch()}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Download
            </a>
            <a
              href="#team"
              onClick={() => triggerGlitch()}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Team
            </a>
            <button
              type="button"
              onClick={() => {
                triggerGlitch();
                onOpenContact();
              }}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Contact
            </button>
          </nav>
        </div>

        <div className="mt-14 flex flex-col justify-between gap-4 border-t border-[#201C17] pt-8 text-[12px] text-[#938C80] sm:flex-row sm:items-center">
          <p>© {year} Chithrika. The art of making cinema.</p>
          <p>Android-first filmmaking workspace · Offline-first architecture</p>
        </div>
      </div>
    </footer>
  );
}
