import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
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
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ContactAuthorModal } from '../components/publish/ContactAuthorModal';
import { MagazineFlipBook } from '../components/publish/MagazineFlipBook';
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

function getPaperBackColor(tone: PaperTone): string {
  if (tone === 'coffee') return '#E7D3B3';
  if (tone === 'ivory') return '#FAF7F0';
  if (tone === 'parchment') return '#F2E6C9';
  if (tone === 'warm-ink') return '#17130F';
  return '#151413';
}

function getPaperPalette(tone: PaperTone) {
  switch (tone) {
    case 'coffee':
      return {
        pageClass: 'paper-coffee text-[#2B1C10]',
        ink: '#2B1C10',
        muted: '#6B4E35',
        accent: '#7C512B',
        coverBg: '#24170E',
        coverAccent: '#D9AE73',
        coverText: '#F3E6CF',
        coverMuted: '#BBA183',
        isLight: true,
      };
    case 'ivory':
      return {
        pageClass: 'bg-[#FAF7F0] text-[#1E1D1B]',
        ink: '#1E1D1B',
        muted: '#6A6459',
        accent: '#B08444',
        coverBg: '#171513',
        coverAccent: '#D5AF76',
        coverText: '#FBF8F1',
        coverMuted: '#9E9B95',
        isLight: true,
      };
    case 'parchment':
      return {
        pageClass: 'bg-[#F2E6C9] text-[#2D2316]',
        ink: '#2D2316',
        muted: '#6E5B42',
        accent: '#9B7233',
        coverBg: '#231C13',
        coverAccent: '#D8B26E',
        coverText: '#F6EEDB',
        coverMuted: '#B5A488',
        isLight: true,
      };
    case 'warm-ink':
      return {
        pageClass: 'bg-[#17130F] text-[#F2ECE1]',
        ink: '#F2ECE1',
        muted: '#A09686',
        accent: '#D5AF76',
        coverBg: '#0F0D0A',
        coverAccent: '#D5AF76',
        coverText: '#F5EFE3',
        coverMuted: '#9E9587',
        isLight: false,
      };
    default:
      return {
        pageClass: 'bg-[#151413] text-[#ECE5D8]',
        ink: '#ECE5D8',
        muted: '#A09686',
        accent: '#D5AF76',
        coverBg: '#0E0D0C',
        coverAccent: '#D5AF76',
        coverText: '#F5EFE3',
        coverMuted: '#9E9587',
        isLight: false,
      };
  }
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

function CoverSheet({
  title,
  subtitle,
  authorName,
  coverUrl,
  tone,
}: {
  title: string;
  subtitle?: string;
  authorName?: string;
  coverUrl?: string;
  tone: PaperTone;
}) {
  const palette = getPaperPalette(tone);
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{
        background: `radial-gradient(circle at 50% 30%, #2b231b 0%, ${palette.coverBg} 78%)`,
        borderColor: palette.coverAccent,
      }}
      className="flex h-full w-full flex-col items-center justify-center border p-7 text-center select-none"
    >
      {coverUrl && (
        <div className="mb-5 flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <img
            src={coverUrl}
            alt={title}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none max-h-full max-w-full rounded-[4px] object-contain shadow-[0_14px_30px_rgba(0,0,0,0.55)]"
          />
        </div>
      )}
      <h2
        style={{ color: palette.coverText }}
        className="font-serif text-[26px] font-bold leading-[1.18]"
      >
        {title}
      </h2>
      {subtitle && (
        <p
          style={{ color: palette.coverAccent }}
          className="mt-2 font-serif text-[13px] italic"
        >
          {subtitle}
        </p>
      )}
      {authorName && (
        <p
          style={{ color: palette.coverMuted }}
          className="mt-5 font-mono text-[10.5px] tracking-[0.22em] uppercase"
        >
          {authorName}
        </p>
      )}
    </div>
  );
}

