import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FilmReveal } from '../components/MotionPrimitives';
import { formatBytes, optimizeImageToDataUrl } from '../lib/chithrikaPackage';
import {
  deleteManagedBook,
  recoverManagementToken,
  replaceManagedCover,
  replaceManagedEdition,
  updateManagedBook,
  verifyManagementToken,
} from '../lib/publishApi';
import { navigate } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  type BookStatus,
  type BookVisibility,
  type ChithrikaPackageEnvelopeV1,
  type ManagedBookView,
} from '../types/publish';

export function ManagePublicationPage() {
  const [authMode, setAuthMode] = useState<'token' | 'recover'>('token');
  const [bookId, setBookId] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');

  // Verified session held strictly in React state memory
  const [activeToken, setActiveToken] = useState('');
  const [book, setBook] = useState<ManagedBookView | null>(null);
  const [newTokenBanner, setNewTokenBanner] = useState('');

  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editLanguage, setEditLanguage] = useState('');
  const [editVisibility, setEditVisibility] = useState<BookVisibility>('public');
  const [editStatus, setEditStatus] = useState<BookStatus>('published');
  const [editTags, setEditTags] = useState('');
  const [editBio, setEditBio] = useState('');

  const [replacementPkg, setReplacementPkg] =
    useState<ChithrikaPackageEnvelopeV1 | null>(null);
  const [replacementName, setReplacementName] = useState('');
  const [newCoverDataUrl, setNewCoverDataUrl] = useState('');
  const [newCoverName, setNewCoverName] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hydrate = (b: ManagedBookView) => {
    setBook(b);
    setEditTitle(b.title);
    setEditDescription(b.description);
    setEditCategory(b.category);
    setEditLanguage(b.language);
    setEditVisibility(b.visibility);
    setEditStatus(b.status);
    setEditTags(b.tags.join(', '));
    setEditBio(b.author.bio || '');
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const b = await verifyManagementToken(bookId.trim(), tokenInput.trim());
      setActiveToken(tokenInput.trim());
      hydrate(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNewTokenBanner('');
    try {
      const res = await recoverManagementToken(bookId.trim(), recoveryInput.trim());
      setActiveToken(res.managementToken);
      setTokenInput(res.managementToken);
      setNewTokenBanner(res.managementToken);
      const b = await verifyManagementToken(res.bookId, res.managementToken);
      hydrate(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!book) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateManagedBook(book.id, activeToken, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        language: editLanguage,
        visibility: editVisibility,
        status: editStatus,
        tags: editTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
        author: { bio: editBio.trim() },
      });
      hydrate(updated);
      setMessage('Publication updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!book) return;
    const nextStatus: BookStatus =
      book.status === 'published' ? 'unpublished' : 'published';
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateManagedBook(book.id, activeToken, {
        status: nextStatus,
      });
      hydrate(updated);
      setMessage(
        nextStatus === 'unpublished'
          ? 'Book unpublished. Readers can no longer access the encrypted package.'
          : 'Book republished and accessible again.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEditionFile = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const parsed = JSON.parse(await file.text()) as ChithrikaPackageEnvelopeV1;
      if (parsed.format !== 'chithrika-cpbk' || parsed.packageVersion !== 1) {
        throw new Error('Selected file is not a valid .cpbk v1 encrypted package.');
      }
      setReplacementPkg(parsed);
      setReplacementName(file.name);
    } catch (err) {
      setReplacementPkg(null);
      setReplacementName('');
      setError(err instanceof Error ? err.message : 'Invalid .cpbk file.');
    }
  };

  const handleReplaceCoverFile = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const optimized = await optimizeImageToDataUrl(file, 1000, 0.85);
      setNewCoverDataUrl(optimized);
      setNewCoverName(file.name);
    } catch (err) {
      setNewCoverDataUrl('');
      setNewCoverName('');
      setError(err instanceof Error ? err.message : 'Invalid cover image.');
    }
  };

  const handleSaveCover = async () => {
    if (!book || !newCoverDataUrl) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await replaceManagedCover(book.id, activeToken, newCoverDataUrl);
      hydrate(updated);
      setNewCoverDataUrl('');
      setNewCoverName('');
      setMessage('Cover image updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cover.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceEdition = async () => {
    if (!book || !replacementPkg) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await replaceManagedEdition(
        book.id,
        activeToken,
        replacementPkg
      );
      hydrate(updated);
      setReplacementPkg(null);
      setReplacementName('');
      setMessage(`Edition ${updated.edition} uploaded and verified.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not replace edition.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!book) return;
    setBusy(true);
    setError('');
    try {
      await deleteManagedBook(book.id, activeToken);
      setBook(null);
      setActiveToken('');
      setTokenInput('');
      setConfirmDelete(false);
      setMessage('Book, encrypted package, cover, and metadata were permanently deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[900px] px-5 sm:px-6">
        <FilmReveal>
          <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
            Publisher Management
          </p>
          <h1 className="mt-4 font-serif text-[clamp(2.4rem,4.8vw,4rem)] font-medium leading-[1.04] text-[#FAF8F4]">
            Manage your edition.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#B8B1A5]">
            Update metadata, replace your encrypted edition, change visibility, unpublish, or permanently delete a book using your private management token.
          </p>
        </FilmReveal>

        {!book ? (
          <div className="mt-10 border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
            <div className="inline-flex w-full border border-[#2F2A23] bg-[#070605] p-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setAuthMode('token')}
                className={`min-h-[42px] flex-1 px-5 text-[12px] font-semibold sm:flex-none ${
                  authMode === 'token'
                    ? 'bg-[#C9AC77] text-[#070605]'
                    : 'text-[#C8C1B4]'
                }`}
              >
                Use Management Token
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('recover')}
                className={`min-h-[42px] flex-1 px-5 text-[12px] font-semibold sm:flex-none ${
                  authMode === 'recover'
                    ? 'bg-[#C9AC77] text-[#070605]'
                    : 'text-[#C8C1B4]'
                }`}
              >
                Recover Lost Token
              </button>
            </div>

            <form
              onSubmit={authMode === 'token' ? handleVerify : handleRecover}
              className="mt-6 space-y-5"
            >
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                  Book ID
                </span>
                <input
                  required
                  value={bookId}
                  onChange={(e) => setBookId(e.target.value)}
                  placeholder="bk_..."
                  className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[13px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                />
              </label>

              {authMode === 'token' ? (
                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                    Private Management Token
                  </span>
                  <input
                    required
                    type="password"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="chk_..."
                    className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[13px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                  />
                </label>
              ) : (
                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                    Recovery Code
                  </span>
                  <input
                    required
                    type="password"
                    value={recoveryInput}
                    onChange={(e) => setRecoveryInput(e.target.value)}
                    placeholder="rec_..."
                    className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[13px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                  />
                </label>
              )}

              {error && (
                <p className="border border-red-500/40 bg-red-950/35 p-3.5 text-[13px] text-red-200">
                  {error}
                </p>
              )}
              {message && (
                <p className="border border-[#C9AC77]/45 bg-[#15120D] p-3.5 text-[13px] text-[#E5CFA0]">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 items-center gap-2 bg-[#C9AC77] px-7 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {busy
                  ? 'Verifying...'
                  : authMode === 'token'
                  ? 'Open Book Controls'
                  : 'Rotate Management Token'}
              </button>
            </form>
          </div>
        ) : (
          <div className="mt-10 space-y-8">
            {newTokenBanner && (
              <div className="border border-amber-500/45 bg-[#19130A] p-5">
                <p className="font-mono text-[11px] uppercase text-[#E5CFA0]">
                  New Management Token Issued (Save Now)
                </p>
                <p className="mt-2 break-all font-mono text-[12px] text-[#FAF8F4]">
                  {newTokenBanner}
                </p>
              </div>
            )}

            {/* Status summary */}
            <div className="flex flex-col justify-between gap-4 border border-[#25211C] bg-[#0C0B09] p-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-[11px] text-[#C9AC77]">
                  {book.id} · Edition {book.edition} · {formatBytes(book.encryptedSizeBytes)} · {book.readCount} reads
                </p>
                <h2 className="mt-1 font-serif text-3xl text-[#FAF8F4]">
                  {book.title}
                </h2>
                <p className="mt-1 text-[13px] text-[#B8B1A5]">
                  Status: <strong className="text-[#FAF8F4] capitalize">{book.status}</strong> · Visibility:{' '}
                  <strong className="text-[#FAF8F4] capitalize">{book.visibility}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleToggleStatus}
                  disabled={busy}
                  className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] font-medium text-[#FAF8F4] hover:border-[#C9AC77]"
                >
                  {book.status === 'published' ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Unpublish
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Republish
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/books/${encodeURIComponent(book.id)}`)}
                  className="inline-flex h-10 items-center border border-[#2F2A23] px-4 text-[12px] font-medium text-[#FAF8F4] hover:border-[#C9AC77]"
                >
                  View Details
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/read/${encodeURIComponent(book.id)}`)}
                  className="inline-flex h-10 items-center bg-[#C9AC77] px-4 text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                >
                  Open Reader
                </button>
              </div>
            </div>

            {error && (
              <p className="border border-red-500/40 bg-red-950/35 p-4 text-[13.5px] text-red-200">
                {error}
              </p>
            )}
            {message && (
              <p className="flex items-center gap-2 border border-[#C9AC77]/45 bg-[#15120D] p-4 text-[13.5px] text-[#E5CFA0]">
                <Check className="h-4 w-4" />
                {message}
              </p>
            )}

            {/* Edit metadata */}
            <form
              onSubmit={handleSave}
              className="space-y-5 border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8"
            >
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                Edit Publication Details
              </p>
              <label className="block">
                <span className="text-[12.5px] text-[#C8C1B4]">Title</span>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[14px] text-[#FAF8F4]"
                />
              </label>
              <label className="block">
                <span className="text-[12.5px] text-[#C8C1B4]">Description</span>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1.5 w-full border border-[#2F2A23] bg-[#070605] p-3 text-[14px] text-[#FAF8F4]"
                />
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="h-11 border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                >
                  {BOOK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={editLanguage}
                  onChange={(e) => setEditLanguage(e.target.value)}
                  className="h-11 border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                >
                  {BOOK_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={editVisibility}
                  onChange={(e) =>
                    setEditVisibility(e.target.value as BookVisibility)
                  }
                  className="h-11 border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                </select>
              </div>
              <input
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="Tags (comma separated)"
                className="h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13px] text-[#FAF8F4]"
              />
              <input
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Author biography"
                className="h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13px] text-[#FAF8F4]"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 items-center gap-2 bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </form>

            {/* Update cover image */}
            <div className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                Update Cover Image
              </p>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                {newCoverDataUrl && (
                  <img
                    src={newCoverDataUrl}
                    alt="New cover preview"
                    className="h-20 w-15 border border-[#2F2A23] object-cover"
                  />
                )}
                <label className="inline-flex h-11 cursor-pointer items-center gap-2 border border-[#2F2A23] px-5 text-[12.5px] text-[#FAF8F4] hover:border-[#C9AC77]">
                  <Upload className="h-4 w-4 text-[#C9AC77]" />
                  {newCoverName || 'Choose new cover (JPEG / PNG / WebP)'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleReplaceCoverFile(e.target.files?.[0])}
                  />
                </label>
                {newCoverDataUrl && (
                  <button
                    type="button"
                    onClick={handleSaveCover}
                    disabled={busy}
                    className="inline-flex h-11 items-center bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0] disabled:opacity-60"
                  >
                    Save New Cover
                  </button>
                )}
              </div>
            </div>

            {/* Replace encrypted edition */}
            <div className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
              <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                Replace Encrypted Edition
              </p>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                <label className="inline-flex h-11 cursor-pointer items-center gap-2 border border-[#2F2A23] px-5 text-[12.5px] text-[#FAF8F4] hover:border-[#C9AC77]">
                  <Upload className="h-4 w-4 text-[#C9AC77]" />
                  {replacementName || 'Select new .cpbk v1 file'}
                  <input
                    type="file"
                    accept=".cpbk,.json,application/json"
                    className="hidden"
                    onChange={(e) => handleEditionFile(e.target.files?.[0])}
                  />
                </label>
                {replacementPkg && (
                  <button
                    type="button"
                    onClick={handleReplaceEdition}
                    disabled={busy}
                    className="inline-flex h-11 items-center bg-[#C9AC77] px-6 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                  >
                    Upload Edition {book.edition + 1}
                  </button>
                )}
              </div>
            </div>

            {/* Danger zone: permanent deletion */}
            <div className="border border-red-500/35 bg-red-950/15 p-6 sm:p-8">
              <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-red-300 uppercase">
                <AlertTriangle className="h-4 w-4" />
                Permanent Deletion
              </p>
              <p className="mt-2 text-[13.5px] text-[#C8C1B4]">
                Deletes the encrypted package, cover image, and publication metadata immediately.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="mt-4 inline-flex h-11 items-center gap-2 border border-red-500/50 px-5 text-[12.5px] font-medium text-red-200 hover:bg-red-600 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Book Permanently
                </button>
              ) : (
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="inline-flex h-11 items-center gap-2 bg-red-600 px-6 text-[12.5px] font-semibold text-white hover:bg-red-500"
                  >
                    Confirm Permanent Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="inline-flex h-11 items-center border border-[#2F2A23] px-5 text-[12.5px] text-[#FAF8F4]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
