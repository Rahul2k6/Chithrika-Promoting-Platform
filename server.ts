import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_PACKAGE_BYTES = Math.max(
  256 * 1024,
  Number(process.env.MAX_PACKAGE_BYTES || 52_428_800)
);
const MAX_COVER_BYTES = Math.max(
  128 * 1024,
  Number(process.env.MAX_COVER_BYTES || 5_242_880)
);
const STORAGE_QUOTA_BYTES = Math.max(
  50 * 1024 * 1024,
  Number(process.env.STORAGE_QUOTA_BYTES || 10_737_418_240)
);

const DATA_ROOT = path.resolve(__dirname, 'data');
const STORAGE_ROOT = path.resolve(DATA_ROOT, 'storage');
const PACKAGES_DIR = path.resolve(STORAGE_ROOT, 'packages');
const COVERS_DIR = path.resolve(STORAGE_ROOT, 'covers');
const DB_PATH = path.resolve(DATA_ROOT, 'db.json');

for (const dir of [DATA_ROOT, STORAGE_ROOT, PACKAGES_DIR, COVERS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

interface StoredAuthorContact {
  preferredMethod: 'none' | 'email' | 'phone' | 'whatsapp';
  publicEmail?: string;
  publicPhone?: string;
  whatsappNumber?: string;
  socialLinks?: {
    website?: string;
    instagram?: string;
    linkedin?: string;
    youtube?: string;
    x?: string;
  };
}

interface StoredBook {
  id: string;
  title: string;
  description: string;
  category: string;
  language: string;
  tags: string[];
  visibility: 'public' | 'unlisted';
  status: 'published' | 'unpublished';
  edition: number;
  coverVersion?: number;
  pageCount: number;
  chapterCount: number;
  encryptedSizeBytes: number;
  ciphertextSha256: string;
  packageVersion: number;
  packageFilename: string;
  coverFilename: string;
  coverMime: string;
  settings: {
    layout: 'spread' | 'single';
    paperTone: 'obsidian' | 'warm-ink' | 'parchment';
    aspectRatio: '3:4' | '4:5' | '2:3' | '16:10';
    direction: 'ltr' | 'rtl';
    showPageNumbers: boolean;
  };
  author: {
    slug: string;
    displayName: string;
    bio?: string;
    contact: StoredAuthorContact;
    privateContactNoteHash?: string;
  };
  managementTokenHash: string;
  recoveryCodeHash: string;
  publishedAt: string;
  updatedAt: string;
  readCount: number;
}

interface StoreDb {
  version: 1;
  books: StoredBook[];
  stats: {
    totalUploads: number;
    totalReadRequests: number;
    failedUploads: number;
  };
  adminCredentialHash: string | null;
}

function defaultDb(): StoreDb {
  return {
    version: 1,
    books: [],
    stats: {
      totalUploads: 0,
      totalReadRequests: 0,
      failedUploads: 0,
    },
    adminCredentialHash: null,
  };
}

function loadDb(): StoreDb {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = defaultDb();
      saveDb(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreDb>;
    return {
      version: 1,
      books: Array.isArray(parsed.books) ? parsed.books : [],
      stats: {
        totalUploads: Number(parsed.stats?.totalUploads || 0),
        totalReadRequests: Number(parsed.stats?.totalReadRequests || 0),
        failedUploads: Number(parsed.stats?.failedUploads || 0),
      },
      adminCredentialHash:
        typeof parsed.adminCredentialHash === 'string'
          ? parsed.adminCredentialHash
          : null,
    };
  } catch {
    return defaultDb();
  }
}

function saveDb(db: StoreDb): void {
  const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, DB_PATH);
}

// Atomic helper that verifies resolved target remains inside baseDir
function resolveSafeChild(baseDir: string, filename: string): string {
  const safeBase = path.resolve(baseDir);
  const resolved = path.resolve(safeBase, filename);
  if (!resolved.startsWith(safeBase + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function writeFileAtomic(baseDir: string, filename: string, buf: Buffer): void {
  const target = resolveSafeChild(baseDir, filename);
  const tmp = `${target}.${crypto.randomBytes(5).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, buf, { mode: 0o600 });
  fs.renameSync(tmp, target);
}

function deleteFileSafe(baseDir: string, filename: string): void {
  try {
    const target = resolveSafeChild(baseDir, filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  } catch {
    // Ignore cleanup errors for already-deleted files
  }
}

// Scrypt hashing & constant-time verification for tokens, recovery codes, and admin passcodes
function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(secret, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// In-memory expiring admin sessions (stored only as SHA-256 hashes, never persisted to disk)
const adminSessions = new Map<string, number>();
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000;

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createAdminSession(): {
  token: string;
  expiresAt: string;
  expiresInSeconds: number;
} {
  const now = Date.now();
  for (const [key, exp] of adminSessions.entries()) {
    if (now > exp) adminSessions.delete(key);
  }
  const token = `adm_${crypto.randomBytes(32).toString('base64url')}`;
  const expiresAtMs = now + ADMIN_SESSION_TTL_MS;
  adminSessions.set(hashSessionToken(token), expiresAtMs);
  return {
    token,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresInSeconds: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
  };
}

function getAdminSession(req: Request): { valid: boolean; expiresAt: string | null } {
  const header = req.header('authorization') || '';
  if (!header.startsWith('Bearer ')) return { valid: false, expiresAt: null };
  const token = header.slice(7).trim();
  // Strict separation: author management tokens (chk_) can never authenticate admin routes
  if (!token.startsWith('adm_')) return { valid: false, expiresAt: null };
  const key = hashSessionToken(token);
  const expiresAt = adminSessions.get(key);
  if (!expiresAt) return { valid: false, expiresAt: null };
  if (Date.now() > expiresAt) {
    adminSessions.delete(key);
    return { valid: false, expiresAt: null };
  }
  return { valid: true, expiresAt: new Date(expiresAt).toISOString() };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!getAdminSession(req).valid) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  next();
}

// Sliding-window rate limiter per IP + bucket
const rateBuckets = new Map<string, number[]>();

function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

// Validation helpers
const ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/i;
const SAFE_CATEGORIES = new Set([
  'Screenplay',
  'Short Story',
  'Poetry',
  'Cinema Essay',
  'Visual Novel',
  'Storyboard Book',
  'Documentary Notes',
  'Fiction',
  'Non-Fiction',
  'Photography Zine',
]);
const SAFE_LANGUAGES = new Set([
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Malayalam',
  'Kannada',
  'Spanish',
  'French',
  'Japanese',
  'Other',
]);

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function slugifyAuthor(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'author';
}

function validateSafeHttpsUrl(raw: unknown): string | undefined {
  const value = cleanText(raw, 280);
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function validateEmail(raw: unknown): string | undefined {
  const value = cleanText(raw, 160);
  if (!value) return undefined;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return undefined;
  return value;
}

function validatePhone(raw: unknown): string | undefined {
  const value = cleanText(raw, 32);
  if (!value) return undefined;
  const cleaned = value.replace(/[^\d+\-() ]/g, '').trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return undefined;
  return cleaned;
}

function parseCoverDataUrl(
  raw: unknown
): { buffer: Buffer; mime: string; ext: string } | null {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1];
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_COVER_BYTES) return null;
  return { buffer, mime, ext };
}

function sanitizeEnvelope(raw: unknown): {
  envelopeJson: string;
  envelopeBuf: Buffer;
  ciphertextSha256: string;
  pageCount: number;
  chapterCount: number;
  packageVersion: number;
  settings: StoredBook['settings'];
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as Record<string, unknown>;
  if (env.format !== 'chithrika-cpbk' || env.packageVersion !== 1) return null;
  if (env.cipher !== 'AES-256-GCM') return null;
  if (typeof env.ivBase64 !== 'string' || typeof env.ciphertextBase64 !== 'string') {
    return null;
  }
  if (
    typeof env.ciphertextSha256 !== 'string' ||
    !SHA256_HEX_PATTERN.test(env.ciphertextSha256)
  ) {
    return null;
  }

  // Verify the SHA-256 hash matches the actual ciphertext bytes
  let ciphertextBuf: Buffer;
  try {
    ciphertextBuf = Buffer.from(env.ciphertextBase64, 'base64');
    const ivBuf = Buffer.from(env.ivBase64, 'base64');
    if (ivBuf.length !== 12 || ciphertextBuf.length < 16) return null;
  } catch {
    return null;
  }
  const actualSha = crypto.createHash('sha256').update(ciphertextBuf).digest('hex');
  if (!timingSafeCompareStrings(actualSha.toLowerCase(), env.ciphertextSha256.toLowerCase())) {
    return null;
  }

  const rawSettings = (env.settings && typeof env.settings === 'object'
    ? env.settings
    : {}) as Record<string, unknown>;
  const settings: StoredBook['settings'] = {
    layout: rawSettings.layout === 'single' ? 'single' : 'spread',
    paperTone:
      rawSettings.paperTone === 'warm-ink' || rawSettings.paperTone === 'parchment'
        ? rawSettings.paperTone
        : 'obsidian',
    aspectRatio:
      rawSettings.aspectRatio === '4:5' ||
      rawSettings.aspectRatio === '2:3' ||
      rawSettings.aspectRatio === '16:10'
        ? rawSettings.aspectRatio
        : '3:4',
    direction: rawSettings.direction === 'rtl' ? 'rtl' : 'ltr',
    showPageNumbers: rawSettings.showPageNumbers !== false,
  };

  const pageCount = Math.max(1, Math.min(2000, Math.floor(Number(env.pageCount) || 1)));
  const chapterCount = Math.max(0, Math.min(300, Math.floor(Number(env.chapterCount) || 0)));

  const normalized = {
    format: 'chithrika-cpbk' as const,
    packageVersion: 1 as const,
    cipher: 'AES-256-GCM' as const,
    ivBase64: env.ivBase64,
    ciphertextBase64: env.ciphertextBase64,
    ciphertextSha256: actualSha.toLowerCase(),
    pageCount,
    chapterCount,
    byteLength: ciphertextBuf.length,
    settings,
    createdAt:
      typeof env.createdAt === 'string' && !Number.isNaN(Date.parse(env.createdAt))
        ? env.createdAt
        : new Date().toISOString(),
  };

  const envelopeJson = JSON.stringify(normalized);
  const envelopeBuf = Buffer.from(envelopeJson, 'utf-8');
  if (envelopeBuf.length > MAX_PACKAGE_BYTES) return null;

  return {
    envelopeJson,
    envelopeBuf,
    ciphertextSha256: actualSha.toLowerCase(),
    pageCount,
    chapterCount,
    packageVersion: 1,
    settings,
  };
}

function toPublicBook(book: StoredBook) {
  const { contact } = book.author;
  return {
    id: book.id,
    title: book.title,
    description: book.description,
    category: book.category,
    language: book.language,
    tags: book.tags,
    visibility: book.visibility,
    status: book.status,
    edition: book.edition,
    pageCount: book.pageCount,
    chapterCount: book.chapterCount,
    encryptedSizeBytes: book.encryptedSizeBytes,
    ciphertextSha256: book.ciphertextSha256,
    packageVersion: book.packageVersion,
    coverUrl: `/api/publish/books/${encodeURIComponent(book.id)}/cover?v=${book.coverVersion || book.edition}`,
    settings: book.settings,
    author: {
      slug: book.author.slug,
      displayName: book.author.displayName,
      bio: book.author.bio,
      contact: {
        preferredMethod: contact.preferredMethod,
        publicEmail: contact.publicEmail,
        publicPhone: contact.publicPhone,
        whatsappNumber: contact.whatsappNumber,
        socialLinks: contact.socialLinks,
      },
    },
    publishedAt: book.publishedAt,
    updatedAt: book.updatedAt,
    readCount: book.readCount,
  };
}

function extractBearerToken(req: Request): string {
  const header = req.header('authorization') || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function getTotalStorageUsed(db: StoreDb): number {
  return db.books.reduce((sum, b) => sum + (b.encryptedSizeBytes || 0), 0);
}

function recordFailedUpload(): void {
  const db = loadDb();
  db.stats.failedUploads += 1;
  saveDb(db);
}

function buildAuthorContact(raw: unknown): StoredAuthorContact {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const makePublic = c.makeContactPublic === true;
  const preferredRaw = cleanText(c.preferredMethod, 16);
  const preferredMethod: StoredAuthorContact['preferredMethod'] =
    makePublic &&
    (preferredRaw === 'email' || preferredRaw === 'phone' || preferredRaw === 'whatsapp')
      ? preferredRaw
      : 'none';

  const socialRaw = (c.socialLinks && typeof c.socialLinks === 'object'
    ? c.socialLinks
    : {}) as Record<string, unknown>;

  const socialLinks: StoredAuthorContact['socialLinks'] = {};
  const website = validateSafeHttpsUrl(socialRaw.website);
  const instagram = validateSafeHttpsUrl(socialRaw.instagram);
  const linkedin = validateSafeHttpsUrl(socialRaw.linkedin);
  const youtube = validateSafeHttpsUrl(socialRaw.youtube);
  const x = validateSafeHttpsUrl(socialRaw.x);
  if (website) socialLinks.website = website;
  if (instagram) socialLinks.instagram = instagram;
  if (linkedin) socialLinks.linkedin = linkedin;
  if (youtube) socialLinks.youtube = youtube;
  if (x) socialLinks.x = x;

  return {
    preferredMethod,
    publicEmail: makePublic ? validateEmail(c.email) : undefined,
    publicPhone: makePublic ? validatePhone(c.phone) : undefined,
    whatsappNumber: makePublic ? validatePhone(c.whatsapp || c.phone) : undefined,
    socialLinks: Object.keys(socialLinks).length > 0 ? socialLinks : undefined,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');

  // Security headers across all responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Strict JSON size cap accommodating base64-encoded 50 MB packages + 5 MB covers
  app.use(express.json({ limit: '72mb' }));

  // Strictly authorized two-origin CORS allowlist for /api/publish routes
  app.use('/api/publish', (req, res, next) => {
    const publicOrigin = (
      process.env.PUBLIC_ORIGIN || 'https://chithrika.netlify.app'
    ).replace(/\/+$/, '');
    const adminOrigin = (
      process.env.ADMIN_ORIGIN || 'https://chithrika72.netlify.app'
    ).replace(/\/+$/, '');
    const allowed = new Set([publicOrigin, adminOrigin]);
    const origin = (req.header('origin') || '').replace(/\/+$/, '');
    const sameHost = origin && (origin === `http://${req.header('host')}` || origin === `https://${req.header('host')}`);

    if (origin && !sameHost) {
      if (!allowed.has(origin)) {
        res.status(403).json({ error: 'Origin not authorized.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Expose-Headers', 'X-Chithrika-Integrity');
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Phase 1 readiness health endpoint
  app.get('/api/publish/health', (_req, res) => {
    res.json({
      service: 'chithrika-local-dev',
      phase: 1,
      status: 'ok',
    });
  });

  // Health & public config (never exposes secrets)
  app.get('/api/publish/config', (_req, res) => {
    const db = loadDb();
    const used = getTotalStorageUsed(db);
    res.json({
      maxPackageBytes: MAX_PACKAGE_BYTES,
      maxCoverBytes: MAX_COVER_BYTES,
      storageQuotaBytes: STORAGE_QUOTA_BYTES,
      storageUsedBytes: used,
      packageFormat: 'chithrika-cpbk',
      packageVersion: 1,
      cipher: 'AES-256-GCM',
      categories: Array.from(SAFE_CATEGORIES),
      languages: Array.from(SAFE_LANGUAGES),
    });
  });

  // Real-metric discovery sections (zero invented numbers)
  app.get('/api/publish/discover', (_req, res) => {
    const NOVEL_CATS = new Set([
      'Visual Novel',
      'Fiction',
      'Short Story',
      'Screenplay',
      'Storyboard Book',
    ]);
    const db = loadDb();
    const published = db.books
      .filter((b) => b.status === 'published' && b.visibility === 'public')
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .map(toPublicBook);

    const recentlyPublished = published.slice(0, 8);
    const popularDiscoveries = [...published]
      .filter((b) => b.readCount > 0)
      .sort((a, b) => b.readCount - a.readCount || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 8);
    const featuredNovels = [...published]
      .filter((b) => NOVEL_CATS.has(b.category))
      .sort((a, b) => b.readCount - a.readCount || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 8);

    const authorMap = new Map<string, { slug: string; displayName: string; bio?: string; contact: StoredAuthorContact; books: ReturnType<typeof toPublicBook>[] }>();
    for (const b of published) {
      const existing = authorMap.get(b.author.slug);
      if (!existing) {
        authorMap.set(b.author.slug, {
          slug: b.author.slug,
          displayName: b.author.displayName,
          bio: b.author.bio,
          contact: b.author.contact,
          books: [b],
        });
      } else {
        existing.books.push(b);
      }
    }
    const featuredAuthors = Array.from(authorMap.values())
      .map((a) => ({ ...a, bookCount: a.books.length }))
      .sort((a, b) => b.bookCount - a.bookCount || a.displayName.localeCompare(b.displayName))
      .slice(0, 6);

    res.json({
      recentlyPublished,
      popularDiscoveries,
      featuredNovels,
      featuredAuthors,
      totalPublicBooks: published.length,
    });
  });

  // Public book discovery with search, filters, and real sort options
  app.get('/api/publish/books', (req, res) => {
    const q = cleanText(req.query.q, 120).toLowerCase();
    const category = cleanText(req.query.category, 60);
    const language = cleanText(req.query.language, 40);
    const authorFilter = cleanText(req.query.author, 80).toLowerCase();
    const sort = cleanText(req.query.sort, 20);

    const db = loadDb();
    const filtered = db.books
      .filter((b) => b.status === 'published' && b.visibility === 'public')
      .filter((b) => {
        if (category && category !== 'All' && b.category !== category) return false;
        if (language && language !== 'All' && b.language !== language) return false;
        if (authorFilter && b.author.slug !== authorFilter) return false;
        if (q) {
          const hay = [
            b.title,
            b.description,
            b.author.displayName,
            b.category,
            b.language,
            ...b.tags,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .map(toPublicBook);

    if (sort === 'popular') {
      filtered.sort((a, b) => b.readCount - a.readCount || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } else if (sort === 'title') {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      filtered.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    }

    res.json({ books: filtered, total: filtered.length });
  });

  // Public single book metadata (allows unlisted direct links; blocks unpublished)
  app.get('/api/publish/books/:bookId', (req, res) => {
    const bookId = req.params.bookId;
    if (!ID_PATTERN.test(bookId)) {
      res.status(400).json({ error: 'Invalid book ID.' });
      return;
    }
    const db = loadDb();
    const book = db.books.find((b) => b.id === bookId);
    if (!book) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    if (book.status !== 'published') {
      res.status(403).json({ error: 'This publication is currently unpublished.' });
      return;
    }
    res.json({ book: toPublicBook(book) });
  });

  // Stream encrypted flipbook package (.cpbk) — strictly unavailable when unpublished
  app.get(
    '/api/publish/books/:bookId/package',
    rateLimit('read-pkg', 90, 60_000),
    (req, res) => {
      const bookId = req.params.bookId;
      if (!ID_PATTERN.test(bookId)) {
        res.status(400).json({ error: 'Invalid book ID.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book) {
        res.status(404).json({ error: 'Book not found.' });
        return;
      }
      if (book.status !== 'published') {
        res.status(403).json({ error: 'Reading access is closed for this unpublished book.' });
        return;
      }

      try {
        const pkgPath = resolveSafeChild(PACKAGES_DIR, book.packageFilename);
        if (!fs.existsSync(pkgPath)) {
          res.status(404).json({ error: 'Encrypted package is unavailable.' });
          return;
        }
        const pkgBuf = fs.readFileSync(pkgPath);

        book.readCount += 1;
        db.stats.totalReadRequests += 1;
        saveDb(db);

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Chithrika-Integrity', book.ciphertextSha256);
        res.send(pkgBuf);
      } catch {
        res.status(500).json({ error: 'Failed to retrieve encrypted package.' });
      }
    }
  );

  // Serve book cover image safely (whitelisted image MIME types only)
  app.get('/api/publish/books/:bookId/cover', (req, res) => {
    const bookId = req.params.bookId;
    if (!ID_PATTERN.test(bookId)) {
      res.status(400).end();
      return;
    }
    const db = loadDb();
    const book = db.books.find((b) => b.id === bookId);
    if (!book || book.status !== 'published') {
      res.status(404).end();
      return;
    }
    try {
      const coverPath = resolveSafeChild(COVERS_DIR, book.coverFilename);
      if (!fs.existsSync(coverPath)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', book.coverMime);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.sendFile(coverPath);
    } catch {
      res.status(404).end();
    }
  });

  // Public author directory (derived from published public books)
  app.get('/api/publish/authors', (_req, res) => {
    const db = loadDb();
    const map = new Map<
      string,
      {
        slug: string;
        displayName: string;
        bio?: string;
        contact: StoredAuthorContact;
        books: ReturnType<typeof toPublicBook>[];
      }
    >();

    for (const book of db.books) {
      if (book.status !== 'published' || book.visibility !== 'public') continue;
      const existing = map.get(book.author.slug);
      const pubBook = toPublicBook(book);
      if (!existing) {
        map.set(book.author.slug, {
          slug: book.author.slug,
          displayName: book.author.displayName,
          bio: book.author.bio,
          contact: pubBook.author.contact,
          books: [pubBook],
        });
      } else {
        existing.books.push(pubBook);
        if (!existing.bio && book.author.bio) existing.bio = book.author.bio;
      }
    }

    const authors = Array.from(map.values())
      .map((a) => ({
        ...a,
        bookCount: a.books.length,
      }))
      .sort((a, b) => b.bookCount - a.bookCount || a.displayName.localeCompare(b.displayName));

    res.json({ authors });
  });

  // Single public author profile
  app.get('/api/publish/authors/:authorSlug', (req, res) => {
    const slug = cleanText(req.params.authorSlug, 60).toLowerCase();
    const db = loadDb();
    const books = db.books
      .filter(
        (b) =>
          b.status === 'published' &&
          b.visibility === 'public' &&
          b.author.slug === slug
      )
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    if (books.length === 0) {
      res.status(404).json({ error: 'Author profile not found.' });
      return;
    }

    const newest = toPublicBook(books[0]);
    res.json({
      author: {
        slug: newest.author.slug,
        displayName: newest.author.displayName,
        bio: newest.author.bio,
        contact: newest.author.contact,
        bookCount: books.length,
        books: books.map(toPublicBook),
      },
    });
  });

  // Publish a new encrypted flipbook edition (no user login required)
  app.post(
    '/api/publish/books',
    rateLimit('publish', 12, 10 * 60_000),
    (req, res) => {
      let pkgFilename = '';
      let coverFilename = '';

      try {
        const body = (req.body && typeof req.body === 'object'
          ? req.body
          : {}) as Record<string, unknown>;

        const title = cleanText(body.title, 120);
        const description = cleanText(body.description, 600);
        const category = cleanText(body.category, 60);
        const language = cleanText(body.language, 40);
        const visibility: 'public' | 'unlisted' =
          body.visibility === 'unlisted' ? 'unlisted' : 'public';

        const tagsRaw = Array.isArray(body.tags) ? body.tags : [];
        const tags = tagsRaw
          .map((t) => cleanText(t, 28))
          .filter(Boolean)
          .slice(0, 8);

        const authorRaw = (body.author && typeof body.author === 'object'
          ? body.author
          : {}) as Record<string, unknown>;
        const displayName = cleanText(authorRaw.displayName, 80);
        const bio = cleanText(authorRaw.bio, 400);

        if (!title || title.length < 2) {
          recordFailedUpload();
          res.status(400).json({ error: 'Book title is required (min 2 characters).' });
          return;
        }
        if (!description || description.length < 10) {
          recordFailedUpload();
          res.status(400).json({ error: 'Short description is required (min 10 characters).' });
          return;
        }
        if (!SAFE_CATEGORIES.has(category)) {
          recordFailedUpload();
          res.status(400).json({ error: 'Please select a valid category.' });
          return;
        }
        if (!SAFE_LANGUAGES.has(language)) {
          recordFailedUpload();
          res.status(400).json({ error: 'Please select a valid language.' });
          return;
        }
        if (!displayName || displayName.length < 2) {
          recordFailedUpload();
          res.status(400).json({ error: 'Author display name is required.' });
          return;
        }

        const parsedCover = parseCoverDataUrl(body.coverDataUrl);
        if (!parsedCover) {
          recordFailedUpload();
          res.status(400).json({
            error: `Cover image must be a valid JPEG, PNG, or WebP under ${Math.round(MAX_COVER_BYTES / (1024 * 1024))} MB.`,
          });
          return;
        }

        const sanitizedPkg = sanitizeEnvelope(body.encryptedPackage);
        if (!sanitizedPkg) {
          recordFailedUpload();
          res.status(400).json({
            error: `Invalid or corrupted encrypted Chithrika package (must be AES-256-GCM v1 under ${Math.round(MAX_PACKAGE_BYTES / (1024 * 1024))} MB with verified SHA-256).`,
          });
          return;
        }

        const db = loadDb();
        const currentUsed = getTotalStorageUsed(db);
        if (currentUsed + sanitizedPkg.envelopeBuf.length > STORAGE_QUOTA_BYTES) {
          recordFailedUpload();
          res.status(507).json({
            error: 'Free-tier storage quota reached. Please contact the platform administrator.',
          });
          return;
        }

        // Generate book ID, high-entropy management token, and recovery code
        const bookId = `bk_${crypto.randomBytes(5).toString('hex')}`;
        const managementToken = `chk_${crypto.randomBytes(28).toString('base64url')}`;
        const recoveryCode = `rec_${crypto.randomBytes(18).toString('base64url')}`;

        pkgFilename = `${bookId}.cpbk`;
        coverFilename = `${bookId}.${parsedCover.ext}`;

        writeFileAtomic(PACKAGES_DIR, pkgFilename, sanitizedPkg.envelopeBuf);
        writeFileAtomic(COVERS_DIR, coverFilename, parsedCover.buffer);

        const now = new Date().toISOString();
        const contact = buildAuthorContact(authorRaw);

        // Optional private contact hash (never stored plaintext when author keeps contact private)
        const privateEmailRaw = cleanText(authorRaw.email, 160);
        const privateContactNoteHash =
          !authorRaw.makeContactPublic && privateEmailRaw
            ? hashSecret(privateEmailRaw)
            : undefined;

        const record: StoredBook = {
          id: bookId,
          title,
          description,
          category,
          language,
          tags,
          visibility,
          status: 'published',
          edition: 1,
          pageCount: sanitizedPkg.pageCount,
          chapterCount: sanitizedPkg.chapterCount,
          encryptedSizeBytes: sanitizedPkg.envelopeBuf.length,
          ciphertextSha256: sanitizedPkg.ciphertextSha256,
          packageVersion: sanitizedPkg.packageVersion,
          packageFilename: pkgFilename,
          coverFilename,
          coverMime: parsedCover.mime,
          settings: sanitizedPkg.settings,
          author: {
            slug: slugifyAuthor(displayName),
            displayName,
            bio: bio || undefined,
            contact,
            privateContactNoteHash,
          },
          managementTokenHash: hashSecret(managementToken),
          recoveryCodeHash: hashSecret(recoveryCode),
          publishedAt: now,
          updatedAt: now,
          readCount: 0,
        };

        db.books.push(record);
        db.stats.totalUploads += 1;
        saveDb(db);

        res.status(201).json({
          bookId,
          edition: record.edition,
          readPath: `/read/${bookId}`,
          detailPath: `/books/${bookId}`,
          managementToken,
          recoveryCode,
          ciphertextSha256: record.ciphertextSha256,
          encryptedSizeBytes: record.encryptedSizeBytes,
          visibility: record.visibility,
          warning:
            'Save your management token and recovery code now. They are stored only as cryptographic hashes and cannot be displayed again.',
        });
      } catch {
        // Prevent orphaned storage files if publishing fails midway
        if (pkgFilename) deleteFileSafe(PACKAGES_DIR, pkgFilename);
        if (coverFilename) deleteFileSafe(COVERS_DIR, coverFilename);
        recordFailedUpload();
        res.status(500).json({ error: 'Publishing failed safely with no leftover files.' });
      }
    }
  );

  // Verify author management token
  app.post(
    '/api/publish/manage/verify',
    rateLimit('manage-verify', 20, 60_000),
    (req, res) => {
      const bookId = cleanText(req.body?.bookId, 64);
      const token = cleanText(req.body?.managementToken, 160);
      if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
        res.status(400).json({ error: 'Book ID and valid management token are required.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book || !verifySecret(token, book.managementTokenHash)) {
        res.status(401).json({ error: 'Invalid book ID or management token.' });
        return;
      }
      res.json({
        book: {
          ...toPublicBook(book),
          privateContactSaved: Boolean(book.author.privateContactNoteHash),
        },
      });
    }
  );

  // Rotate management token using author recovery code
  app.post(
    '/api/publish/manage/recover',
    rateLimit('manage-recover', 8, 10 * 60_000),
    (req, res) => {
      const bookId = cleanText(req.body?.bookId, 64);
      const recoveryCode = cleanText(req.body?.recoveryCode, 160);
      if (!ID_PATTERN.test(bookId) || !recoveryCode || !recoveryCode.startsWith('rec_')) {
        res.status(400).json({ error: 'Book ID and valid recovery code are required.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book || !verifySecret(recoveryCode, book.recoveryCodeHash)) {
        res.status(401).json({ error: 'Invalid book ID or recovery code.' });
        return;
      }
      const nextToken = `chk_${crypto.randomBytes(28).toString('base64url')}`;
      book.managementTokenHash = hashSecret(nextToken);
      book.updatedAt = new Date().toISOString();
      saveDb(db);

      res.json({
        bookId: book.id,
        managementToken: nextToken,
        warning: 'Previous management token has been revoked. Save this new token securely.',
      });
    }
  );

  // Update metadata, visibility, or publish/unpublish status
  app.patch(
    '/api/publish/manage/books/:bookId',
    rateLimit('manage-edit', 30, 60_000),
    (req, res) => {
      const bookId = req.params.bookId;
      const token = extractBearerToken(req);
      if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
        res.status(401).json({ error: 'Missing book ID or valid author management token.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book || !verifySecret(token, book.managementTokenHash)) {
        res.status(401).json({ error: 'Unauthorized management token.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object'
        ? req.body
        : {}) as Record<string, unknown>;

      if (body.title !== undefined) {
        const title = cleanText(body.title, 120);
        if (title.length < 2) {
          res.status(400).json({ error: 'Title must be at least 2 characters.' });
          return;
        }
        book.title = title;
      }
      if (body.description !== undefined) {
        const description = cleanText(body.description, 600);
        if (description.length < 10) {
          res.status(400).json({ error: 'Description must be at least 10 characters.' });
          return;
        }
        book.description = description;
      }
      if (body.category !== undefined) {
        const category = cleanText(body.category, 60);
        if (!SAFE_CATEGORIES.has(category)) {
          res.status(400).json({ error: 'Invalid category.' });
          return;
        }
        book.category = category;
      }
      if (body.language !== undefined) {
        const language = cleanText(body.language, 40);
        if (!SAFE_LANGUAGES.has(language)) {
          res.status(400).json({ error: 'Invalid language.' });
          return;
        }
        book.language = language;
      }
      if (Array.isArray(body.tags)) {
        book.tags = body.tags
          .map((t) => cleanText(t, 28))
          .filter(Boolean)
          .slice(0, 8);
      }
      if (body.visibility === 'public' || body.visibility === 'unlisted') {
        book.visibility = body.visibility;
      }
      if (body.status === 'published' || body.status === 'unpublished') {
        book.status = body.status;
      }
      if (body.author && typeof body.author === 'object') {
        const a = body.author as Record<string, unknown>;
        if (a.bio !== undefined) {
          book.author.bio = cleanText(a.bio, 400) || undefined;
        }
        if (a.makeContactPublic !== undefined) {
          book.author.contact = buildAuthorContact(a);
        }
      }

      book.updatedAt = new Date().toISOString();
      saveDb(db);

      res.json({
        book: {
          ...toPublicBook(book),
          privateContactSaved: Boolean(book.author.privateContactNoteHash),
        },
      });
    }
  );

  // Replace encrypted edition safely (atomic overwrite)
  app.put(
    '/api/publish/manage/books/:bookId/edition',
    rateLimit('manage-edition', 10, 10 * 60_000),
    (req, res) => {
      const bookId = req.params.bookId;
      const token = extractBearerToken(req);
      if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
        res.status(401).json({ error: 'Missing book ID or valid author management token.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book || !verifySecret(token, book.managementTokenHash)) {
        res.status(401).json({ error: 'Unauthorized management token.' });
        return;
      }

      const sanitizedPkg = sanitizeEnvelope(req.body?.encryptedPackage);
      if (!sanitizedPkg) {
        db.stats.failedUploads += 1;
        saveDb(db);
        res.status(400).json({ error: 'Invalid encrypted package.' });
        return;
      }

      const projectedUsed =
        getTotalStorageUsed(db) - book.encryptedSizeBytes + sanitizedPkg.envelopeBuf.length;
      if (projectedUsed > STORAGE_QUOTA_BYTES) {
        db.stats.failedUploads += 1;
        saveDb(db);
        res.status(507).json({ error: 'Storage quota exceeded.' });
        return;
      }

      try {
        writeFileAtomic(PACKAGES_DIR, book.packageFilename, sanitizedPkg.envelopeBuf);
        book.edition += 1;
        book.pageCount = sanitizedPkg.pageCount;
        book.chapterCount = sanitizedPkg.chapterCount;
        book.encryptedSizeBytes = sanitizedPkg.envelopeBuf.length;
        book.ciphertextSha256 = sanitizedPkg.ciphertextSha256;
        book.settings = sanitizedPkg.settings;
        book.updatedAt = new Date().toISOString();
        db.stats.totalUploads += 1;
        saveDb(db);

        res.json({
          book: {
            ...toPublicBook(book),
            privateContactSaved: Boolean(book.author.privateContactNoteHash),
          },
        });
      } catch {
        db.stats.failedUploads += 1;
        saveDb(db);
        res.status(500).json({ error: 'Could not replace edition cleanly.' });
      }
    }
  );

  // Update cover image for an author's own publication
  app.put(
    '/api/publish/manage/books/:bookId/cover',
    rateLimit('manage-cover', 15, 10 * 60_000),
    (req, res) => {
      const bookId = req.params.bookId;
      const token = extractBearerToken(req);
      if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
        res.status(401).json({ error: 'Missing book ID or valid author management token.' });
        return;
      }
      const db = loadDb();
      const book = db.books.find((b) => b.id === bookId);
      if (!book || !verifySecret(token, book.managementTokenHash)) {
        res.status(401).json({ error: 'Unauthorized management token.' });
        return;
      }

      const parsedCover = parseCoverDataUrl(req.body?.coverDataUrl);
      if (!parsedCover) {
        res.status(400).json({
          error: `Cover image must be a valid JPEG, PNG, or WebP under ${Math.round(MAX_COVER_BYTES / (1024 * 1024))} MB.`,
        });
        return;
      }

      const nextCoverFilename = `${book.id}.${parsedCover.ext}`;
      try {
        writeFileAtomic(COVERS_DIR, nextCoverFilename, parsedCover.buffer);
        if (book.coverFilename !== nextCoverFilename) {
          deleteFileSafe(COVERS_DIR, book.coverFilename);
        }
        book.coverFilename = nextCoverFilename;
        book.coverMime = parsedCover.mime;
        book.coverVersion = (book.coverVersion || book.edition || 1) + 1;
        book.updatedAt = new Date().toISOString();
        saveDb(db);

        res.json({
          book: {
            ...toPublicBook(book),
            privateContactSaved: Boolean(book.author.privateContactNoteHash),
          },
        });
      } catch {
        res.status(500).json({ error: 'Could not update cover image.' });
      }
    }
  );

  // Permanently delete book + encrypted package + cover + metadata
  app.delete(
    '/api/publish/manage/books/:bookId',
    rateLimit('manage-delete', 15, 60_000),
    (req, res) => {
      const bookId = req.params.bookId;
      const token = extractBearerToken(req);
      if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
        res.status(401).json({ error: 'Missing book ID or valid author management token.' });
        return;
      }
      const db = loadDb();
      const idx = db.books.findIndex((b) => b.id === bookId);
      if (idx === -1 || !verifySecret(token, db.books[idx].managementTokenHash)) {
        res.status(401).json({ error: 'Unauthorized management token.' });
        return;
      }

      const [removed] = db.books.splice(idx, 1);
      deleteFileSafe(PACKAGES_DIR, removed.packageFilename);
      deleteFileSafe(COVERS_DIR, removed.coverFilename);
      saveDb(db);

      res.json({ deleted: true, bookId: removed.id });
    }
  );

  // Catch unknown /api routes with JSON 404 (Phase 2 admin routes deferred)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev or serve built static files in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chithrika server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
