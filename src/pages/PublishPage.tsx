import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  ImagePlus,
  Lock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { FilmReveal } from '../components/MotionPrimitives';
import {
  encryptFlipbookPayload,
  formatBytes,
  optimizeImageToDataUrl,
} from '../lib/chithrikaPackage';
import {
  fetchPublishConfig,
  publishEncryptedBook,
  type PublishConfig,
} from '../lib/publishApi';
import { navigate } from '../lib/router';
import {
  BOOK_CATEGORIES,
  BOOK_LANGUAGES,
  type BookReaderSettings,
  type BookVisibility,
  type ChithrikaBookPayloadV1,
  type ChithrikaPackageEnvelopeV1,
  type ContactMethod,
  type FlipbookPage,
  type PublishResult,
} from '../types/publish';

type PublishMode = 'compose' | 'package';

interface DraftPage {
  id: string;
  chapterTitle: string;
  heading: string;
  body: string;
  imageDataUrl?: string;
  imageCaption?: string;
}

function makeDraftPage(idx: number): DraftPage {
  return {
    id: `pg-${Date.now()}-${idx}`,
    chapterTitle: idx === 0 ? 'Chapter 1' : '',
    heading: idx === 0 ? 'Opening Scene' : `Page ${idx + 1}`,
    body: '',
  };
}

