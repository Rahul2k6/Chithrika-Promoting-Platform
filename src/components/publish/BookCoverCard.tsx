import { ArrowUpRight, BookOpen } from 'lucide-react';
import { apiUrl } from '../../lib/publishApi';
import { navigate } from '../../lib/router';
import type { PublicBookRecord } from '../../types/publish';

interface BookCoverCardProps {
  book: PublicBookRecord;
}

export function BookCoverCard({ book }: BookCoverCardProps) {
  const coverSrc = apiUrl(book.coverUrl);

  return (
    <article className="group flex h-full flex-col border border-[#25211C] bg-[#0D0C0A] transition-colors duration-300 hover:border-[#C9AC77]/65">
      <button
        type="button"
        onClick={() => navigate(`/books/${encodeURIComponent(book.id)}`)}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#14120F] text-left"
      >
        <img
          src={coverSrc}
          alt={`Cover of ${book.title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605]/70 via-transparent to-transparent" />
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between font-mono text-[10.5px] tabular text-[#E5CFA0]">
          <span>{book.pageCount} pages</span>
          <span>
            {(book.analytics?.uniqueViewers ?? book.readCount) > 0
              ? `${book.analytics?.uniqueViewers ?? book.readCount} viewers · `
              : ''}
            Ed. {book.edition}
          </span>
        </div>
      </button>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-medium tracking-[0.06em] text-[#C9AC77]">
          {book.category}
          <span aria-hidden="true" className="mx-1.5 text-[#4F483E]">·</span>
          <span className="text-[#9E978B]">{book.language}</span>
        </p>

        <h3 className="mt-2 font-serif text-[26px] font-medium leading-[1.12] text-[#FAF8F4]">
          <button
            type="button"
            onClick={() => navigate(`/books/${encodeURIComponent(book.id)}`)}
            className="text-left transition-colors hover:text-[#E5CFA0]"
          >
            {book.title}
          </button>
        </h3>

        <button
          type="button"
          onClick={() => navigate(`/authors/${encodeURIComponent(book.author.slug)}`)}
          className="mt-1.5 w-fit text-[13px] font-medium text-[#C8C1B4] transition-colors hover:text-[#E5CFA0]"
        >
          by {book.author.displayName}
        </button>

        <p className="mt-3 line-clamp-2 text-[13.5px] leading-[1.6] text-[#9E978B]">
          {book.description}
        </p>

        <div className="mt-auto flex items-center justify-between border-t border-[#25211C] pt-4">
          <button
            type="button"
            onClick={() => navigate(`/read/${encodeURIComponent(book.id)}`)}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap bg-[#C9AC77] px-5 text-[12px] font-semibold tracking-[0.05em] text-[#070605] transition-colors hover:bg-[#E5CFA0]"
          >
            <BookOpen className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            Read Book
          </button>
          <button
            type="button"
            onClick={() => navigate(`/books/${encodeURIComponent(book.id)}`)}
            className="inline-flex h-10 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-[#C8C1B4] transition-colors hover:text-[#FAF8F4]"
          >
            Details
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
