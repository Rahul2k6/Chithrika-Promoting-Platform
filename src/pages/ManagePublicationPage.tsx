import {
  BarChart3,
  BookOpen,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Lock,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { FilmReveal } from '../components/MotionPrimitives';
import { optimizeImageToDataUrl } from '../lib/chithrikaPackage';
import {
  apiUrl,
  authorLogin,
  authorLogout,
  authorRegister,
  deleteMyBook,
  fetchMyBooks,
  updateMyBook,
} from '../lib/publishApi';
import { navigate } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  type AuthorAccountProfile,
  type OwnerBookRecord,
} from '../types/publish';

type DeskFilter = 'all' | 'public' | 'private' | 'hidden';

const PAPER_THEMES = [
  { id: 'coffee', label: 'Coffee Vintage' },
  { id: 'ivory', label: 'Classic Ivory' },
  { id: 'parchment', label: 'Parchment' },
  { id: 'obsidian', label: 'Obsidian' },
];

export function ManagePublicationPage() {
  // Author session held strictly in React memory (zero localStorage)
  const [authToken, setAuthToken] = useState('');
  const [account, setAccount] = useState<AuthorAccountProfile | null>(null);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');

  const [books, setBooks] = useState<OwnerBookRecord[]>([]);
  const [filter, setFilter] = useState<DeskFilter>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const [editing, setEditing] = useState<OwnerBookRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editLanguage, setEditLanguage] = useState('');
  const [editTheme, setEditTheme] = useState('ivory');
  const [editIsPrivate, setEditIsPrivate] = useState(false);
  const [editCoverDataUrl, setEditCoverDataUrl] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBooks = async (token: string) => {
    const list = await fetchMyBooks(token);
    setBooks(list);
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res =
        authTab === 'login'
          ? await authorLogin({ email: email.trim(), password })
          : await authorRegister({
              email: email.trim(),
              password,
              displayName: displayName.trim(),
              bio: bio.trim() || undefined,
            });
      setAuthToken(res.token);
      setAccount(res.account);
      await loadBooks(res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (authToken) await authorLogout(authToken);
    setAuthToken('');
    setAccount(null);
    setBooks([]);
    setEditing(null);
    setPassword('');
    setNotice('');
    setError('');
  };

  const copyLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const openEditor = (book: OwnerBookRecord) => {
    setEditing(book);
    setEditTitle(book.title);
    setEditSubtitle(book.subtitle || '');
    setEditDescription(book.description);
    setEditCategory(book.category);
    setEditLanguage(book.language);
    setEditTheme(book.paperTheme || book.settings.paperTone || 'ivory');
    setEditIsPrivate(Boolean(book.isPrivate));
    setEditCoverDataUrl('');
    setError('');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !authToken) return;
    setBusy(true);
    setError('');
    try {
      const updated = await updateMyBook(authToken, editing.id, {
        title: editTitle.trim(),
        subtitle: editSubtitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        language: editLanguage,
        paperTheme: editTheme,
        isPrivate: editIsPrivate,
        visibility: editIsPrivate ? 'private' : 'public',
        ...(editCoverDataUrl ? { coverDataUrl: editCoverDataUrl } : {}),
      });
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditing(null);
      setNotice(`Saved changes to “${updated.title}”.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (book: OwnerBookRecord) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      const next = book.status === 'published' ? 'unpublished' : 'published';
      const updated = await updateMyBook(authToken, book.id, { status: next });
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setNotice(
        next === 'published'
          ? `“${updated.title}” is now live.`
          : `“${updated.title}” is now hidden from readers.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegeneratePrivateLink = async (book: OwnerBookRecord) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      const updated = await updateMyBook(authToken, book.id, {
        isPrivate: true,
        visibility: 'private',
        regenerateShareToken: true,
      });
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setNotice('Generated a fresh private link. The previous link no longer works.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh private link.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (bookId: string) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      await deleteMyBook(authToken, bookId);
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      setConfirmDeleteId(null);
      if (editing?.id === bookId) setEditing(null);
      setNotice('Book permanently deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (filter === 'public' && (b.isPrivate || b.status !== 'published')) return false;
      if (filter === 'private' && (!b.isPrivate || b.status !== 'published')) return false;
      if (filter === 'hidden' && b.status === 'published') return false;
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.language.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [books, filter, query]);

  const stats = useMemo(() => {
    const published = books.filter((b) => b.status === 'published').length;
    const uniqueViewers = books.reduce(
      (sum, b) => sum + (b.analytics?.uniqueViewers ?? 0),
      0
    );
    const totalPagesSeen = books.reduce(
      (sum, b) => sum + (b.analytics?.totalPagesViewed ?? 0),
      0
    );
    return { total: books.length, published, uniqueViewers, totalPagesSeen };
  }, [books]);

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-6 lg:px-10">
        <FilmReveal>
          <div className="flex flex-col justify-between gap-6 border-b border-[#25211C] pb-8 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                Novel Desk
              </p>
              <h1 className="mt-3 font-serif text-[clamp(2.4rem,5vw,4rem)] font-medium leading-[1.03] text-[#FAF8F4]">
                {account ? `Welcome, ${account.displayName}` : 'Your Author Studio.'}
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#B8B1A5]">
                {account
                  ? 'Manage every public and private flipbook you have published, refresh private links, and track live viewer and page analytics.'
                  : 'Sign in with your Chithrika Author Account to see all of your published books, analytics, and sharing controls in one clean place.'}
              </p>
            </div>

            {account && (
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/publish')}
                  className="inline-flex h-11 items-center bg-[#C9AC77] px-5 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                >
                  Publish New Book
                </button>
                <button
                  type="button"
                  onClick={() => loadBooks(authToken)}
                  className="inline-flex h-11 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] text-[#FAF8F4] hover:border-[#C9AC77]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-11 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] text-[#C8C1B4] hover:border-red-500/60 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </FilmReveal>

        {error && (
          <div className="mt-6 border border-red-500/40 bg-red-950/30 p-4 text-[13.5px] text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-6 border border-[#C9AC77]/45 bg-[#15120C] p-4 text-[13.5px] text-[#E5CFA0]">
            {notice}
          </div>
        )}

        {/* Signed out — Author Account gate */}
        {!account && (
          <div className="mx-auto mt-12 max-w-[460px] border border-[#25211C] bg-[#0C0B09] p-7 sm:p-9">
            <div className="flex border-b border-[#25211C]">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`flex-1 pb-3 text-[13px] font-medium transition-colors ${
                  authTab === 'login'
                    ? 'border-b-2 border-[#C9AC77] text-[#FAF8F4]'
                    : 'text-[#8E877B] hover:text-[#FAF8F4]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('signup')}
                className={`flex-1 pb-3 text-[13px] font-medium transition-colors ${
                  authTab === 'signup'
                    ? 'border-b-2 border-[#C9AC77] text-[#FAF8F4]'
                    : 'text-[#8E877B] hover:text-[#FAF8F4]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuth} className="mt-6 space-y-4">
              {authTab === 'signup' && (
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">
                    Author Name
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your pen name"
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3.5 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[12px] text-[#B8B1A5]">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3.5 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#B8B1A5]">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3.5 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                />
              </div>

              {authTab === 'signup' && (
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">
                    Short Bio (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Filmmaker, writer, storyteller..."
                    className="mt-1.5 w-full border border-[#2F2A23] bg-[#070605] p-3 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-2 inline-flex h-12 w-full items-center justify-center bg-[#C9AC77] text-[13px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
              >
                {busy
                  ? 'Please wait...'
                  : authTab === 'login'
                    ? 'Open My Novel Desk'
                    : 'Create Author Account'}
              </button>
            </form>
            <p className="mt-5 text-center text-[12px] text-[#7D766A]">
              No browser storage or management tokens required. Sign in with the same account from the Chithrika app.
            </p>
          </div>
        )}

        {/* Signed in — Editorial Novel Desk gallery */}
        {account && (
          <>
            {/* 4-column stat strip */}
            <div className="mt-8 grid grid-cols-2 gap-px border border-[#25211C] bg-[#25211C] md:grid-cols-4">
              <div className="bg-[#0B0A08] p-5">
                <p className="font-mono text-[10.5px] tracking-[0.14em] text-[#9E978B] uppercase">
                  Total Books
                </p>
                <p className="mt-1.5 font-serif text-3xl tabular text-[#FAF8F4]">
                  {stats.total}
                </p>
              </div>
              <div className="bg-[#0B0A08] p-5">
                <p className="font-mono text-[10.5px] tracking-[0.14em] text-[#9E978B] uppercase">
                  Published Live
                </p>
                <p className="mt-1.5 font-serif text-3xl tabular text-[#FAF8F4]">
                  {stats.published}
                </p>
              </div>
              <div className="bg-[#0B0A08] p-5">
                <p className="font-mono text-[10.5px] tracking-[0.14em] text-[#9E978B] uppercase">
                  Unique Viewers
                </p>
                <p className="mt-1.5 font-serif text-3xl tabular text-[#E5CFA0]">
                  {stats.uniqueViewers}
                </p>
              </div>
              <div className="bg-[#0B0A08] p-5">
                <p className="font-mono text-[10.5px] tracking-[0.14em] text-[#9E978B] uppercase">
                  Pages Seen
                </p>
                <p className="mt-1.5 font-serif text-3xl tabular text-[#FAF8F4]">
                  {stats.totalPagesSeen}
                </p>
              </div>
            </div>

            {/* Filter & Search bar */}
            <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'public', 'private', 'hidden'] as DeskFilter[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`h-9 px-4 text-[12px] font-medium capitalize transition-colors ${
                      filter === key
                        ? 'bg-[#C9AC77] text-[#070605]'
                        : 'border border-[#2F2A23] text-[#C8C1B4] hover:border-[#C9AC77]'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D766A]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your books..."
                  className="h-10 w-full border border-[#2F2A23] bg-[#0B0A08] pl-9 pr-3 text-[13px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                />
              </div>
            </div>

            {/* Books grid */}
            {filteredBooks.length === 0 ? (
              <div className="mt-10 border border-[#25211C] bg-[#0B0A08] p-12 text-center">
                <BookOpen className="mx-auto h-8 w-8 stroke-[1.3] text-[#C9AC77]" />
                <h2 className="mt-4 font-serif text-2xl text-[#FAF8F4]">
                  No books here yet.
                </h2>
                <p className="mt-2 text-[14px] text-[#9E978B]">
                  Publish directly from this website or from the Chithrika Author app while signed into your account.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/publish')}
                  className="mt-6 inline-flex h-11 items-center bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                >
                  Publish Your First Book
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map((book) => {
                  const fullReadUrl = book.readUrl || `${window.location.origin}/read/${book.id}`;
                  const a = book.analytics;
                  return (
                    <article
                      key={book.id}
                      className="flex flex-col border border-[#25211C] bg-[#0C0B09] transition-colors hover:border-[#C9AC77]/50"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#14120F]">
                        <img
                          src={apiUrl(book.coverUrl)}
                          alt={book.title}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#070605]/85 via-transparent to-transparent" />
                        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between font-mono text-[10.5px] text-[#E5CFA0]">
                          <span className="inline-flex items-center gap-1.5">
                            {book.status !== 'published' ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Hidden
                              </>
                            ) : book.isPrivate ? (
                              <>
                                <Lock className="h-3.5 w-3.5" /> Private Link
                              </>
                            ) : (
                              <>
                                <Globe className="h-3.5 w-3.5" /> Public
                              </>
                            )}
                          </span>
                          <span className="tabular">{book.pageCount} pages</span>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <p className="font-mono text-[10.5px] tracking-[0.12em] text-[#9E978B] uppercase">
                          {book.category} · {book.language}
                        </p>
                        <h2 className="mt-1.5 font-serif text-2xl font-medium leading-tight text-[#FAF8F4]">
                          {book.title}
                        </h2>
                        <p className="mt-2 line-clamp-2 text-[13px] text-[#A69F93]">
                          {book.description || 'No synopsis added yet.'}
                        </p>

                        {/* Inline Live Analytics */}
                        <div className="mt-4 flex items-center gap-4 border-t border-[#25211C] pt-3 font-mono text-[11px] tabular text-[#C8C1B4]">
                          <span className="inline-flex items-center gap-1">
                            <Eye className="h-3.5 w-3.5 text-[#C9AC77]" />
                            {a?.uniqueViewers ?? 0} viewers
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <BarChart3 className="h-3.5 w-3.5 text-[#C9AC77]" />
                            {a?.totalPagesViewed ?? 0} pages seen
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                          <button
                            type="button"
                            onClick={() => openEditor(book)}
                            className="inline-flex h-9 items-center justify-center gap-1.5 border border-[#2F2A23] text-[12px] text-[#FAF8F4] hover:border-[#C9AC77]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                book.isPrivate && book.shareToken
                                  ? `/read/private?token=${encodeURIComponent(book.shareToken)}`
                                  : `/read/${encodeURIComponent(book.id)}`
                              )
                            }
                            className="inline-flex h-9 items-center justify-center gap-1.5 bg-[#C9AC77] text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Read
                          </button>
                          <button
                            type="button"
                            onClick={() => copyLink(book.id, fullReadUrl)}
                            className="inline-flex h-9 items-center justify-center gap-1.5 border border-[#2F2A23] text-[12px] text-[#E5CFA0] hover:border-[#C9AC77]"
                          >
                            {copiedId === book.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedId === book.id ? 'Copied' : 'Copy Link'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(book)}
                            disabled={busy}
                            className="inline-flex h-9 items-center justify-center gap-1.5 border border-[#2F2A23] text-[12px] text-[#C8C1B4] hover:border-[#C9AC77]"
                          >
                            {book.status === 'published' ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Publish
                              </>
                            )}
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[#25211C] pt-3 text-[11.5px]">
                          {book.isPrivate ? (
                            <button
                              type="button"
                              onClick={() => handleRegeneratePrivateLink(book)}
                              className="inline-flex items-center gap-1 text-[#C9AC77] hover:text-[#E5CFA0]"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              New Private Link
                            </button>
                          ) : (
                            <span className="text-[#7D766A]">Listed in library</span>
                          )}

                          {confirmDeleteId === book.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDelete(book.id)}
                                className="font-medium text-red-400 hover:text-red-300"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#9E978B]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(book.id)}
                              className="inline-flex items-center gap-1 text-[#9E978B] hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Edit Book Drawer */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleSaveEdit}
              className="max-h-[90vh] w-full max-w-[540px] overflow-y-auto border border-[#2F2A23] bg-[#0F0E0B] p-6 sm:p-8"
            >
              <div className="flex items-center justify-between border-b border-[#25211C] pb-4">
                <h2 className="font-serif text-2xl text-[#FAF8F4]">
                  Edit Book
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#2F2A23] text-[#FAF8F4]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">Title</label>
                  <input
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[14px] text-[#FAF8F4]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">Subtitle</label>
                  <input
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[14px] text-[#FAF8F4]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">Synopsis</label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="mt-1.5 w-full border border-[#2F2A23] bg-[#070605] p-3 text-[14px] text-[#FAF8F4]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] text-[#B8B1A5]">Category</label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                    >
                      {BOOK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#B8B1A5]">Language</label>
                    <select
                      value={editLanguage}
                      onChange={(e) => setEditLanguage(e.target.value)}
                      className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                    >
                      {BOOK_LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] text-[#B8B1A5]">Paper Theme</label>
                    <select
                      value={editTheme}
                      onChange={(e) => setEditTheme(e.target.value)}
                      className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                    >
                      {PAPER_THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#B8B1A5]">Access</label>
                    <select
                      value={editIsPrivate ? 'private' : 'public'}
                      onChange={(e) => setEditIsPrivate(e.target.value === 'private')}
                      className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                    >
                      <option value="public">Public (Listed)</option>
                      <option value="private">Private Link Only</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] text-[#B8B1A5]">
                    Replace Cover Image (optional)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setEditCoverDataUrl(await optimizeImageToDataUrl(file, 1000, 0.85));
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Invalid cover image.');
                      }
                    }}
                    className="mt-1.5 block w-full text-[12px] text-[#B8B1A5]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#25211C] pt-5">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-10 border border-[#2F2A23] px-5 text-[12.5px] text-[#C8C1B4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
