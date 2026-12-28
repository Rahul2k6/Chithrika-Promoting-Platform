import { ArrowLeft, ArrowUpRight, Mail, RotateCw, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FilmReveal } from '../components/MotionPrimitives';
import { BookCoverCard } from '../components/publish/BookCoverCard';
import { ContactAuthorModal } from '../components/publish/ContactAuthorModal';
import { fetchAuthorBySlug, fetchAuthors } from '../lib/publishApi';
import { navigate } from '../lib/router';
import type { AuthorPublicInfo, PublicAuthorSummary } from '../types/publish';

export function AuthorsDirectoryPage() {
  const [authors, setAuthors] = useState<PublicAuthorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactAuthor, setContactAuthor] = useState<AuthorPublicInfo | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchAuthors()
      .then((list) => {
        if (active) setAuthors(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (active) {
          setAuthors([]);
          setError(err instanceof Error ? err.message : 'Unable to load authors.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        <FilmReveal>
          <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
            Creators &amp; Writers
          </p>
          <h1 className="mt-4 font-serif text-[clamp(2.5rem,5vw,4.35rem)] font-medium leading-[1.02] text-[#FAF8F4]">
            Authors on Chithrika.
          </h1>
          <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-[#B8B1A5]">
            Explore creators publishing screenplays, visual stories, and illustrated flipbooks. Contact methods appear only where an author has explicitly enabled public sharing.
          </p>
        </FilmReveal>

        {!loading && error && (
          <div className="mt-10 flex flex-col items-start justify-between gap-4 border border-red-500/40 bg-red-950/30 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-[11px] tracking-[0.16em] text-red-300 uppercase">
                Unable to load authors
              </p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-red-100">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex h-10 shrink-0 items-center gap-2 border border-red-400/50 px-4 text-[12px] font-medium text-red-100 transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {loading && (
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-52 animate-pulse border border-[#25211C] bg-[#0F0E0B]" />
            ))}
          </div>
        )}

        {!loading && !error && authors.length === 0 && (
          <div className="mt-14 border border-[#25211C] bg-[#0C0B09] px-6 py-16 text-center">
            <Users className="mx-auto h-9 w-9 stroke-[1.3] text-[#C9AC77]" aria-hidden="true" />
            <h2 className="mt-5 font-serif text-3xl font-medium text-[#FAF8F4]">
              No published authors yet.
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[14.5px] text-[#9E978B]">
              Author profiles appear automatically as soon as creators publish a public book on Chithrika Publish.
            </p>
            <button
              type="button"
              onClick={() => navigate('/publish')}
              className="mt-7 inline-flex h-11 items-center bg-[#C9AC77] px-7 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] hover:bg-[#E5CFA0]"
            >
              Become the first author
            </button>
          </div>
        )}

        {!loading && !error && authors.length > 0 && (
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {authors.map((author) => (
              <article
                key={author.slug}
                className="flex flex-col border border-[#25211C] bg-[#0D0C0A] p-7 transition-colors hover:border-[#C9AC77]/65"
              >
                <p className="font-mono text-[11px] text-[#C9AC77]">
                  {author.bookCount} published {author.bookCount === 1 ? 'book' : 'books'}
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium text-[#FAF8F4]">
                  {author.displayName}
                </h2>
                <p className="mt-3 flex-1 text-[14px] leading-relaxed text-[#B8B1A5]">
                  {author.bio || 'Independent author publishing on Chithrika.'}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#25211C] pt-5">
                  <button
                    type="button"
                    onClick={() => navigate(`/authors/${encodeURIComponent(author.slug)}`)}
                    className="inline-flex h-10 items-center gap-1.5 bg-[#C9AC77] px-5 text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                  >
                    View Profile
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setContactAuthor({
                        slug: author.slug,
                        displayName: author.displayName,
                        bio: author.bio,
                        contact: author.contact,
                      })
                    }
                    className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] font-medium text-[#FAF8F4] hover:border-[#C9AC77]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Contact
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ContactAuthorModal
        author={contactAuthor}
        onClose={() => setContactAuthor(null)}
      />
    </div>
  );
}

export function AuthorProfilePage({ slug }: { slug: string }) {
  const [author, setAuthor] = useState<PublicAuthorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactOpen, setContactOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setAuthor(null);
    fetchAuthorBySlug(slug)
      .then((a) => {
        if (active) setAuthor(a);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Author not found.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, reloadKey]);

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        <button
          type="button"
          onClick={() => navigate('/authors')}
          className="inline-flex items-center gap-2 text-[13px] text-[#C8C1B4] transition-colors hover:text-[#E5CFA0]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Authors
        </button>

        {loading && (
          <div className="mt-10 h-44 animate-pulse border border-[#25211C] bg-[#0F0E0B]" />
        )}

        {!loading && error && (
          <div className="mt-10 flex flex-col items-start justify-between gap-4 border border-red-500/40 bg-red-950/30 p-6 sm:flex-row sm:items-center">
            <p className="text-[14.5px] text-red-100">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex h-10 shrink-0 items-center gap-2 border border-red-400/50 px-4 text-[12px] font-medium text-red-100 transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {!loading && author && (
          <>
            <div className="mt-8 flex flex-col justify-between gap-6 border-b border-[#25211C] pb-10 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                  Published Author · {author.bookCount}{' '}
                  {author.bookCount === 1 ? 'edition' : 'editions'}
                </p>
                <h1 className="mt-3 font-serif text-[clamp(2.6rem,5vw,4.4rem)] font-medium leading-[1.02] text-[#FAF8F4]">
                  {author.displayName}
                </h1>
                {author.bio && (
                  <p className="mt-4 text-[16px] leading-relaxed text-[#C8C1B4]">
                    {author.bio}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-[#C9AC77] px-7 text-[12.5px] font-semibold tracking-[0.06em] text-[#070605] hover:bg-[#E5CFA0]"
              >
                <Mail className="h-4 w-4" />
                Contact Author
              </button>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {author.books.map((book) => (
                <BookCoverCard key={book.id} book={book} />
              ))}
            </div>

            <ContactAuthorModal
              author={
                contactOpen
                  ? {
                      slug: author.slug,
                      displayName: author.displayName,
                      bio: author.bio,
                      contact: author.contact,
                    }
                  : null
              }
              onClose={() => setContactOpen(false)}
            />
          </>
        )}
      </div>
    </div>
  );
}
