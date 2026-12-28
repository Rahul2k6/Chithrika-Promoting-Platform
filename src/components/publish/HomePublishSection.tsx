import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Lock, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchPublicBooks } from '../../lib/publishApi';
import { navigate } from '../../lib/router';
import type { PublicBookRecord } from '../../types/publish';
import { CINEMA_EASE } from '../MotionPrimitives';
import { BookCoverCard } from './BookCoverCard';

export function HomePublishSection() {
  const [recentBooks, setRecentBooks] = useState<PublicBookRecord[]>([]);
  const [totalBooks, setTotalBooks] = useState<number>(0);

  useEffect(() => {
    let active = true;
    fetchPublicBooks()
      .then((res) => {
        if (!active) return;
        setRecentBooks(res.books.slice(0, 3));
        setTotalBooks(res.total);
      })
      .catch(() => {
        // Keep section clean when API is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="publish-platform"
      className="relative overflow-hidden border-y border-[#201C17] bg-[#0A0907] py-20 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-1/4 h-[420px] w-[420px] rounded-full bg-[#C9AC77]/6 blur-[110px]"
      />

      <div className="relative mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: CINEMA_EASE }}
            className="lg:col-span-7"
          >
            <p className="font-mono text-[11px] tracking-[0.22em] text-[#C9AC77] uppercase">
              Chithrika Publish
            </p>
            <h2 className="mt-4 font-serif text-[clamp(2.4rem,4.6vw,4rem)] font-medium leading-[1.03] tracking-[-0.02em] text-[#FAF8F4]">
              Create. Publish. Read.{' '}
              <span className="italic text-[#E5CFA0]">Discover.</span>
            </h2>
            <p className="mt-5 max-w-[54ch] text-[15.5px] leading-[1.7] text-[#C8C1B4]">
              Turn stories, screenplays, and visual books into encrypted online
              flipbooks—published directly from Chithrika Android or the web,
              with zero login required.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, delay: 0.1, ease: CINEMA_EASE }}
            className="flex flex-wrap items-center gap-4 lg:col-span-5 lg:justify-end"
          >
            <button
              type="button"
              onClick={() => navigate('/publish')}
              className="cta-sheen-auto inline-flex h-12 items-center gap-2.5 whitespace-nowrap bg-[#C9AC77] px-6 text-[13px] font-semibold tracking-[0.05em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
            >
              <Upload className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              Publish a Flipbook
            </button>
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap border border-[#3B3329] px-6 text-[13px] font-medium tracking-[0.04em] text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:text-[#E5CFA0]"
            >
              <BookOpen className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              Explore Books{totalBooks > 0 ? ` (${totalBooks})` : ''}
            </button>
          </motion.div>
        </div>

        {/* Hairline 3-pillar summary */}
        <div className="mt-14 grid gap-px border-y border-[#201C17] bg-[#201C17] md:grid-cols-3">
          <div className="bg-[#0A0907] p-7">
            <Lock className="h-5 w-5 text-[#C9AC77] stroke-[1.5]" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-2xl font-medium text-[#FAF8F4]">
              Encrypted Before Upload
            </h3>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#9E978B]">
              AES-256-GCM packaging happens on your device. Keys stay inside
              share links, never stored on our servers.
            </p>
          </div>
          <div className="bg-[#0A0907] p-7">
            <BookOpen className="h-5 w-5 text-[#C9AC77] stroke-[1.5]" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-2xl font-medium text-[#FAF8F4]">
              True Flipbook Reading
            </h3>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#9E978B]">
              Two-page desktop spreads, crisp single-page mobile flow, chapter
              navigation, zoom, and paper tones.
            </p>
          </div>
          <div className="bg-[#0A0907] p-7">
            <ArrowRight className="h-5 w-5 text-[#C9AC77] stroke-[1.5]" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-2xl font-medium text-[#FAF8F4]">
              No Accounts Required
            </h3>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#9E978B]">
              Receive a private management token and recovery code to edit,
              unpublish, replace editions, or delete anytime.
            </p>
          </div>
        </div>

        {/* Live published books preview — rendered only when real books exist */}
        {recentBooks.length > 0 ? (
          <div className="mt-14">
            <div className="mb-6 flex items-center justify-between">
              <p className="font-mono text-[11px] tracking-[0.18em] text-[#C9AC77] uppercase">
                Latest Published Editions
              </p>
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#E5CFA0] transition-colors hover:text-[#FAF8F4]"
              >
                View full catalog
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {recentBooks.map((book) => (
                <BookCoverCard key={book.id} book={book} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-[14px] text-[#9E978B]">
              Ready for your first edition. Publish directly from Chithrika on
              Android or the web studio.
            </p>
            <button
              type="button"
              onClick={() => navigate('/manage')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#C9AC77] transition-colors hover:text-[#E5CFA0]"
            >
              Manage an existing publication
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
