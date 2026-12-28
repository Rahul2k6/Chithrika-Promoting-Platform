import { ArrowLeft, ArrowUpRight, BookOpen, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ContactAuthorModal } from '../components/publish/ContactAuthorModal';
import { apiUrl, fetchPublicBook } from '../lib/publishApi';
import { navigate } from '../lib/router';
import type { PublicBookRecord } from '../types/publish';

interface BookDetailPageProps {
  bookId: string;
  token?: string;
}

export function BookDetailPage({ bookId, token }: BookDetailPageProps) {
  const [book, setBook] = useState<PublicBookRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactOpen, setContactOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchPublicBook(bookId, token)
      .then((b) => {
        if (active) setBook(b);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load book details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookId, token]);

  const readerHref = book
    ? token
      ? `/read/${encodeURIComponent(book.id)}?token=${encodeURIComponent(token)}`
      : `/read/${encodeURIComponent(book.id)}`
    : '';

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={() => navigate('/explore')}
          className="inline-flex items-center gap-2 text-[13px] text-[#C8C1B4] transition-colors hover:text-[#E5CFA0]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Explore Books
        </button>

        {loading && (
          <div className="mt-10 grid gap-10 md:grid-cols-12">
            <div className="aspect-[3/4] animate-pulse border border-[#25211C] bg-[#0F0E0B] md:col-span-4" />
            <div className="h-72 animate-pulse border border-[#25211C] bg-[#0F0E0B] md:col-span-8" />
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 border border-red-500/40 bg-red-950/30 p-6 text-[14.5px] text-red-200">
            {error}
          </div>
        )}

        {!loading && book && (
          <div className="mt-10 grid gap-10 md:grid-cols-12">
            {/* Cover column */}
            <div className="md:col-span-4">
              <div className="overflow-hidden border border-[#25211C] bg-[#0F0E0B]">
                <img
                  src={apiUrl(book.coverUrl)}
                  alt={`Cover of ${book.title}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="aspect-[3/4] w-full object-cover"
                />
              </div>

              <div className="mt-5 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => navigate(readerHref)}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 bg-[#C9AC77] px-6 text-[13px] font-semibold tracking-[0.05em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
                >
                  <BookOpen className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  Read Flipbook
                </button>
                <button
                  type="button"
                  onClick={() => setContactOpen(true)}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 border border-[#2F2A23] px-5 text-[12.5px] font-medium text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact Author
                </button>
              </div>
            </div>

            {/* Detail column */}
            <div className="md:col-span-8">
              <p className="font-mono text-[11.5px] tracking-[0.18em] text-[#C9AC77] uppercase">
                {book.category}
                <span aria-hidden="true" className="mx-2 text-[#4F483E]">·</span>
                {book.language}
                <span aria-hidden="true" className="mx-2 text-[#4F483E]">·</span>
                Edition {book.edition}
              </p>

              <h1 className="mt-3 font-serif text-[clamp(2.5rem,5vw,4.1rem)] font-medium leading-[1.03] text-[#FAF8F4]">
                {book.title}
              </h1>

              {book.subtitle && (
                <p className="mt-2 font-serif text-xl italic text-[#C8C1B4]">
                  {book.subtitle}
                </p>
              )}

              <button
                type="button"
                onClick={() => navigate(`/authors/${encodeURIComponent(book.author.slug)}`)}
                className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-medium text-[#E5CFA0] transition-colors hover:text-[#FAF8F4]"
              >
                by {book.author.displayName}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <p className="mt-6 max-w-[65ch] text-[16px] leading-[1.75] text-[#C8C1B4]">
                {book.description}
              </p>

              {book.tags.length > 0 && (
                <p className="mt-5 font-mono text-[11.5px] text-[#9E978B]">
                  {book.tags.map((t) => `#${t}`).join('  ·  ')}
                </p>
              )}

              {/* Live Readership & Book Facts */}
              <div className="mt-8 grid grid-cols-2 gap-px border border-[#25211C] bg-[#25211C] sm:grid-cols-4">
                <div className="bg-[#0C0B09] p-4">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                    Unique Viewers
                  </p>
                  <p className="mt-1 font-serif text-2xl tabular text-[#FAF8F4]">
                    {book.analytics?.uniqueViewers ?? book.readCount}
                  </p>
                </div>
                <div className="bg-[#0C0B09] p-4">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                    Total Opens
                  </p>
                  <p className="mt-1 font-serif text-2xl tabular text-[#FAF8F4]">
                    {book.analytics?.totalViews ?? book.readCount}
                  </p>
                </div>
                <div className="bg-[#0C0B09] p-4">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                    Pages Seen
                  </p>
                  <p className="mt-1 font-serif text-2xl tabular text-[#FAF8F4]">
                    {book.analytics?.totalPagesViewed ?? 0}
                  </p>
                </div>
                <div className="bg-[#0C0B09] p-4">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-[#9E978B] uppercase">
                    Pages
                  </p>
                  <p className="mt-1 font-serif text-2xl tabular text-[#FAF8F4]">
                    {book.pageCount}
                  </p>
                </div>
              </div>

              {/* Author card */}
              <div className="mt-8 border border-[#25211C] bg-[#0C0B09] p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#C9AC77] uppercase">
                      About the Author
                    </p>
                    <h2 className="mt-1 font-serif text-2xl font-medium text-[#FAF8F4]">
                      {book.author.displayName}
                    </h2>
                    <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-[#B8B1A5]">
                      {book.author.bio || 'Independent creator publishing on Chithrika.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/authors/${encodeURIComponent(book.author.slug)}`)}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] font-medium text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                  >
                    View Profile
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Clean footer metadata */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#25211C] pt-5 font-mono text-[11px] text-[#8E877B]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[#C9AC77]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Protected Edition
                  </span>
                  <span>
                    Published {new Date(book.publishedAt).toLocaleDateString()}
                  </span>
                  <span>
                    Updated {new Date(book.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/manage')}
                  className="text-[#C8C1B4] transition-colors hover:text-[#E5CFA0]"
                >
                  Open Novel Desk
                </button>
              </div>
              <p className="mt-3 text-[12px] text-[#7D766A]">
                Copy, drag, right-click, and printing are restricted inside the reader to help protect the author&apos;s work. Viewer counts are anonymized by IP hash.
              </p>
            </div>
          </div>
        )}
      </div>

      <ContactAuthorModal
        author={contactOpen && book ? book.author : null}
        onClose={() => setContactOpen(false)}
      />
    </div>
  );
}
