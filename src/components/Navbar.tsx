import { AnimatePresence, motion } from 'framer-motion';
import { Download, Menu, X } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import { RELEASE_CONFIG } from '../config/release';
import { navigate, type AppRoute } from '../lib/router';
import { CINEMA_EASE } from './MotionPrimitives';

const NAV_LINKS = [
  { label: 'Home', href: '/', routes: ['home'] },
  { label: 'Explore', href: '/explore', routes: ['explore'] },
  { label: 'Publish', href: '/publish', routes: ['publish'] },
  { label: 'Authors', href: '/authors', routes: ['authors', 'author-detail'] },
  { label: 'About', href: '/about', routes: ['about'] },
] as const;

interface NavbarProps {
  currentRoute: AppRoute;
}

export function Navbar({ currentRoute }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const handleRouteClick = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setMobileOpen(false);
    navigate(href);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 h-16 transition-colors duration-300 ${
          scrolled || currentRoute.name !== 'home'
            ? 'border-b border-[#25211C] bg-[#070605]/94 text-[#F5F2EC] backdrop-blur-md'
            : 'border-b border-white/10 bg-[#070605]/42 text-[#F5F2EC] backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-8 px-6 lg:px-12">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="/"
            onClick={handleRouteClick('/')}
            className="shrink-0 whitespace-nowrap font-serif text-xl font-medium tracking-[0.2em] text-[#FAF8F4] uppercase transition-colors duration-200 hover:text-[#C9AC77]"
          >
            Chithrika
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex lg:gap-8"
          >
            {NAV_LINKS.map((link) => {
              const isActive = (link.routes as readonly string[]).includes(
                currentRoute.name
              );
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={handleRouteClick(link.href)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative shrink-0 whitespace-nowrap text-[13px] font-medium tracking-wide transition-colors duration-200 ${
                    isActive
                      ? 'text-[#E5CFA0]'
                      : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-1 h-px origin-left bg-[#C9AC77] transition-transform duration-300 ${
                      isActive
                        ? 'scale-x-100'
                        : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 highlighted primary download action */}
          <div className="flex shrink-0 items-center gap-3">
            <a
              href={RELEASE_CONFIG.apkUrl}
              download={RELEASE_CONFIG.apkFilename}
              rel="noopener noreferrer"
              className="cta-sheen-auto relative hidden shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap bg-[#C9AC77] px-5 py-2 text-[12px] font-semibold tracking-[0.06em] text-[#070605] shadow-[0_0_24px_rgba(201,172,119,0.32)] transition-colors duration-200 hover:bg-[#E5CFA0] md:inline-flex"
            >
              <Download className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              Download APK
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
              {NAV_LINKS.map((link) => {
                const isActive = (link.routes as readonly string[]).includes(
                  currentRoute.name
                );
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={handleRouteClick(link.href)}
                    className={`border-b border-[#25211C] py-4 font-serif text-2xl font-normal tracking-wide transition-colors ${
                      isActive
                        ? 'text-[#E5CFA0]'
                        : 'text-[#F5F2EC] hover:text-[#C9AC77]'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
              <a
                href={RELEASE_CONFIG.apkUrl}
                download={RELEASE_CONFIG.apkFilename}
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 bg-[#C9AC77] px-6 text-sm font-semibold tracking-[0.06em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
              >
                <Download className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                Download APK ({RELEASE_CONFIG.version})
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
