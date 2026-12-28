import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  List,
  Lock,
  Mail,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ContactAuthorModal } from '../components/publish/ContactAuthorModal';
import {
  decryptFlipbookEnvelope,
  extractFragmentKey,
} from '../lib/chithrikaPackage';
import {
  fetchEncryptedPackage,
  fetchPublicBook,
} from '../lib/publishApi';
import { navigate } from '../lib/router';
import type {
  ChithrikaBookPayloadV1,
  ChithrikaPackageEnvelopeV1,
  FlipbookPage,
  PaperTone,
  PublicBookRecord,
} from '../types/publish';

function getPaperClasses(tone: PaperTone): string {
  if (tone === 'parchment') {
    return 'bg-[#F3ECE0] text-[#1D1A15] border-[#D8CCB8]';
  }
  if (tone === 'warm-ink') {
    return 'bg-[#17130F] text-[#F2ECE1] border-[#302820]';
  }
  return 'bg-[#0F0E0C] text-[#F5F2EC] border-[#28231D]';
}

function getPaperSubtleText(tone: PaperTone): string {
  return tone === 'parchment' ? 'text-[#63594A]' : 'text-[#9E978B]';
}

function ReaderPageSheet({
  page,
  pageNumber,
  tone,
  showPageNumbers,
  zoom,
}: {
  page: FlipbookPage;
  pageNumber: number;
  tone: PaperTone;
  showPageNumbers: boolean;
  zoom: number;
}) {
  const toneClasses = getPaperClasses(tone);
  const subtle = getPaperSubtleText(tone);

  return (
    <div
      className={`flex h-full min-h-[460px] flex-col justify-between border p-6 shadow-[0_24px_65px_-20px_rgba(0,0,0,0.65)] sm:min-h-[540px] sm:p-9 ${toneClasses}`}
    >
      <div>
        {page.chapterTitle && (
          <p
            className={`font-mono text-[10.5px] tracking-[0.18em] uppercase ${
              tone === 'parchment' ? 'text-[#8C6A32]' : 'text-[#C9AC77]'
            }`}
          >
            {page.chapterTitle}
          </p>
        )}
        {page.heading && (
          <h2 className="mt-2 font-serif text-[clamp(1.6rem,2.4vw,2.2rem)] font-medium leading-[1.15]">
            {page.heading}
          </h2>
        )}
        {page.imageDataUrl && (
          <figure className="mt-5 overflow-hidden border border-current/10">
            <img
              src={page.imageDataUrl}
              alt={page.imageCaption || page.heading || `Page ${pageNumber} illustration`}
              loading="lazy"
              className="max-h-[300px] w-full object-contain bg-black/15"
            />
            {page.imageCaption && (
              <figcaption className={`mt-2 px-1 text-[11.5px] italic ${subtle}`}>
                {page.imageCaption}
              </figcaption>
            )}
          </figure>
        )}
        {page.body && (
          <div
            style={{ fontSize: `${Math.round(17 * zoom)}px` }}
            className="mt-5 whitespace-pre-wrap font-serif leading-[1.78]"
          >
            {page.body}
          </div>
        )}
      </div>

      {showPageNumbers && (
        <div
          className={`mt-8 flex items-center justify-between border-t border-current/10 pt-3 font-mono text-[10.5px] tabular ${subtle}`}
        >
          <span>Chithrika Edition</span>
          <span>{pageNumber}</span>
        </div>
      )}
    </div>
  );
}

