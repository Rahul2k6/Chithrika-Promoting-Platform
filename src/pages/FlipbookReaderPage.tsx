import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  List,
  Lock,
  Mail,
  Maximize2,
  Minimize2,
  RotateCw,
  ShieldCheck,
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
  fetchBookContent,
  fetchPrivateBookByToken,
  trackBookEvent,
} from '../lib/publishApi';
import { navigate } from '../lib/router';
import type {
  BookAnalytics,
  ChithrikaBookPayloadV1,
  ChithrikaPackageEnvelopeV1,
  FlipbookPage,
  PaperTone,
  PublicBookRecord,
} from '../types/publish';

function getPaperClasses(tone: PaperTone): string {
  if (tone === 'coffee') {
    return 'paper-coffee text-[#2C1A0E] border-[#B69362]';
  }
  if (tone === 'ivory') {
    return 'bg-[#FBF8F1] text-[#1D1B18] border-[#E4DCCB]';
  }
  if (tone === 'parchment') {
    return 'bg-[#F3ECE0] text-[#1D1A15] border-[#D8CCB8]';
  }
  if (tone === 'warm-ink') {
    return 'bg-[#17130F] text-[#F2ECE1] border-[#302820]';
  }
  return 'bg-[#0F0E0C] text-[#F5F2EC] border-[#28231D]';
}

function getPaperSubtleText(tone: PaperTone): string {
  if (tone === 'coffee') return 'text-[#6A4A2E]';
  if (tone === 'ivory' || tone === 'parchment') return 'text-[#63594A]';
  return 'text-[#9E978B]';
}

