import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CINEMA_EASE } from './MotionPrimitives';
import { useCinemaFX } from './ThunderGlitchFX';

const NAV_LINKS = [
  { label: 'Journey', href: '#journey' },
  { label: 'Workspace', href: '#workspace' },
  { label: 'CineLink', href: '#cinelink' },
  { label: 'Philosophy', href: '#philosophy' },
] as const;

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { triggerGlitch, triggerStrike } = useCinemaFX();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (href: string) => {
    setMobileOpen(false);
    if (href === '#cinelink') {
      triggerStrike();
    } else {
      triggerGlitch();
    }
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 h-16 transition-colors duration-300 ${
          scrolled
            ? 'border-b border-[#25211C] bg-[#070605]/92 text-[#F5F2EC] backdrop-blur-md'
            : 'border-b border-white/10 bg-[#070605]/42 text-[#F5F2EC] backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-8 px-6 lg:px-12">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#intro"
            onClick={() => triggerGlitch()}
            className="shrink-0 whitespace-nowrap font-serif text-xl font-medium tracking-[0.2em] text-[#FAF8F4] uppercase transition-colors duration-200 hover:text-[#C9AC77]"
          >
            Chithrika
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => handleNavClick(link.href)}
                className="group relative shrink-0 whitespace-nowrap text-[13px] font-medium tracking-wide text-[#C8C1B4] transition-colors duration-200 hover:text-[#FAF8F4]"
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-1 h-px origin-left scale-x-0 bg-[#C9AC77] transition-transform duration-300 group-hover:scale-x-100"
                />
              </a>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex shrink-0 items-center gap-3">
            <a
              href="#download"
              onClick={() => triggerGlitch()}
              className="cta-sheen relative hidden shrink-0 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-5 py-2 text-[12px] font-semibold tracking-[0.06em] text-[#070605] transition-colors duration-200 hover:bg-[#E5CFA0] md:inline-flex"
            >
              Download
            </a>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center text-[#F5F2EC] md:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5 stroke-[1.5]" />
              ) : (
                <Menu className="h-5 w-5 stroke-[1.5]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28, ease: CINEMA_EASE }}
            className="fixed inset-x-0 top-16 z-40 border-b border-[#25211C] bg-[#070605]/98 px-6 pb-8 pt-6 text-[#F5F2EC] backdrop-blur-lg md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => handleNavClick(link.href)}
                  className="border-b border-[#25211C] py-4 font-serif text-2xl font-normal tracking-wide text-[#F5F2EC] transition-colors hover:text-[#C9AC77]"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#download"
                onClick={() => handleNavClick('#download')}
                className="mt-6 inline-flex h-12 w-full items-center justify-center bg-[#C9AC77] px-6 text-sm font-semibold tracking-[0.06em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
              >
                Download for Android
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