export function FlipbookReaderPage({ bookId, hash }: { bookId: string; hash: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [bookMeta, setBookMeta] = useState<PublicBookRecord | null>(null);
  const [envelope, setEnvelope] = useState<ChithrikaPackageEnvelopeV1 | null>(null);
  const [integrityHeader, setIntegrityHeader] = useState<string | null>(null);
  const [payload, setPayload] = useState<ChithrikaBookPayloadV1 | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsKey, setNeedsKey] = useState(false);
  const [manualKey, setManualKey] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Reading controls
  const [pageIndex, setPageIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<1 | -1>(1);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [isWideDesktop, setIsWideDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const onResize = () => setIsWideDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Load metadata + encrypted package (never sends URL fragment #k=... to server)
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      setNeedsKey(false);
      setPayload(null);

      try {
        const meta = await fetchPublicBook(bookId);
        if (!active) return;
        setBookMeta(meta);

        const pkg = await fetchEncryptedPackage(bookId);
        if (!active) return;
        setEnvelope(pkg.envelope);
        setIntegrityHeader(pkg.integrityHeader);

        const keyFromHash = extractFragmentKey(hash);
        if (!keyFromHash) {
          setNeedsKey(true);
          return;
        }

        const decrypted = await decryptFlipbookEnvelope(
          pkg.envelope,
          keyFromHash,
          pkg.integrityHeader
        );
        if (!active) return;
        setPayload(decrypted);
        setPageIndex(0);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to open this flipbook.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [bookId, hash]);

  const handleManualUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!envelope || !manualKey.trim()) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      const decrypted = await decryptFlipbookEnvelope(
        envelope,
        manualKey.trim(),
        integrityHeader
      );
      setPayload(decrypted);
      setNeedsKey(false);
      setPageIndex(0);
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : 'Decryption failed.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const settings = payload?.settings || bookMeta?.settings;
  const useSpread =
    isWideDesktop && settings?.layout !== 'single' && (payload?.pages.length || 0) > 1;
  const step = useSpread ? 2 : 1;
  const totalPages = payload?.pages.length || 0;

  const goNext = () => {
    if (pageIndex + step >= totalPages) return;
    setTurnDirection(1);
    setPageIndex((i) => Math.min(totalPages - 1, i + step));
  };

  const goPrev = () => {
    if (pageIndex <= 0) return;
    setTurnDirection(-1);
    setPageIndex((i) => Math.max(0, i - step));
  };

  // Keyboard navigation
  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') goNext();
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') goPrev();
      if (e.key === 'Escape' && chaptersOpen) setChaptersOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen unavailable
    }
  };

  const visiblePages = useMemo(() => {
    if (!payload) return [];
    const slice = payload.pages.slice(pageIndex, pageIndex + step);
    return slice.map((p, offset) => ({ page: p, num: pageIndex + offset + 1 }));
  }, [payload, pageIndex, step]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070605] px-6 text-center text-[#F5F2EC]">
        <Lock className="h-8 w-8 stroke-[1.4] text-[#C9AC77]" aria-hidden="true" />
        <p className="mt-5 font-serif text-2xl text-[#FAF8F4]">
          Verifying &amp; decrypting flipbook...
        </p>
        <p className="mt-2 font-mono text-[11.5px] text-[#9E978B]">
          AES-256-GCM decryption happens locally in your browser
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070605] px-6 text-center text-[#F5F2EC]">
        <p className="font-mono text-[11.5px] tracking-[0.18em] text-red-400 uppercase">
          Reader Unavailable
        </p>
        <h1 className="mt-3 font-serif text-3xl text-[#FAF8F4] sm:text-4xl">
          Could not open this book.
        </h1>
        <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-[#B8B1A5]">
          {error}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="inline-flex h-11 items-center bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
          >
            Explore Library
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex h-11 items-center border border-[#2F2A23] px-6 text-[12.5px] text-[#FAF8F4] hover:border-[#C9AC77]"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  if (needsKey && bookMeta) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070605] px-5 pt-20 text-[#F5F2EC]">
        <div className="w-full max-w-[520px] border border-[#C9AC77]/40 bg-[#0F0E0B] p-8 sm:p-10">
          <KeyRound className="h-7 w-7 stroke-[1.5] text-[#C9AC77]" aria-hidden="true" />
          <p className="mt-4 font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
            Encrypted Edition
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#FAF8F4]">
            {bookMeta.title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#B8B1A5]">
            This flipbook is encrypted with AES-256-GCM. Open the complete share link including <code className="font-mono text-[#E5CFA0]">#k=...</code> or paste the decryption key below to read locally.
          </p>

          <form onSubmit={handleManualUnlock} className="mt-6 space-y-4">
            <input
              required
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Paste 256-bit reading key (base64url)"
              className="h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[12px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
            />
            {unlockError && (
              <p className="text-[13px] text-red-300">{unlockError}</p>
            )}
            <button
              type="submit"
              disabled={unlocking}
              className="inline-flex h-12 w-full items-center justify-center bg-[#C9AC77] px-6 text-[13px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
            >
              {unlocking ? 'Decrypting...' : 'Unlock & Read'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex min-h-screen flex-col bg-[#070605] text-[#F5F2EC]"
    >
      {/* Minimal focused reader toolbar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-[#25211C] bg-[#090807]/95 px-4 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Back to Explore Books"
            onClick={() => navigate('/explore')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-lg font-medium text-[#FAF8F4] sm:text-xl">
              {payload?.title || bookMeta?.title}
            </h1>
            <p className="truncate text-[11px] text-[#9E978B]">
              {payload?.authorName || bookMeta?.author.displayName}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {payload && payload.chapters.length > 0 && (
            <button
              type="button"
              aria-label="Chapters"
              onClick={() => setChaptersOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-3 text-[12px] text-[#FAF8F4] hover:border-[#C9AC77]"
            >
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">Chapters</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))}
            className="hidden h-10 w-10 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] hover:border-[#C9AC77] sm:inline-flex"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.1).toFixed(2))))}
            className="hidden h-10 w-10 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] hover:border-[#C9AC77] sm:inline-flex"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen reading'}
            onClick={toggleFullscreen}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] hover:border-[#C9AC77]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          {bookMeta && (
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="hidden h-10 items-center gap-1.5 bg-[#C9AC77] px-4 text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0] md:inline-flex"
            >
              <Mail className="h-3.5 w-3.5" />
              Author
            </button>
          )}
        </div>
      </header>

      {/* Flipbook reading stage */}
      <main className="mx-auto flex w-full max-w-[1220px] flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        <div
          style={{ perspective: '1600px' }}
          className="relative w-full"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${pageIndex}-${useSpread}`}
              initial={{
                opacity: 0.25,
                rotateY: turnDirection * 8,
                scale: 0.985,
              }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{
                opacity: 0.2,
                rotateY: turnDirection * -8,
                scale: 0.985,
              }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className={`grid w-full gap-4 ${
                useSpread && visiblePages.length === 2
                  ? 'lg:grid-cols-2 lg:gap-0 lg:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]'
                  : 'mx-auto max-w-[680px]'
              }`}
            >
              {visiblePages.map(({ page, num }) => (
                <ReaderPageSheet
                  key={page.id}
                  page={page}
                  pageNumber={num}
                  tone={settings?.paperTone || 'obsidian'}
                  showPageNumbers={settings?.showPageNumbers !== false}
                  zoom={zoom}
                />
              ))}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation controls */}
        <div className="mt-8 flex w-full max-w-[680px] items-center justify-between gap-4 border-t border-[#25211C] pt-6">
          <button
            type="button"
            disabled={pageIndex <= 0}
            onClick={goPrev}
            className="inline-flex h-12 items-center gap-2 border border-[#2F2A23] px-5 text-[12.5px] font-medium text-[#FAF8F4] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          <p className="font-mono text-[12px] tabular text-[#C9AC77]">
            {useSpread && visiblePages.length === 2
              ? `${pageIndex + 1}–${Math.min(totalPages, pageIndex + 2)} / ${totalPages}`
              : `${pageIndex + 1} / ${totalPages}`}
          </p>

          <button
            type="button"
            disabled={pageIndex + step >= totalPages}
            onClick={goNext}
            className="inline-flex h-12 items-center gap-2 bg-[#C9AC77] px-5 text-[12.5px] font-semibold text-[#070605] transition-colors hover:bg-[#E5CFA0] disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-5 text-center font-mono text-[10.5px] text-[#7D766A]">
          Integrity verified · Decrypted in browser memory · Browser reading cannot prevent screenshots or copying
        </p>
      </main>

      {/* Chapter jump drawer */}
      <AnimatePresence>
        {chaptersOpen && payload && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.button
              type="button"
              aria-label="Close chapters"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setChaptersOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 h-full w-full max-w-[360px] overflow-y-auto border-l border-[#25211C] bg-[#0F0E0B] p-6"
            >
              <div className="flex items-center justify-between border-b border-[#25211C] pb-4">
                <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                  Chapters
                </p>
                <button
                  type="button"
                  onClick={() => setChaptersOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#2F2A23] text-[#FAF8F4]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ul className="mt-4 divide-y divide-[#25211C]">
                {payload.chapters.map((ch) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPageIndex(ch.startPageIndex);
                        setChaptersOpen(false);
                      }}
                      className="flex w-full items-center justify-between py-4 text-left text-[14px] text-[#FAF8F4] hover:text-[#E5CFA0]"
                    >
                      <span className="font-serif text-lg">{ch.title}</span>
                      <span className="font-mono text-[11px] text-[#9E978B]">
                        p. {ch.startPageIndex + 1}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ContactAuthorModal
        author={contactOpen && bookMeta ? bookMeta.author : null}
        onClose={() => setContactOpen(false)}
      />
    </div>
  );
}
