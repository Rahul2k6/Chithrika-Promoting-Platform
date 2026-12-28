import { ArrowUpRight, BookOpen, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FilmReveal } from '../components/MotionPrimitives';
import { BookCoverCard } from '../components/publish/BookCoverCard';
import { fetchDiscover, fetchPublicBooks } from '../lib/publishApi';
import { navigate } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  type DiscoverResponse,
  type PublicBookRecord,
} from '../types/publish';

export function ExploreBooksPage() {
  const [books, setBooks] = useState<PublicBookRecord[]>([]);
  const [discover, setDiscover] = useState<DiscoverResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [language, setLanguage] = useState('All');
  const [sort, setSort] = useState<'recent' | 'popular' | 'title'>('recent');

  const isFiltering =
    Boolean(query.trim()) || category !== 'All' || language !== 'All' || sort !== 'recent';

  useEffect(() => {
    let active = true;
    fetchDiscover()
      .then((d) => {
        if (active) setDiscover(d);
      })
      .catch(() => {
        // Non-blocking; main catalog error banner handles backend failure
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchPublicBooks({
          q: query.trim() || undefined,
          category,
          language,
          sort,
        });
        if (active) setBooks(res.books);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load catalog.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, category, language, sort]);

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        <div className="flex flex-col justify-between gap-6 border-b border-[#25211C] pb-10 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <FilmReveal>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                Chithrika Library
              </p>
              <h1 className="mt-4 font-serif text-[clamp(2.5rem,5vw,4.35rem)] font-medium leading-[1.02] text-[#FAF8F4]">
                Explore published flipbooks.
              </h1>
              <p className="mt-4 text-[15.5px] leading-relaxed text-[#B8B1A5]">
                Discover screenplays, visual novels, cinema essays, and illustrated books published directly by independent creators.
              </p>
            </FilmReveal>
          </div>

          <button
            type="button"
            onClick={() => navigate('/publish')}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap bg-[#C9AC77] px-7 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
          >
            <Plus className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            Publish a Book
          </button>
        </div>

        {/* Search, filter & sort bar */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12">
          <label className="relative md:col-span-5">
            <span className="sr-only">Search by title or author</span>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#938C80]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, or tags..."
              className="h-12 w-full border border-[#2F2A23] bg-[#0F0E0B] pl-11 pr-4 text-[14px] text-[#FAF8F4] placeholder-[#7B7468] focus:border-[#C9AC77] focus:outline-none"
            />
          </label>

          <label className="md:col-span-3">
            <span className="sr-only">Filter by category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-12 w-full border border-[#2F2A23] bg-[#0F0E0B] px-4 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
            >
              <option value="All">All categories</option>
              {BOOK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="sr-only">Filter by language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-12 w-full border border-[#2F2A23] bg-[#0F0E0B] px-3 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
            >
              <option value="All">All languages</option>
              {BOOK_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="sr-only">Sort books</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'recent' | 'popular' | 'title')}
              className="h-12 w-full border border-[#2F2A23] bg-[#0F0E0B] px-3 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
            >
              <option value="recent">Newest first</option>
              <option value="popular">Most read</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mt-10 border border-red-500/40 bg-red-950/30 p-5 text-[14px] text-red-200">
            {error}
          </div>
        )}

        {/* Real-data discovery sections (shown only when real books exist and no filter is active) */}
        {!isFiltering && discover && discover.totalPublicBooks > 0 && (
          <div className="mt-14 space-y-16">
            {discover.featuredNovels.length > 0 && (
              <section>
                <div className="mb-6 flex items-end justify-between border-b border-[#201C17] pb-3">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#C9AC77] uppercase">
                      Curated from Published Editions
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-medium text-[#FAF8F4]">
                      Featured Novels &amp; Stories
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {discover.featuredNovels.slice(0, 4).map((book) => (
                    <BookCoverCard key={`fn-${book.id}`} book={book} />
                  ))}
                </div>
              </section>
            )}

            {discover.popularDiscoveries.length > 0 && (
              <section>
                <div className="mb-6 flex items-end justify-between border-b border-[#201C17] pb-3">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#C9AC77] uppercase">
                      Ranked strictly by real reader opens
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-medium text-[#FAF8F4]">
                      Popular Discoveries
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {discover.popularDiscoveries.slice(0, 4).map((book) => (
                    <BookCoverCard key={`pop-${book.id}`} book={book} />
                  ))}
                </div>
              </section>
            )}

            {discover.featuredAuthors.length > 0 && (
              <section>
                <div className="mb-6 flex items-end justify-between border-b border-[#201C17] pb-3">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#C9AC77] uppercase">
                      Active Creators
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-medium text-[#FAF8F4]">
                      Featured Authors
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/authors')}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-[#E5CFA0] hover:text-[#FAF8F4]"
                  >
                    All authors
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {discover.featuredAuthors.map((author) => (
                    <button
                      key={author.slug}
                      type="button"
                      onClick={() => navigate(`/authors/${encodeURIComponent(author.slug)}`)}
                      className="flex flex-col border border-[#25211C] bg-[#0C0B09] p-6 text-left transition-colors hover:border-[#C9AC77]/65"
                    >
                      <p className="font-mono text-[10.5px] text-[#C9AC77]">
                        {author.bookCount} published {author.bookCount === 1 ? 'book' : 'books'}
                      </p>
                      <p className="mt-2 font-serif text-2xl font-medium text-[#FAF8F4]">
                        {author.displayName}
                      </p>
                      <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-[#9E978B]">
                        {author.bio || 'Independent creator publishing on Chithrika.'}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {loading && (
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] animate-pulse border border-[#25211C] bg-[#0F0E0B]"
              />
            ))}
          </div>
        )}

        {!loading && !error && books.length === 0 && (
          <div className="mt-14 border border-[#25211C] bg-[#0C0B09] px-6 py-16 text-center sm:px-10">
            <BookOpen className="mx-auto h-9 w-9 stroke-[1.3] text-[#C9AC77]" aria-hidden="true" />
            <h2 className="mt-5 font-serif text-3xl font-medium text-[#FAF8F4]">
              {isFiltering
                ? 'No books match your filters.'
                : 'The library is ready for its first edition.'}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-[#9E978B]">
              {isFiltering
                ? 'Try clearing your search or choosing another category and language.'
                : 'Publish an encrypted flipbook directly from your browser or upload a .cpbk package exported from the Chithrika Android app.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              {isFiltering && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                    setLanguage('All');
                    setSort('recent');
                  }}
                  className="inline-flex h-11 items-center border border-[#2F2A23] px-6 text-[12.5px] font-medium text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/publish')}
                className="inline-flex h-11 items-center gap-2 bg-[#C9AC77] px-7 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
              >
                Publish on Chithrika
              </button>
            </div>
          </div>
        )}

        {!loading && !error && books.length > 0 && (
          <section className="mt-14">
            <div className="mb-5 flex items-end justify-between border-b border-[#201C17] pb-3">
              <h2 className="font-serif text-3xl font-medium text-[#FAF8F4]">
                {isFiltering ? 'Search Results' : 'Recently Published'}
              </h2>
              <p className="font-mono text-[11.5px] text-[#938C80]">
                {books.length} {books.length === 1 ? 'book' : 'books'}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {books.map((book) => (
                <BookCoverCard key={book.id} book={book} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
