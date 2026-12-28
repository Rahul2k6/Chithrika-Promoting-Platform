import type { MouseEvent } from 'react';
import { navigate } from '../lib/router';

interface FooterProps {
  onOpenContact: () => void;
}

export function Footer({ onOpenContact }: FooterProps) {
  const year = new Date().getFullYear();

  const handleLink = (to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigate(to);
  };

  return (
    <footer className="border-t border-[#201C17] bg-[#070605] text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-6 py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col justify-between gap-12 md:flex-row md:items-end">
          <div>
            <a
              href="/"
              onClick={handleLink('/')}
              className="font-serif text-3xl font-medium tracking-[0.22em] text-[#FAF8F4] uppercase transition-colors hover:text-[#C9AC77]"
            >
              Chithrika
            </a>
            <p className="mt-3 font-serif text-xl italic text-[#C9AC77]">
              Create. Publish. Read. Discover.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-7 gap-y-4 text-[13px] font-medium text-[#C8C1B4]"
          >
            <a href="/" onClick={handleLink('/')} className="transition-colors hover:text-[#FAF8F4]">
              Home
            </a>
            <a
              href="/explore"
              onClick={handleLink('/explore')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Explore Books
            </a>
            <a
              href="/publish"
              onClick={handleLink('/publish')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Publish
            </a>
            <a
              href="/authors"
              onClick={handleLink('/authors')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Authors
            </a>
            <a
              href="/manage"
              onClick={handleLink('/manage')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Manage Book
            </a>
            <a
              href="/about"
              onClick={handleLink('/about')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              About
            </a>
            <a href="#team" onClick={handleLink('#team')} className="transition-colors hover:text-[#FAF8F4]">
              Team
            </a>
            <a
              href="#download"
              onClick={handleLink('#download')}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Download
            </a>
            <button
              type="button"
              onClick={onOpenContact}
              className="transition-colors hover:text-[#FAF8F4]"
            >
              Contact
            </button>
          </nav>
        </div>

        <div className="mt-14 flex flex-col justify-between gap-4 border-t border-[#201C17] pt-8 text-[12px] text-[#938C80] sm:flex-row sm:items-center">
          <p>© {year} Chithrika. Digital flipbook publishing & filmmaking studio.</p>
          <span>End-to-end encrypted publishing · Offline-first Android studio</span>
        </div>
      </div>
    </footer>
  );
}