function getPaperAccentText(tone: PaperTone): string {
  if (tone === 'coffee') return 'text-[#7A461C]';
  if (tone === 'ivory' || tone === 'parchment') return 'text-[#8C6A32]';
  return 'text-[#C9AC77]';
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return 'Not yet viewed';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function ReaderPageSheet({
  page,
  pageNumber,
  tone,
  showPageNumbers,
  zoom,
  authorName,
  bookTitle,
}: {
  page: FlipbookPage;
  pageNumber: number;
  tone: PaperTone;
  showPageNumbers: boolean;
  zoom: number;
  authorName?: string;
  bookTitle?: string;
}) {
  const toneClasses = getPaperClasses(tone);
  const subtle = getPaperSubtleText(tone);
  const accent = getPaperAccentText(tone);
  const isLight = tone === 'coffee' || tone === 'ivory' || tone === 'parchment';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`relative flex h-full min-h-[460px] select-none flex-col justify-between overflow-hidden border p-6 shadow-[0_24px_65px_-20px_rgba(0,0,0,0.65)] sm:min-h-[560px] sm:p-10 ${toneClasses}`}
    >
      {/* Subtle low-opacity anti-theft watermark */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden ${
          isLight ? 'text-[#2C1A0E]/[0.045]' : 'text-[#FAF8F4]/[0.04]'
        }`}
      >
        <p className="-rotate-[26deg] whitespace-nowrap font-serif text-[clamp(1.6rem,3vw,2.6rem)] tracking-[0.22em] uppercase">
          Chithrika · Protected Edition
        </p>
      </div>

      <div className="relative z-10">
        {page.chapterTitle && (
          <p className={`font-mono text-[10.5px] tracking-[0.18em] uppercase ${accent}`}>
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
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-none max-h-[300px] w-full bg-black/15 object-contain"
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
            className="mt-5 whitespace-pre-wrap font-serif leading-[1.8]"
          >
            {page.body}
          </div>
        )}
      </div>

      {showPageNumbers && (
        <div
          className={`relative z-10 mt-8 flex items-center justify-between border-t border-current/10 pt-3 font-mono text-[10.5px] tabular ${subtle}`}
        >
          <span className="truncate pr-3">
            {bookTitle || 'Chithrika Edition'}
            {authorName ? ` · ${authorName}` : ''}
          </span>
          <span>{pageNumber}</span>
        </div>
      )}
    </div>
  );
}

export function FlipbookReaderPage({
  bookId,
  privateToken,
  hash,
}: {
  bookId?: string;
  privateToken?: string;
  hash: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackedPagesRef = useRef<Set<number>>(new Set());
  const trackedOpenForRef = useRef<string>('');

  const [bookMeta, setBookMeta] = useState<PublicBookRecord | null>(null);
  const [envelope, setEnvelope] = useState<ChithrikaPackageEnvelopeV1 | null>(null);
  const [payload, setPayload] = useState<ChithrikaBookPayloadV1 | null>(null);
  const [analytics, setAnalytics] = useState<BookAnalytics | null>(null);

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
  const [landscapeMode, setLandscapeMode] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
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

  // Deter casual copy / print / save / view-source shortcuts on reading stage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && (k === 'c' || k === 'x' || k === 's' || k === 'p' || k === 'u')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load book directly (public OR private share token) — NO decrypt key required for normal books
  useEffect(() => {
    let active = true;
    trackedPagesRef.current = new Set();

    const load = async () => {
      setLoading(true);
      setError('');
      setNeedsKey(false);
      setPayload(null);
      setEnvelope(null);

      try {
        const res =
          !bookId && privateToken
            ? await fetchPrivateBookByToken(privateToken)
            : bookId
              ? await fetchBookContent(bookId, privateToken)
              : null;

        if (!res) {
          throw new Error('This reading link is missing a valid book ID or private share token.');
        }
        if (!active) return;

        setBookMeta(res.book);
        if (res.analytics) setAnalytics(res.analytics);

        if (res.content) {
          setPayload(res.content);
          setPageIndex(0);
          return;
        }

        // Legacy encrypted edition fallback only
        if (res.envelope) {
          setEnvelope(res.envelope);
          const keyFromHash = extractFragmentKey(hash);
          if (!keyFromHash) {
            setNeedsKey(true);
            return;
          }
          const decrypted = await decryptFlipbookEnvelope(
            res.envelope,
            keyFromHash,
            res.book.ciphertextSha256
          );
          if (!active) return;
          setPayload(decrypted);
          setPageIndex(0);
          return;
        }

        throw new Error('Book pages could not be loaded.');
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
  }, [bookId, privateToken, hash]);

  // Track unique view (IP-hashed server-side) once per book load
  useEffect(() => {
    if (!bookMeta || !payload) return;
    const key = `${bookMeta.id}:${privateToken || 'public'}`;
    if (trackedOpenForRef.current === key) return;
    trackedOpenForRef.current = key;
    trackBookEvent(bookMeta.id, 'view', { token: privateToken }).then((next) => {
      if (next) setAnalytics(next);
    });
  }, [bookMeta, payload, privateToken]);

  const handleManualUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!envelope || !manualKey.trim()) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      const decrypted = await decryptFlipbookEnvelope(
        envelope,
        manualKey.trim(),
        bookMeta?.ciphertextSha256 || null
      );
      setPayload(decrypted);
      setNeedsKey(false);
      setPageIndex(0);
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : 'Could not open this legacy edition.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const settings = payload?.settings || bookMeta?.settings;
  const activeTone: PaperTone =
    (bookMeta?.paperTheme as PaperTone | undefined) ||
    settings?.paperTone ||
    'ivory';

  const useSpread =
    (landscapeMode || isWideDesktop) &&
    settings?.layout !== 'single' &&
    (payload?.pages.length || 0) > 1;
  const step = useSpread ? 2 : 1;
  const totalPages = payload?.pages.length || 0;

  // Track unique pages seen by viewer IP hash
  useEffect(() => {
    if (!bookMeta || !payload || totalPages === 0) return;
    const indices = [pageIndex];
    if (useSpread && pageIndex + 1 < totalPages) indices.push(pageIndex + 1);
    for (const idx of indices) {
      if (trackedPagesRef.current.has(idx)) continue;
      trackedPagesRef.current.add(idx);
      trackBookEvent(bookMeta.id, 'page', {
        pageIndex: idx,
        token: privateToken,
      }).then((next) => {
        if (next) setAnalytics(next);
      });
    }
  }, [bookMeta, payload, pageIndex, useSpread, totalPages, privateToken]);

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
      if (e.key === 'Escape') {
        if (chaptersOpen) setChaptersOpen(false);
        if (analyticsOpen) setAnalyticsOpen(false);
      }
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

  const toggleRotateView = async () => {
    const next = !landscapeMode;
    setLandscapeMode(next);
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      if (next && orientation?.lock) {
        await orientation.lock('landscape').catch(() => {});
      } else if (!next && orientation?.unlock) {
        orientation.unlock();
      }
    } catch {
      // CSS spread layout still activates cleanly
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
          Opening flipbook...
        </p>
        <p className="mt-2 font-mono text-[11.5px] text-[#9E978B]">
          Preparing protected reading view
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
            Legacy Protected Edition
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#FAF8F4]">
            {bookMeta.title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#B8B1A5]">
            This older edition was locked by the author before direct reading links were enabled. Enter the shared access code to open it.
          </p>

          <form onSubmit={handleManualUnlock} className="mt-6 space-y-4">
            <input
              required
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Paste author access code"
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
              {unlocking ? 'Opening...' : 'Open Book'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="chithrika-print-notice">
        <h1>Printing is disabled for protected Chithrika editions.</h1>
        <p>Please read this publication directly inside the Chithrika reader.</p>
      </div>

      <div
        ref={containerRef}
        onContextMenu={(e) => e.preventDefault()}
        className="chithrika-protected-reader flex min-h-screen select-none flex-col bg-[#070605] text-[#F5F2EC]"
      >
        {/* Focused reader toolbar */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-[#25211C] bg-[#090807]/95 px-4 backdrop-blur-md sm:px-6">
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
                {privateToken ? ' · Private Link' : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Live Analytics Toggle (visible to readers & owners) */}
            {analytics && (
              <button
                type="button"
                aria-label="View reading analytics"
                onClick={() => setAnalyticsOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-3 font-mono text-[11.5px] tabular text-[#E5CFA0] hover:border-[#C9AC77]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{analytics.uniqueViewers}</span>
                <span className="hidden text-[#9E978B] md:inline">
                  · {analytics.uniquePagesSeen}p seen
                </span>
              </button>
            )}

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
              aria-label={landscapeMode ? 'Switch to portrait view' : 'Rotate to landscape spread'}
              title={landscapeMode ? 'Portrait view' : 'Landscape spread'}
              onClick={toggleRotateView}
              className={`inline-flex h-10 items-center gap-1.5 border px-3 text-[12px] transition-colors ${
                landscapeMode
                  ? 'border-[#C9AC77] bg-[#C9AC77]/15 text-[#E5CFA0]'
                  : 'border-[#2F2A23] text-[#FAF8F4] hover:border-[#C9AC77]'
              }`}
            >
              <RotateCw className="h-4 w-4" />
              <span className="hidden md:inline">
                {landscapeMode ? 'Portrait' : 'Rotate'}
              </span>
            </button>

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
                className="hidden h-10 items-center gap-1.5 bg-[#C9AC77] px-4 text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0] lg:inline-flex"
              >
                <Mail className="h-3.5 w-3.5" />
                Author
              </button>
            )}
          </div>
        </header>

        {/* Flipbook reading stage */}
        <main
          className={`mx-auto flex w-full flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10 ${
            landscapeMode ? 'max-w-[1440px]' : 'max-w-[1220px]'
          }`}
        >
          <div
            style={{ perspective: '1600px' }}
            className="relative w-full"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${pageIndex}-${useSpread}-${landscapeMode}`}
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
                    ? landscapeMode
                      ? 'grid-cols-2 gap-0 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]'
                      : 'lg:grid-cols-2 lg:gap-0 lg:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]'
                    : 'mx-auto max-w-[680px]'
                }`}
              >
                {visiblePages.map(({ page, num }) => (
                  <ReaderPageSheet
                    key={page.id}
                    page={page}
                    pageNumber={num}
                    tone={activeTone}
                    showPageNumbers={settings?.showPageNumbers !== false}
                    zoom={zoom}
                    authorName={payload?.authorName || bookMeta?.author.displayName}
                    bookTitle={payload?.title || bookMeta?.title}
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

          {/* Quiet anti-theft & analytics line */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center font-mono text-[10.5px] text-[#7D766A]">
            <span className="inline-flex items-center gap-1.5 text-[#9E978B]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C9AC77]" />
              Copy, drag, right-click &amp; print restricted
            </span>
            {analytics && (
              <button
                type="button"
                onClick={() => setAnalyticsOpen(true)}
                className="inline-flex items-center gap-1.5 text-[#B8B1A5] underline-offset-4 hover:text-[#E5CFA0] hover:underline tabular"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {analytics.uniqueViewers} unique viewers · {analytics.totalPagesViewed} page reads
              </button>
            )}
          </div>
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

        {/* Live Analytics Modal (Readers & Owners) */}
        <AnimatePresence>
          {analyticsOpen && analytics && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.button
                type="button"
                aria-label="Close analytics"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setAnalyticsOpen(false)}
                className="absolute inset-0 bg-black/75 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.22 }}
                className="relative z-10 w-full max-w-[460px] border border-[#2F2A23] bg-[#0F0E0B] p-6 sm:p-8"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#25211C] pb-4">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#C9AC77] uppercase">
                      Live Readership
                    </p>
                    <h2 className="mt-1 font-serif text-2xl font-medium text-[#FAF8F4]">
                      {payload?.title || bookMeta?.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAnalyticsOpen(false)}
                    className="inline-flex h-9 w-9 items-center justify-center border border-[#2F2A23] text-[#FAF8F4]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-px border border-[#25211C] bg-[#25211C]">
                  <div className="bg-[#0B0A08] p-4">
                    <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                      Unique Viewers
                    </p>
                    <p className="mt-1 font-serif text-3xl tabular text-[#FAF8F4]">
                      {analytics.uniqueViewers}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7D766A]">
                      Distinct reader IPs
                    </p>
                  </div>
                  <div className="bg-[#0B0A08] p-4">
                    <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                      Total Opens
                    </p>
                    <p className="mt-1 font-serif text-3xl tabular text-[#FAF8F4]">
                      {analytics.totalViews}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7D766A]">
                      All book sessions
                    </p>
                  </div>
                  <div className="bg-[#0B0A08] p-4">
                    <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                      Pages Seen
                    </p>
                    <p className="mt-1 font-serif text-3xl tabular text-[#FAF8F4]">
                      {analytics.uniquePagesSeen}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7D766A]">
                      Unique viewer pages
                    </p>
                  </div>
                  <div className="bg-[#0B0A08] p-4">
                    <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                      Avg / Viewer
                    </p>
                    <p className="mt-1 font-serif text-3xl tabular text-[#FAF8F4]">
                      {analytics.avgPagesPerViewer}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7D766A]">
                      {analytics.totalPagesViewed} total turns
                    </p>
                  </div>
                </div>

                <p className="mt-5 font-mono text-[11px] text-[#9E978B]">
                  Last viewed: {formatShortDate(analytics.lastViewedAt)}
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-[#7D766A]">
                  Viewer counts are anonymized using one-way IP hashes. Raw IP addresses are never stored or displayed.
                </p>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <ContactAuthorModal
          author={contactOpen && bookMeta ? bookMeta.author : null}
          onClose={() => setContactOpen(false)}
        />
      </div>
    </>
  );
}