export function PublishPage() {
  const [config, setConfig] = useState<PublishConfig | null>(null);
  const [mode, setMode] = useState<PublishMode>('compose');

  // Book metadata
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(BOOK_CATEGORIES[0]);
  const [language, setLanguage] = useState<string>(BOOK_LANGUAGES[0]);
  const [tagsText, setTagsText] = useState('');
  const [visibility, setVisibility] = useState<BookVisibility>('public');
  const [coverDataUrl, setCoverDataUrl] = useState('');
  const [coverName, setCoverName] = useState('');

  // Author info
  const [authorName, setAuthorName] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [preferredMethod, setPreferredMethod] = useState<ContactMethod>('none');
  const [makeContactPublic, setMakeContactPublic] = useState(false);
  const [website, setWebsite] = useState('');
  const [instagram, setInstagram] = useState('');
  const [linkedin, setLinkedin] = useState('');

  // Reader settings
  const [layout, setLayout] = useState<BookReaderSettings['layout']>('spread');
  const [paperTone, setPaperTone] =
    useState<BookReaderSettings['paperTone']>('obsidian');
  const [aspectRatio, setAspectRatio] =
    useState<BookReaderSettings['aspectRatio']>('3:4');

  // Compose mode pages
  const [pages, setPages] = useState<DraftPage[]>([makeDraftPage(0)]);

  // Mobile .cpbk package upload mode
  const [importedEnvelope, setImportedEnvelope] =
    useState<ChithrikaPackageEnvelopeV1 | null>(null);
  const [importedFilename, setImportedFilename] = useState('');
  const [importedKey, setImportedKey] = useState('');

  // Submission state
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    publish: PublishResult;
    fullShareUrl: string;
    key: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    fetchPublishConfig()
      .then(setConfig)
      .catch(() => {
        // Non-blocking; server validates limits anyway
      });
  }, []);

  const handleCoverSelect = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await optimizeImageToDataUrl(file, 1000, 0.85);
      setCoverDataUrl(dataUrl);
      setCoverName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cover image.');
    }
  };

  const handlePageImageSelect = async (pageId: string, file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await optimizeImageToDataUrl(file, 1280, 0.84);
      setPages((prev) =>
        prev.map((p) => (p.id === pageId ? { ...p, imageDataUrl: dataUrl } : p))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not optimize illustration.');
    }
  };

  const handleImportPackage = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ChithrikaPackageEnvelopeV1;
      if (
        parsed.format !== 'chithrika-cpbk' ||
        parsed.packageVersion !== 1 ||
        parsed.cipher !== 'AES-256-GCM' ||
        !parsed.ciphertextBase64 ||
        !parsed.ivBase64 ||
        !parsed.ciphertextSha256
      ) {
        throw new Error('This file is not a valid Chithrika encrypted (.cpbk v1) package.');
      }
      setImportedEnvelope(parsed);
      setImportedFilename(file.name);
    } catch (err) {
      setImportedEnvelope(null);
      setImportedFilename('');
      setError(err instanceof Error ? err.message : 'Invalid encrypted package file.');
    }
  };

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleDownloadReceipt = () => {
    if (!result) return;
    const text = [
      'CHITHRIKA PUBLISH — PRIVATE PUBLICATION RECEIPT',
      '================================================',
      `Book Title: ${title}`,
      `Book ID: ${result.publish.bookId}`,
      `Edition: ${result.publish.edition}`,
      `Visibility: ${result.publish.visibility}`,
      '',
      'PUBLIC READING LINK (contains browser decryption key in #fragment):',
      result.fullShareUrl,
      '',
      'PRIVATE MANAGEMENT TOKEN (KEEP SECRET — used at /manage):',
      result.publish.managementToken,
      '',
      'PRIVATE RECOVERY CODE (KEEP SECRET — rotates lost token):',
      result.publish.recoveryCode,
      '',
      `Integrity SHA-256: ${result.publish.ciphertextSha256}`,
      '',
      'WARNING: Chithrika never stores plaintext tokens or keys.',
      'If lost, they cannot be recovered by support.',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chithrika-${result.publish.bookId}-credentials.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || title.trim().length < 2) {
      setError('Please enter a book title (at least 2 characters).');
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setError('Please provide a short description (at least 10 characters).');
      return;
    }
    if (!authorName.trim() || authorName.trim().length < 2) {
      setError('Please enter an author display name.');
      return;
    }
    if (!coverDataUrl) {
      setError('Please upload a cover image for your book.');
      return;
    }

    setSubmitting(true);
    try {
      let envelope: ChithrikaPackageEnvelopeV1;
      let decryptionKey = '';

      if (mode === 'compose') {
        const cleanPages: FlipbookPage[] = pages
          .filter((p) => p.body.trim() || p.imageDataUrl || p.heading.trim())
          .map((p, idx) => ({
            id: p.id,
            chapterTitle: p.chapterTitle.trim() || undefined,
            heading: p.heading.trim() || undefined,
            body: p.body.trim(),
            imageDataUrl: p.imageDataUrl,
            imageCaption: p.imageCaption?.trim() || undefined,
            order: idx,
          }));

        if (cleanPages.length === 0) {
          throw new Error('Add at least one page with text or an illustration.');
        }

        const chapters = cleanPages
          .filter((p) => Boolean(p.chapterTitle))
          .map((p, idx) => ({
            id: `ch-${idx + 1}`,
            title: p.chapterTitle as string,
            startPageIndex: p.order,
          }));

        const settings: BookReaderSettings = {
          layout,
          paperTone,
          aspectRatio,
          direction: 'ltr',
          showPageNumbers: true,
        };

        const payload: ChithrikaBookPayloadV1 = {
          format: 'chithrika-flipbook-payload',
          schemaVersion: 1,
          title: title.trim(),
          authorName: authorName.trim(),
          language,
          category,
          chapters,
          pages: cleanPages,
          settings,
          createdAt: new Date().toISOString(),
        };

        setStage('Encrypting flipbook with AES-256-GCM in your browser...');
        const encrypted = await encryptFlipbookPayload(payload, settings);
        envelope = encrypted.envelope;
        decryptionKey = encrypted.decryptionKeyBase64Url;
      } else {
        if (!importedEnvelope) {
          throw new Error('Please upload an encrypted .cpbk v1 package file first.');
        }
        envelope = importedEnvelope;
        decryptionKey = importedKey.trim();
      }

      if (config && envelope.byteLength > config.maxPackageBytes) {
        throw new Error(
          `Encrypted package exceeds the ${formatBytes(config.maxPackageBytes)} upload limit.`
        );
      }

      setStage('Uploading encrypted package to private storage...');
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const publish = await publishEncryptedBook({
        title: title.trim(),
        description: description.trim(),
        category,
        language,
        tags,
        visibility,
        coverDataUrl,
        encryptedPackage: envelope,
        author: {
          displayName: authorName.trim(),
          bio: bio.trim() || undefined,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          whatsapp: whatsapp.trim() || undefined,
          preferredMethod: makeContactPublic ? preferredMethod : 'none',
          makeContactPublic,
          socialLinks: {
            website: website.trim() || undefined,
            instagram: instagram.trim() || undefined,
            linkedin: linkedin.trim() || undefined,
          },
        },
      });

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const fullShareUrl = decryptionKey
        ? `${origin}${publish.readPath}#k=${decryptionKey}`
        : `${origin}${publish.readPath}`;

      setResult({ publish, fullShareUrl, key: decryptionKey });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setSubmitting(false);
      setStage('');
    }
  };

  if (result) {
    return (
      <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
        <div className="mx-auto max-w-[780px] px-5 sm:px-6">
          <div className="border border-[#C9AC77]/55 bg-[#0F0E0B] p-7 sm:p-10">
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#C9AC77] uppercase">
              Published · Encrypted
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.2rem,4.5vw,3.4rem)] font-medium leading-[1.06] text-[#FAF8F4]">
              Your flipbook is live.
            </h1>
            <p className="mt-3 text-[14.5px] leading-relaxed text-[#C8C1B4]">
              {result.publish.warning}
            </p>

            {/* Share URL */}
            <div className="mt-8 space-y-5 border-t border-[#25211C] pt-7">
              <div>
                <p className="font-mono text-[11px] tracking-[0.14em] text-[#E5CFA0] uppercase">
                  Public Reading Link {result.key ? '(includes decryption key fragment)' : ''}
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    readOnly
                    value={result.fullShareUrl}
                    className="h-12 flex-1 border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[12px] text-[#FAF8F4]"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy('url', result.fullShareUrl)}
                    className="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-[#C9AC77] px-5 text-[12px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                  >
                    {copiedKey === 'url' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedKey === 'url' ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="border border-amber-500/35 bg-[#15110B] p-4">
                  <p className="font-mono text-[10.5px] tracking-[0.12em] text-[#E5CFA0] uppercase">
                    Private Management Token
                  </p>
                  <p className="mt-2 break-all font-mono text-[11.5px] text-[#FAF8F4]">
                    {result.publish.managementToken}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('token', result.publish.managementToken)
                    }
                    className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#C9AC77] hover:text-[#FAF8F4]"
                  >
                    {copiedKey === 'token' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === 'token' ? 'Copied token' : 'Copy token'}
                  </button>
                </div>

                <div className="border border-[#2F2A23] bg-[#0B0A08] p-4">
                  <p className="font-mono text-[10.5px] tracking-[0.12em] text-[#C8C1B4] uppercase">
                    Recovery Code
                  </p>
                  <p className="mt-2 break-all font-mono text-[11.5px] text-[#FAF8F4]">
                    {result.publish.recoveryCode}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('recovery', result.publish.recoveryCode)
                    }
                    className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#C9AC77] hover:text-[#FAF8F4]"
                  >
                    {copiedKey === 'recovery' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === 'recovery' ? 'Copied code' : 'Copy code'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 font-mono text-[11px] text-[#9E978B]">
                <span>Book ID: {result.publish.bookId}</span>
                <span>·</span>
                <span>Encrypted size: {formatBytes(result.publish.encryptedSizeBytes)}</span>
                <span>·</span>
                <span>Visibility: {result.publish.visibility}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#25211C] pt-6">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `${result.publish.readPath}${result.key ? `#k=${result.key}` : ''}`
                    )
                  }
                  className="inline-flex h-12 items-center gap-2 bg-[#C9AC77] px-7 text-[12.5px] font-semibold text-[#070605] hover:bg-[#E5CFA0]"
                >
                  Open in Reader
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  className="inline-flex h-12 items-center gap-2 border border-[#2F2A23] px-6 text-[12.5px] font-medium text-[#FAF8F4] hover:border-[#C9AC77]"
                >
                  <Download className="h-4 w-4" />
                  Save Credentials (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/manage')}
                  className="inline-flex h-12 items-center px-5 text-[12.5px] font-medium text-[#C8C1B4] hover:text-[#FAF8F4]"
                >
                  Manage Book
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070605] pb-24 pt-28 text-[#F5F2EC]">
      <div className="mx-auto max-w-[1040px] px-5 sm:px-6 lg:px-10">
        <FilmReveal>
          <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
            Chithrika Publish
          </p>
          <h1 className="mt-4 font-serif text-[clamp(2.5rem,5vw,4.35rem)] font-medium leading-[1.02] text-[#FAF8F4]">
            Publish a digital flipbook.
          </h1>
          <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-[#B8B1A5]">
            No login required. Content is encrypted with AES-256-GCM inside your browser before upload, and you receive a private hashed management token to edit, unpublish, or delete anytime.
          </p>
        </FilmReveal>

        {/* Mode switch */}
        <div
          role="tablist"
          aria-label="Publishing source"
          className="mt-10 inline-flex w-full border border-[#2F2A23] bg-[#0F0E0B] p-1 sm:w-auto"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'compose'}
            onClick={() => setMode('compose')}
            className={`min-h-[44px] flex-1 px-6 text-[12.5px] font-semibold tracking-wide transition-colors sm:flex-none ${
              mode === 'compose'
                ? 'bg-[#C9AC77] text-[#070605]'
                : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
            }`}
          >
            Create &amp; Publish Here
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'package'}
            onClick={() => setMode('package')}
            className={`min-h-[44px] flex-1 px-6 text-[12.5px] font-semibold tracking-wide transition-colors sm:flex-none ${
              mode === 'package'
                ? 'bg-[#C9AC77] text-[#070605]'
                : 'text-[#C8C1B4] hover:text-[#FAF8F4]'
            }`}
          >
            Upload Mobile .cpbk
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-10">
          {/* 1. Book Details */}
          <fieldset className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
            <legend className="px-2 font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
              01. Book Information
            </legend>

            <div className="mt-2 grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="space-y-5 md:col-span-8">
                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                    Book title *
                  </span>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Echoes of the Midnight Train"
                    className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[14px] text-[#FAF8F4] placeholder-[#6B655B] focus:border-[#C9AC77] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                    Short description *
                  </span>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Summarize your story, film study, or illustrated book for readers..."
                    className="mt-2 w-full border border-[#2F2A23] bg-[#070605] p-4 text-[14px] text-[#FAF8F4] placeholder-[#6B655B] focus:border-[#C9AC77] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                      Category
                    </span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13.5px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                    >
                      {BOOK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                      Language
                    </span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13.5px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                    >
                      {BOOK_LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                      Visibility
                    </span>
                    <select
                      value={visibility}
                      onChange={(e) =>
                        setVisibility(e.target.value as BookVisibility)
                      }
                      className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13.5px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                    >
                      <option value="public">Public (Listed in Explore)</option>
                      <option value="unlisted">Unlisted (Direct Link Only)</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                    Tags (comma separated, optional)
                  </span>
                  <input
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="drama, noir, indie cinema"
                    className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B] focus:border-[#C9AC77] focus:outline-none"
                  />
                </label>
              </div>

              {/* Cover upload */}
              <div className="md:col-span-4">
                <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                  Cover image *
                </span>
                <label className="mt-2 flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center overflow-hidden border border-dashed border-[#3B342A] bg-[#070605] text-center transition-colors hover:border-[#C9AC77]">
                  {coverDataUrl ? (
                    <img
                      src={coverDataUrl}
                      alt="Selected cover preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="p-5">
                      <ImagePlus
                        className="mx-auto h-7 w-7 text-[#C9AC77]"
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-[13px] font-medium text-[#FAF8F4]">
                        Upload cover
                      </p>
                      <p className="mt-1 font-mono text-[10.5px] text-[#8A8377]">
                        JPEG / PNG / WebP · 3:4 recommended
                      </p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleCoverSelect(e.target.files?.[0])}
                  />
                </label>
                {coverName && (
                  <p className="mt-2 truncate font-mono text-[10.5px] text-[#9E978B]">
                    {coverName} (optimized)
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* 2. Flipbook Content OR Mobile .cpbk Upload */}
          {mode === 'compose' ? (
            <fieldset className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
              <legend className="px-2 font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                02. Flipbook Pages &amp; Reader Settings
              </legend>

              <div className="mt-2 grid grid-cols-1 gap-4 border-b border-[#25211C] pb-6 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[12px] text-[#C8C1B4]">Desktop layout</span>
                  <select
                    value={layout}
                    onChange={(e) =>
                      setLayout(e.target.value as BookReaderSettings['layout'])
                    }
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                  >
                    <option value="spread">Two-page spread</option>
                    <option value="single">Single page</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[12px] text-[#C8C1B4]">Paper tone</span>
                  <select
                    value={paperTone}
                    onChange={(e) =>
                      setPaperTone(
                        e.target.value as BookReaderSettings['paperTone']
                      )
                    }
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                  >
                    <option value="obsidian">Obsidian Night</option>
                    <option value="warm-ink">Warm Ink</option>
                    <option value="parchment">Classic Parchment</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[12px] text-[#C8C1B4]">Page proportion</span>
                  <select
                    value={aspectRatio}
                    onChange={(e) =>
                      setAspectRatio(
                        e.target.value as BookReaderSettings['aspectRatio']
                      )
                    }
                    className="mt-1.5 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13px] text-[#FAF8F4]"
                  >
                    <option value="3:4">3:4 Editorial</option>
                    <option value="4:5">4:5 Portrait</option>
                    <option value="2:3">2:3 Novel</option>
                    <option value="16:10">16:10 Landscape</option>
                  </select>
                </label>
              </div>

              <div className="mt-6 space-y-6">
                {pages.map((page, idx) => (
                  <div
                    key={page.id}
                    className="border border-[#25211C] bg-[#070605] p-5"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-[#201C17] pb-3">
                      <span className="font-mono text-[11px] text-[#C9AC77]">
                        Page {idx + 1}
                      </span>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove page ${idx + 1}`}
                          onClick={() =>
                            setPages((prev) => prev.filter((p) => p.id !== page.id))
                          }
                          className="inline-flex items-center gap-1 text-[11.5px] text-[#9E978B] hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <input
                        value={page.chapterTitle}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === page.id
                                ? { ...p, chapterTitle: e.target.value }
                                : p
                            )
                          )
                        }
                        placeholder="Chapter label (optional)"
                        className="h-11 border border-[#2F2A23] bg-[#0F0E0B] px-3 text-[13px] text-[#FAF8F4] placeholder-[#6B655B]"
                      />
                      <input
                        value={page.heading}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === page.id ? { ...p, heading: e.target.value } : p
                            )
                          )
                        }
                        placeholder="Page heading (optional)"
                        className="h-11 border border-[#2F2A23] bg-[#0F0E0B] px-3 text-[13px] text-[#FAF8F4] placeholder-[#6B655B]"
                      />
                    </div>

                    <textarea
                      rows={5}
                      value={page.body}
                      onChange={(e) =>
                        setPages((prev) =>
                          prev.map((p) =>
                            p.id === page.id ? { ...p, body: e.target.value } : p
                          )
                        )
                      }
                      placeholder="Write your page text, scene, poem, or story prose..."
                      className="mt-4 w-full border border-[#2F2A23] bg-[#0F0E0B] p-4 font-serif text-[17px] leading-relaxed text-[#FAF8F4] placeholder-[#6B655B]"
                    />

                    <div className="mt-4 flex flex-wrap items-center gap-4">
                      <label className="inline-flex h-10 cursor-pointer items-center gap-2 border border-[#2F2A23] px-4 text-[12px] text-[#E5CFA0] hover:border-[#C9AC77]">
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        {page.imageDataUrl ? 'Replace illustration' : 'Add illustration'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handlePageImageSelect(page.id, e.target.files?.[0])
                          }
                        />
                      </label>
                      {page.imageDataUrl && (
                        <>
                          <img
                            src={page.imageDataUrl}
                            alt="Page illustration preview"
                            className="h-10 w-10 border border-[#2F2A23] object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPages((prev) =>
                                prev.map((p) =>
                                  p.id === page.id
                                    ? { ...p, imageDataUrl: undefined }
                                    : p
                                )
                              )
                            }
                            className="text-[11.5px] text-[#9E978B] hover:text-red-400"
                          >
                            Remove image
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setPages((prev) => [...prev, makeDraftPage(prev.length)])}
                  className="inline-flex h-11 items-center gap-2 border border-dashed border-[#C9AC77]/55 px-6 text-[12.5px] font-medium text-[#E5CFA0] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77]/10"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add another page
                </button>
              </div>
            </fieldset>
          ) : (
            <fieldset className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
              <legend className="px-2 font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
                02. Upload Encrypted Mobile Package (.cpbk)
              </legend>
              <label className="mt-2 flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#3B342A] bg-[#070605] px-6 py-12 text-center hover:border-[#C9AC77]">
                <Upload className="h-7 w-7 text-[#C9AC77]" aria-hidden="true" />
                <p className="mt-3 text-[14px] font-medium text-[#FAF8F4]">
                  {importedFilename || 'Choose encrypted .cpbk v1 package from Chithrika app'}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#9E978B]">
                  AES-256-GCM encrypted before leaving your device
                  {config ? ` · Max ${formatBytes(config.maxPackageBytes)}` : ''}
                </p>
                <input
                  type="file"
                  accept=".cpbk,.json,application/json"
                  className="hidden"
                  onChange={(e) => handleImportPackage(e.target.files?.[0])}
                />
              </label>

              {importedEnvelope && (
                <div className="mt-5 border border-[#C9AC77]/40 bg-[#14110C] p-4 font-mono text-[11.5px] text-[#E5CFA0]">
                  Verified format: {importedEnvelope.format} v{importedEnvelope.packageVersion} ·{' '}
                  {importedEnvelope.pageCount} pages ·{' '}
                  {formatBytes(importedEnvelope.byteLength)} · SHA-256:{' '}
                  {importedEnvelope.ciphertextSha256.slice(0, 16)}...
                </div>
              )}

              <label className="mt-5 block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Optional decryption key (only to include in the share URL #k= fragment — never uploaded to the server)
                </span>
                <input
                  value={importedKey}
                  onChange={(e) => setImportedKey(e.target.value)}
                  placeholder="Base64url 256-bit key (optional)"
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 font-mono text-[12px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>
            </fieldset>
          )}

          {/* 3. Author Info & Contact Privacy */}
          <fieldset className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
            <legend className="px-2 font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
              03. Author Profile &amp; Contact Privacy
            </legend>

            <div className="mt-2 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#E5CFA0]">
                  Author display name *
                </span>
                <input
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your pen name or full name"
                  className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[14px] text-[#FAF8F4] placeholder-[#6B655B] focus:border-[#C9AC77] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Short biography (optional)
                </span>
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Writer, filmmaker, illustrator..."
                  className="mt-2 h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[14px] text-[#FAF8F4] placeholder-[#6B655B] focus:border-[#C9AC77] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Contact email (optional)
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="author@example.com"
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Phone / WhatsApp (optional)
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (!whatsapp) setWhatsapp(e.target.value);
                  }}
                  placeholder="+91 98765 43210"
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Preferred contact method
                </span>
                <select
                  value={preferredMethod}
                  onChange={(e) => setPreferredMethod(e.target.value as ContactMethod)}
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3 text-[13.5px] text-[#FAF8F4]"
                >
                  <option value="none">Do not show direct contact</option>
                  <option value="email">Email (mailto link)</option>
                  <option value="phone">Phone call</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Website URL (optional)
                </span>
                <input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://..."
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  Instagram URL (optional)
                </span>
                <input
                  type="url"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="https://instagram.com/..."
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>

              <label className="block">
                <span className="text-[12.5px] font-medium text-[#C8C1B4]">
                  LinkedIn URL (optional)
                </span>
                <input
                  type="url"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[13.5px] text-[#FAF8F4] placeholder-[#6B655B]"
                />
              </label>
            </div>

            <label className="mt-6 flex items-start gap-3 border border-[#2F2A23] bg-[#070605] p-4">
              <input
                type="checkbox"
                checked={makeContactPublic}
                onChange={(e) => setMakeContactPublic(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#C9AC77]"
              />
              <span className="text-[13px] leading-relaxed text-[#CFC9BE]">
                <strong className="text-[#FAF8F4]">Public contact consent:</strong>{' '}
                I explicitly allow my email/phone/WhatsApp above to be displayed publicly to readers via Contact Author. When unchecked, direct contact details remain private and are never published.
              </span>
            </label>
          </fieldset>

          {error && (
            <div className="flex items-start gap-3 border border-red-500/40 bg-red-950/35 p-4 text-[13.5px] text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {stage && (
            <div className="border border-[#C9AC77]/45 bg-[#15120D] p-4 font-mono text-[12px] text-[#E5CFA0]">
              {stage}
            </div>
          )}

          {/* 04. Preview publishing information */}
          <section className="border border-[#25211C] bg-[#0C0B09] p-6 sm:p-8">
            <p className="font-mono text-[11px] tracking-[0.16em] text-[#C9AC77] uppercase">
              04. Preview Publishing Information
            </p>
            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
              {coverDataUrl ? (
                <img
                  src={coverDataUrl}
                  alt="Book cover preview"
                  className="aspect-[3/4] w-24 shrink-0 border border-[#2F2A23] object-cover"
                />
              ) : (
                <div className="flex aspect-[3/4] w-24 shrink-0 items-center justify-center border border-dashed border-[#2F2A23] bg-[#070605] font-mono text-[10px] text-[#7D766A]">
                  No cover
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="font-mono text-[11px] text-[#C9AC77]">
                  {category} · {language} · {visibility === 'public' ? 'Public' : 'Unlisted'}
                </p>
                <h3 className="truncate font-serif text-2xl font-medium text-[#FAF8F4]">
                  {title.trim() || 'Untitled Flipbook'}
                </h3>
                <p className="text-[13px] text-[#C8C1B4]">
                  by {authorName.trim() || 'Author Name'}
                </p>
                <p className="line-clamp-2 text-[13px] text-[#9E978B]">
                  {description.trim() || 'Add a description to preview how readers will discover your book.'}
                </p>
                <p className="pt-1 font-mono text-[11px] text-[#8E877B]">
                  {mode === 'compose'
                    ? `${pages.filter((p) => p.body.trim() || p.imageDataUrl || p.heading.trim()).length} ready page(s)`
                    : importedEnvelope
                    ? `${importedEnvelope.pageCount} encrypted page(s) · ${formatBytes(importedEnvelope.byteLength)}`
                    : 'No package selected'}
                  {' · '}
                  Contact: {makeContactPublic ? `Public (${preferredMethod})` : 'Private'}
                </p>
              </div>
            </div>
          </section>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[#25211C] pt-6 sm:flex-row sm:items-center">
            <p className="flex items-center gap-2 text-[12.5px] text-[#9E978B]">
              <Lock className="h-3.5 w-3.5 text-[#C9AC77]" aria-hidden="true" />
              Encrypted in-browser before upload · Key stays in your URL fragment
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-13 w-full items-center justify-center gap-2.5 bg-[#C9AC77] px-9 text-[13px] font-semibold tracking-[0.07em] text-[#070605] transition-colors hover:bg-[#E5CFA0] disabled:opacity-60 sm:w-auto"
            >
              {submitting ? 'Encrypting & Publishing...' : 'Encrypt & Publish Flipbook'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