function FlipPageSheet({
  page,
  pageNumber,
  tone,
  showPageNumbers,
  isEndPage,
}: {
  page: FlipbookPage;
  pageNumber: number;
  tone: PaperTone;
  showPageNumbers: boolean;
  isEndPage?: boolean;
}) {
  const palette = getPaperPalette(tone);

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`relative flex h-full w-full flex-col overflow-hidden px-7 py-8 select-none ${palette.pageClass}`}
    >
      {/* Subtle low-opacity anti-theft watermark */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden ${
          palette.isLight ? 'text-[#2C1A0E]/[0.04]' : 'text-[#FAF8F4]/[0.035]'
        }`}
      >
        <p className="-rotate-[26deg] whitespace-nowrap font-serif text-[18px] tracking-[0.22em] uppercase">
          Chithrika · Protected
        </p>
      </div>

      {isEndPage ? (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center text-center">
          <p
            style={{ color: palette.ink }}
            className="font-serif text-[26px] font-bold tracking-[0.16em]"
          >
            {page.heading || 'THE END'}
          </p>
          {page.body && (
            <p
              style={{ color: palette.muted }}
              className="mt-3 font-serif text-[14px] italic"
            >
              {page.body}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto">
            {page.chapterTitle && (
              <h3
                style={{ color: palette.ink }}
                className="mb-3 font-serif text-[19px] font-bold leading-[1.22]"
              >
                {page.chapterTitle}
              </h3>
            )}
            {page.heading && (
              <h4
                style={{ color: palette.ink }}
                className="mb-3 font-serif text-[17px] font-semibold leading-[1.25]"
              >
                {page.heading}
              </h4>
            )}
            {page.imageDataUrl && (
              <figure className="flex min-h-0 flex-1 flex-col items-center justify-center py-2">
                <img
                  src={page.imageDataUrl}
                  alt={page.imageCaption || `Page ${pageNumber} illustration`}
                  loading="lazy"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className="pointer-events-none max-h-[340px] w-full object-contain"
                />
                {page.imageCaption && (
                  <figcaption
                    style={{ color: palette.muted }}
                    className="mt-2.5 text-center font-serif text-[11.5px] italic"
                  >
                    {page.imageCaption}
                  </figcaption>
                )}
              </figure>
            )}
            {page.body && (
              <div
                style={{ color: palette.ink }}
                className="whitespace-pre-wrap text-justify font-serif text-[13px] leading-[1.72]"
              >
                {page.body}
              </div>
            )}
          </div>
          {showPageNumbers && (
            <p
              style={{ color: palette.muted }}
              className="relative z-10 mt-3 text-center font-mono text-[10.5px] tabular"
            >
              {pageNumber}
            </p>
          )}
        </>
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

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [landscapeMode, setLandscapeMode] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [jumpRequest, setJumpRequest] = useState<{ pageIndex: number; nonce: number } | null>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Deter casual copy / print / save / view-source shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && (k === 'c' || k === 'x' || k === 's' || k === 'p' || k === 'u')) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        if (chaptersOpen) setChaptersOpen(false);
        if (analyticsOpen) setAnalyticsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chaptersOpen, analyticsOpen]);

  // Load book directly (public OR private share token) — NO decrypt key required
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
  const showPageNumbers = settings?.showPageNumbers !== false;
  const coverUrl = bookMeta?.coverUrl
    ? bookMeta.coverUrl.startsWith('http')
      ? bookMeta.coverUrl
      : `https://chithrika-api.vidhviit-api-2027.workers.dev${bookMeta.coverUrl}`
    : undefined;

  // Build ordered MagazineFlipBook sheets: Cover + all content pages (end page styled gracefully)
  const flipPages = useMemo<ReactNode[]>(() => {
    if (!payload) return [];
    const sheets: ReactNode[] = [
      <CoverSheet
        key="cover-sheet"
        title={payload.title || bookMeta?.title || 'Untitled Novel'}
        subtitle={payload.subtitle || bookMeta?.subtitle}
        authorName={payload.authorName || bookMeta?.author.displayName}
        coverUrl={coverUrl}
        tone={activeTone}
      />,
    ];

    payload.pages.forEach((p, idx) => {
      const isLast = idx === payload.pages.length - 1;
      const looksLikeEnd =
        isLast &&
        Boolean(p.heading) &&
        !p.imageDataUrl &&
        (p.heading === payload.endNote ||
          p.heading?.toUpperCase() === 'THE END');
      sheets.push(
        <FlipPageSheet
          key={p.id || `pg-${idx}`}
          page={p}
          pageNumber={idx + 1}
          tone={activeTone}
          showPageNumbers={showPageNumbers}
          isEndPage={looksLikeEnd}
        />
      );
    });
    return sheets;
  }, [payload, bookMeta, coverUrl, activeTone, showPageNumbers]);

  // Track unique pages seen by viewer IP hash when spread turns
  const handleSpreadPageChanged = (sheetStartIndex: number) => {
    if (!bookMeta || !payload) return;
    const candidates = [sheetStartIndex - 1, sheetStartIndex].filter(
      (idx) => idx >= 0 && idx < payload.pages.length
    );
    for (const idx of candidates) {
      if (trackedPagesRef.current.has(idx)) continue;
      trackedPagesRef.current.add(idx);
      trackBookEvent(bookMeta.id, 'page', {
        pageIndex: idx,
        token: privateToken,
      }).then((next) => {
        if (next) setAnalytics(next);
      });
    }
  };

  // Track initial opening spread page
  useEffect(() => {
    if (!bookMeta || !payload || payload.pages.length === 0) return;
    if (!trackedPagesRef.current.has(0)) {
      trackedPagesRef.current.add(0);
      trackBookEvent(bookMeta.id, 'page', {
        pageIndex: 0,
        token: privateToken,
      }).then((next) => {
        if (next) setAnalytics(next);
      });
    }
  }, [bookMeta, payload, privateToken]);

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
      // Spread works cleanly even if orientation lock is unavailable
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070605] px-6 text-center text-[#F5F2EC]">
        <Lock className="h-8 w-8 stroke-[1.4] text-[#D5AF76]" aria-hidden="true" />
        <p className="mt-5 font-serif text-2xl text-[#FAF8F4]">
          Opening flipbook...
        </p>
        <p className="mt-2 font-mono text-[11.5px] text-[#9E978B]">
          Preparing your two-page magazine spread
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
            className="inline-flex h-11 items-center bg-[#D5AF76] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
          >
            Explore Library
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex h-11 items-center border border-[#2F2A23] px-6 text-[12.5px] text-[#FAF8F4] hover:border-[#D5AF76]"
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
        <div className="w-full max-w-[520px] border border-[#D5AF76]/40 bg-[#0F0E0B] p-8 sm:p-10">
          <KeyRound className="h-7 w-7 stroke-[1.5] text-[#D5AF76]" aria-hidden="true" />
          <p className="mt-4 font-mono text-[11px] tracking-[0.16em] text-[#D5AF76] uppercase">
            Legacy Protected Edition
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#FAF8F4]">
            {bookMeta.title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#B8B1A5]">
            This older edition was locked before direct reading links were enabled. Enter the shared access code to open it.
          </p>
          <form onSubmit={handleManualUnlock} className="mt-6 space-y-4">
            <input
              required
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Paste author access code"
              className="h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[12px] text-[#FAF8F4] focus:border-[#D5AF76] focus:outline-none"
            />
            {unlockError && <p className="text-[13px] text-red-300">{unlockError}</p>}
            <button
              type="submit"
              disabled={unlocking}
              className="inline-flex h-12 w-full items-center justify-center bg-[#D5AF76] px-6 text-[13px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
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
        className="chithrika-protected-reader flex h-screen flex-col overflow-hidden bg-[#0E0C0B] text-[#F5F2EC] select-none"
      >
        {/* Slim focused reader header */}
        <header className="z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#25211C] bg-[#0D0D0E]/95 px-3 backdrop-blur-md sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Back to Explore Books"
              onClick={() => navigate('/explore')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] transition-colors hover:border-[#D5AF76]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-base font-medium text-[#FAF8F4] sm:text-lg">
                {payload?.title || bookMeta?.title}
              </h1>
              <p className="truncate text-[10.5px] text-[#9E978B]">
                {payload?.authorName || bookMeta?.author.displayName}
                {privateToken ? ' · Private Link' : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {analytics && (
              <button
                type="button"
                aria-label="View reading analytics"
                onClick={() => setAnalyticsOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 border border-[#2F2A23] px-2.5 font-mono text-[11px] tabular text-[#E5CFA0] hover:border-[#D5AF76]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{analytics.uniqueViewers}</span>
                <span className="hidden text-[#9E978B] md:inline">
                  · {analytics.uniquePagesSeen}p
                </span>
              </button>
            )}

            {payload && payload.chapters.length > 0 && (
              <button
                type="button"
                aria-label="Chapters"
                onClick={() => setChaptersOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 border border-[#2F2A23] px-2.5 text-[11.5px] text-[#FAF8F4] hover:border-[#D5AF76]"
              >
                <List className="h-4 w-4" />
                <span className="hidden sm:inline">Chapters</span>
              </button>
            )}

            <button
              type="button"
              aria-label={landscapeMode ? 'Portrait view' : 'Rotate to landscape'}
              onClick={toggleRotateView}
              className={`inline-flex h-9 items-center gap-1.5 border px-2.5 text-[11.5px] transition-colors ${
                landscapeMode
                  ? 'border-[#D5AF76] bg-[#D5AF76]/15 text-[#E5CFA0]'
                  : 'border-[#2F2A23] text-[#FAF8F4] hover:border-[#D5AF76]'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {landscapeMode ? 'Portrait' : 'Rotate'}
              </span>
            </button>

            <button
              type="button"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen reading'}
              onClick={toggleFullscreen}
              className="inline-flex h-9 w-9 items-center justify-center border border-[#2F2A23] text-[#FAF8F4] hover:border-[#D5AF76]"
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
                className="hidden h-9 items-center gap-1.5 bg-[#D5AF76] px-3.5 text-[11.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0] lg:inline-flex"
              >
                <Mail className="h-3.5 w-3.5" />
                Author
              </button>
            )}
          </div>
        </header>

        {/* Full-viewport two-page MagazineFlipBook matching Flutter */}
        <MagazineFlipBook
          pages={flipPages}
          aspectRatio={0.72}
          paperBackColor={getPaperBackColor(activeTone)}
          soundEnabled={true}
          onPageChanged={handleSpreadPageChanged}
          externalJumpRequest={jumpRequest}
          headerRight={
            <span className="hidden items-center gap-1 font-mono text-[10px] text-[#9E978B] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D5AF76]" />
              Protected
            </span>
          }
        />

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
                  <p className="font-mono text-[11px] tracking-[0.16em] text-[#D5AF76] uppercase">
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
                          // +1 accounts for the front cover sheet at index 0
                          setJumpRequest({
                            pageIndex: ch.startPageIndex + 1,
                            nonce: Date.now(),
                          });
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

        {/* Live Analytics Modal */}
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
                    <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#D5AF76] uppercase">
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

                <div className="mt-5 flex items-center gap-2 font-mono text-[11px] text-[#9E978B]">
                  <BarChart3 className="h-3.5 w-3.5 text-[#D5AF76]" />
                  <span>Last viewed: {formatShortDate(analytics.lastViewedAt)}</span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-[#7D766A]">
                  Viewer counts use one-way IP hashes. Raw IP addresses are never stored or displayed.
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
