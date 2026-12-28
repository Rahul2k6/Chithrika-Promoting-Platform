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
    paperTone: 'obsidian' | 'warm-ink' | 'parchment' | 'ivory' | 'coffee';
    aspectRatio: '3:4' | '4:5' | '2:3' | '16:10';
    direction: 'ltr' | 'rtl';
    showPageNumbers: boolean;
  };
  ownerId?: string;
  isPrivate?: boolean;
  shareToken?: string | null;
  contentFormat?: 'plain-json' | 'cpbk-v1';
  subtitle?: string;
  endNote?: string;
  pricingMode?: 'free' | 'paid';
  priceCents?: number;
  currency?: string;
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

interface AuthorAccount {
  id: string;
  email: string;
  displayName: string;
  bio?: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface AuthorSession {
  tokenHash: string;
  accountId: string;
  expiresAt: number;
}

interface BookViewerEntry {
  bookId: string;
  ipHash: string;
  viewCount: number;
  firstViewedAt: string;
  lastViewedAt: string;
}

interface BookPageViewEntry {
  bookId: string;
  ipHash: string;
  pageIndex: number;
  viewCount: number;
  lastViewedAt: string;
}

interface StoreDb {
  version: 1;
  books: StoredBook[];
  accounts?: AuthorAccount[];
  sessions?: AuthorSession[];
  viewers?: BookViewerEntry[];
  pageViews?: BookPageViewEntry[];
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
    accounts: [],
    sessions: [],
    viewers: [],
    pageViews: [],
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
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      viewers: Array.isArray(parsed.viewers) ? parsed.viewers : [],
      pageViews: Array.isArray(parsed.pageViews) ? parsed.pageViews : [],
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

const SAFE_PAPER_TONES = new Set(['obsidian', 'warm-ink', 'parchment', 'ivory', 'coffee']);
const SHARE_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{20,96}$/;
const AUTHOR_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePaperTone(raw: unknown): StoredBook['settings']['paperTone'] {
  const val = cleanText(raw, 24).toLowerCase();
  return SAFE_PAPER_TONES.has(val) ? (val as StoredBook['settings']['paperTone']) : 'ivory';
}

function hashViewerIpLocal(bookId: string, ip: string): string {
  const salt = process.env.ANALYTICS_SALT || 'chithrika-viewer-salt-v1';
  return crypto.createHash('sha256').update(`${bookId}|${ip || 'unknown'}|${salt}`).digest('hex');
}

function getBookAnalyticsLocal(db: StoreDb, bookId: string) {
  const viewers = (db.viewers || []).filter((v) => v.bookId === bookId);
  const pages = (db.pageViews || []).filter((p) => p.bookId === bookId);
  const uniqueViewers = viewers.length;
  const totalViews = viewers.reduce((acc, v) => acc + v.viewCount, 0);
  const uniquePagesSeen = pages.length;
  const totalPagesViewed = pages.reduce((acc, p) => acc + p.viewCount, 0);
  const avgPagesPerViewer =
    uniqueViewers > 0 ? Number((uniquePagesSeen / uniqueViewers).toFixed(1)) : 0;
  let lastViewedAt: string | null = null;
  for (const v of viewers) {
    if (!lastViewedAt || Date.parse(v.lastViewedAt) > Date.parse(lastViewedAt)) {
      lastViewedAt = v.lastViewedAt;
    }
  }
  return {
    bookId,
    uniqueViewers,
    totalViews,
    totalPagesViewed,
    uniquePagesSeen,
    avgPagesPerViewer,
    lastViewedAt,
  };
}

function getAuthenticatedAuthorLocal(db: StoreDb, req: Request): AuthorAccount | null {
  const token = extractBearerToken(req);
  if (!token || !token.startsWith('aut_')) return null;
  const tokenHash = hashSessionToken(token);
  const sessions = db.sessions || [];
  const session = sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    db.sessions = sessions.filter((s) => s.tokenHash !== tokenHash);
    saveDb(db);
    return null;
  }
  return (db.accounts || []).find((a) => a.id === session.accountId) || null;
}

function buildShareUrlLocal(req: Request, bookId: string, isPrivate: boolean, shareToken?: string | null): string {
  const proto = req.header('x-forwarded-proto') || req.protocol || 'http';
  const host = req.header('host') || `localhost:${PORT}`;
  const base = (process.env.PUBLIC_ORIGIN || `${proto}://${host}`).replace(/\/+$/, '');
  if (isPrivate && shareToken) {
    return `${base}/read/private?token=${encodeURIComponent(shareToken)}`;
  }
  return `${base}/read/${encodeURIComponent(bookId)}`;
}

function sanitizeSimpleContentLocal(
  raw: unknown,
  meta: { title: string; subtitle: string; authorName: string; language: string; category: string; endNote: string; paperTone: StoredBook['settings']['paperTone'] }
) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawChapters = Array.isArray(obj.chapters) ? obj.chapters : [];
  const rawPages = Array.isArray(obj.pages) ? obj.pages : [];

  const chapters: Array<{ id: string; title: string; startPageIndex: number }> = [];
  const pages: Array<{
    id: string;
    chapterTitle?: string;
    heading?: string;
    body: string;
    imageDataUrl?: string;
    imageCaption?: string;
    order: number;
  }> = [];

  if (rawPages.length > 0) {
    for (let i = 0; i < Math.min(rawPages.length, 2000); i += 1) {
      const p = rawPages[i] as Record<string, unknown>;
      if (!p || typeof p !== 'object') continue;
      const img =
        typeof p.imageDataUrl === 'string' &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.imageDataUrl)
          ? p.imageDataUrl
          : undefined;
      pages.push({
        id: cleanText(p.id, 40) || `p_${i + 1}`,
        chapterTitle: cleanText(p.chapterTitle, 140) || undefined,
        heading: cleanText(p.heading, 160) || undefined,
        body: typeof p.body === 'string' ? p.body.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 12000) : '',
        imageDataUrl: img,
        imageCaption: cleanText(p.imageCaption, 180) || undefined,
        order: i,
      });
    }
    for (let i = 0; i < Math.min(rawChapters.length, 300); i += 1) {
      const c = rawChapters[i] as Record<string, unknown>;
      if (!c || typeof c !== 'object') continue;
      chapters.push({
        id: cleanText(c.id, 40) || `ch_${i + 1}`,
        title: cleanText(c.title, 140) || `Chapter ${i + 1}`,
        startPageIndex: Math.max(0, Math.min(Math.max(0, pages.length - 1), Math.floor(Number(c.startPageIndex) || 0))),
      });
    }
  } else if (rawChapters.length > 0) {
    let order = 0;
    for (let i = 0; i < Math.min(rawChapters.length, 300); i += 1) {
      const c = rawChapters[i] as Record<string, unknown>;
      if (!c || typeof c !== 'object') continue;
      const chTitle = cleanText(c.title, 140) || `Chapter ${i + 1}`;
      chapters.push({ id: cleanText(c.id, 40) || `ch_${i + 1}`, title: chTitle, startPageIndex: order });
      const bodyRaw = typeof c.body === 'string' ? c.body.trim() : '';
      const words = bodyRaw ? bodyRaw.split(/\s+/) : [];
      const chunks: string[] = [];
      let current = '';
      for (const w of words) {
        if (current.length + w.length + 1 > 1550 && current) {
          chunks.push(current);
          current = w;
        } else {
          current = current ? `${current} ${w}` : w;
        }
      }
      if (current) chunks.push(current);
      if (chunks.length === 0) chunks.push('');
      for (let k = 0; k < chunks.length && order < 2000; k += 1) {
        pages.push({
          id: `p_${order + 1}`,
          chapterTitle: k === 0 ? chTitle : undefined,
          body: chunks[k],
          order,
        });
        order += 1;
      }
      const imgs = Array.isArray(c.images) ? c.images : [];
      for (let j = 0; j < Math.min(imgs.length, 30) && order < 2000; j += 1) {
        const im = imgs[j] as Record<string, unknown>;
        const dataUrl =
          im && typeof im.dataUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(im.dataUrl)
            ? im.dataUrl
            : '';
        if (!dataUrl) continue;
        pages.push({
          id: `p_${order + 1}`,
          chapterTitle: chTitle,
          body: '',
          imageDataUrl: dataUrl,
          imageCaption: cleanText(im.name, 160) || chTitle,
          order,
        });
        order += 1;
      }
    }
    if (meta.endNote && order < 2000) {
      pages.push({ id: `p_${order + 1}`, heading: meta.endNote, body: meta.title, order });
    }
  }

  if (pages.length === 0) {
    pages.push({ id: 'p_1', heading: meta.title, body: '', order: 0 });
  }

  const rawSettings = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<string, unknown>;
  const settings: StoredBook['settings'] = {
    layout: rawSettings.layout === 'single' ? 'single' : 'spread',
    paperTone: normalizePaperTone(rawSettings.paperTone || meta.paperTone),
    aspectRatio:
      rawSettings.aspectRatio === '4:5' || rawSettings.aspectRatio === '2:3' || rawSettings.aspectRatio === '16:10'
        ? rawSettings.aspectRatio
        : '3:4',
    direction: rawSettings.direction === 'rtl' ? 'rtl' : 'ltr',
    showPageNumbers: rawSettings.showPageNumbers !== false,
  };

  return {
    payload: {
      format: 'chithrika-flipbook-payload',
      schemaVersion: 1,
      title: meta.title,
      subtitle: meta.subtitle || undefined,
      authorName: meta.authorName,
      language: meta.language,
      category: meta.category,
      endNote: meta.endNote || undefined,
      chapters,
      pages,
      settings,
      createdAt: new Date().toISOString(),
    },
    pageCount: pages.length,
    chapterCount: chapters.length,
    settings,
    editableChapters: Array.isArray(obj.editableChapters)
      ? obj.editableChapters
      : rawChapters.map((ch, idx) => {
          const c = (ch && typeof ch === 'object' ? ch : {}) as Record<string, unknown>;
          return {
            id: cleanText(c.id, 40) || `ch_${idx + 1}`,
            title: cleanText(c.title, 140) || `Chapter ${idx + 1}`,
            body: typeof c.body === 'string' ? c.body : '',
            images: Array.isArray(c.images) ? c.images : [],
          };
        }),
  };
}

function toPublicBook(book: StoredBook, analytics?: ReturnType<typeof getBookAnalyticsLocal>) {
  const { contact } = book.author;
  const paperTheme = normalizePaperTone(book.settings?.paperTone);
  return {
    id: book.id,
    title: book.title,
    subtitle: book.subtitle || undefined,
    description: book.description,
    endNote: book.endNote || undefined,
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
    paperTheme,
    contentFormat: book.contentFormat || 'cpbk-v1',
    pricingMode: book.pricingMode || 'free',
    priceCents: book.priceCents || 0,
    currency: book.currency || 'INR',
    coverUrl: `/api/publish/books/${encodeURIComponent(book.id)}/cover?v=${book.coverVersion || book.edition}`,
    settings: { ...book.settings, paperTone: paperTheme },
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
    ...(analytics ? { analytics } : {}),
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
      .map((b) => toPublicBook(b));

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
      .map((b) => toPublicBook(b));

    if (sort === 'popular') {
      filtered.sort((a, b) => b.readCount - a.readCount || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } else if (sort === 'title') {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      filtered.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    }

    res.json({ books: filtered, total: filtered.length });
  });

  // Public single book metadata (allows unlisted direct links via token; blocks unpublished)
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
    const owner = getAuthenticatedAuthorLocal(db, req);
    const isOwner = Boolean(owner && book.ownerId && owner.id === book.ownerId);
    if (book.status !== 'published' && !isOwner) {
      res.status(403).json({ error: 'This publication is currently unpublished.' });
      return;
    }
    const isPrivate = Boolean(book.isPrivate || book.visibility !== 'public');
    const providedToken = cleanText(req.query.token, 96);
    const tokenOk = Boolean(book.shareToken && providedToken && timingSafeCompareStrings(providedToken, book.shareToken));
    if (isPrivate && !isOwner && !tokenOk && book.contentFormat === 'plain-json') {
      res.status(403).json({ error: 'This book requires a valid private share link.' });
      return;
    }
    const analytics = getBookAnalyticsLocal(db, bookId);
    res.json({ book: toPublicBook(book, analytics) });
  });

  // Author account auth for Novel Desk
  app.post('/api/publish/auth/register', rateLimit('auth-register', 12, 10 * 60_000), (req, res) => {
    const email = cleanText(req.body?.email, 160).toLowerCase();
    const displayName = cleanText(req.body?.displayName, 80);
    const bio = cleanText(req.body?.bio, 400);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!SIMPLE_EMAIL_PATTERN.test(email) || displayName.length < 2 || password.length < 6) {
      res.status(400).json({ error: 'Enter a valid email, name (2+ chars), and password (6+ chars).' });
      return;
    }
    const db = loadDb();
    db.accounts = db.accounts || [];
    db.sessions = db.sessions || [];
    if (db.accounts.some((a) => a.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const now = new Date().toISOString();
    const account: AuthorAccount = {
      id: `acc_${crypto.randomBytes(6).toString('hex')}`,
      email,
      displayName,
      bio: bio || undefined,
      passwordHash: hashSecret(password),
      createdAt: now,
      updatedAt: now,
    };
    const token = `aut_${crypto.randomBytes(32).toString('base64url')}`;
    db.accounts.push(account);
    db.sessions.push({
      tokenHash: hashSessionToken(token),
      accountId: account.id,
      expiresAt: Date.now() + AUTHOR_SESSION_TTL_MS,
    });
    saveDb(db);
    res.status(201).json({
      token,
      account: { id: account.id, email: account.email, displayName: account.displayName, bio: account.bio },
    });
  });

  app.post('/api/publish/auth/login', rateLimit('auth-login', 20, 5 * 60_000), (req, res) => {
    const email = cleanText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!SIMPLE_EMAIL_PATTERN.test(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const db = loadDb();
    const account = (db.accounts || []).find((a) => a.email === email);
    if (!account || !verifySecret(password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    db.sessions = db.sessions || [];
    const token = `aut_${crypto.randomBytes(32).toString('base64url')}`;
    db.sessions.push({
      tokenHash: hashSessionToken(token),
      accountId: account.id,
      expiresAt: Date.now() + AUTHOR_SESSION_TTL_MS,
    });
    saveDb(db);
    res.json({
      token,
      account: { id: account.id, email: account.email, displayName: account.displayName, bio: account.bio },
    });
  });

  app.post('/api/publish/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token && token.startsWith('aut_')) {
      const db = loadDb();
      const tokenHash = hashSessionToken(token);
      db.sessions = (db.sessions || []).filter((s) => s.tokenHash !== tokenHash);
      saveDb(db);
    }
    res.json({ loggedOut: true });
  });

  app.get('/api/publish/auth/me', (req, res) => {
    const db = loadDb();
    const account = getAuthenticatedAuthorLocal(db, req);
    if (!account) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    res.json({
      account: { id: account.id, email: account.email, displayName: account.displayName, bio: account.bio },
    });
  });

  // Direct private link reader — NO decrypt key required
  app.get('/api/publish/private/:token', rateLimit('private-read', 90, 60_000), (req, res) => {
    const shareToken = cleanText(req.params.token, 96);
    if (!SHARE_TOKEN_PATTERN.test(shareToken)) {
      res.status(400).json({ error: 'Invalid private share link.' });
      return;
    }
    const db = loadDb();
    const book = db.books.find(
      (b) => b.isPrivate && b.shareToken && timingSafeCompareStrings(b.shareToken, shareToken)
    );
    if (!book) {
      res.status(404).json({ error: 'This private link is invalid or has been revoked.' });
      return;
    }
    if (book.status !== 'published') {
      res.status(403).json({ error: 'This book is currently unavailable.' });
      return;
    }
    try {
      const pkgPath = resolveSafeChild(PACKAGES_DIR, book.packageFilename);
      if (!fs.existsSync(pkgPath)) {
        res.status(404).json({ error: 'Book content is unavailable.' });
        return;
      }
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const analytics = getBookAnalyticsLocal(db, book.id);
      const isPlain = book.contentFormat !== 'cpbk-v1' && parsed?.format !== 'chithrika-cpbk';
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Robots-Tag', 'noindex, noarchive');
      res.json({
        book: toPublicBook(book, analytics),
        content: isPlain ? parsed : null,
        envelope: isPlain ? null : parsed,
        analytics,
      });
    } catch {
      res.status(500).json({ error: 'Could not read private book.' });
    }
  });

  // Direct book content endpoint
  app.get('/api/publish/books/:bookId/content', rateLimit('read-content', 120, 60_000), (req, res) => {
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
    const owner = getAuthenticatedAuthorLocal(db, req);
    const isOwner = Boolean(owner && book.ownerId && owner.id === book.ownerId);
    if (book.status !== 'published' && !isOwner) {
      res.status(403).json({ error: 'Reading access is closed for this unpublished book.' });
      return;
    }
    const isPrivate = Boolean(book.isPrivate);
    const providedToken = cleanText(req.query.token, 96);
    const tokenOk = Boolean(book.shareToken && providedToken && timingSafeCompareStrings(providedToken, book.shareToken));
    if (isPrivate && !isOwner && !tokenOk) {
      res.status(403).json({ error: 'A valid private link is required to read this book.' });
      return;
    }
    try {
      const pkgPath = resolveSafeChild(PACKAGES_DIR, book.packageFilename);
      if (!fs.existsSync(pkgPath)) {
        res.status(404).json({ error: 'Book content is unavailable.' });
        return;
      }
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const analytics = getBookAnalyticsLocal(db, bookId);
      const isPlain = book.contentFormat !== 'cpbk-v1' && parsed?.format !== 'chithrika-cpbk';
      res.setHeader('Cache-Control', 'private, no-store');
      if (isPrivate) res.setHeader('X-Robots-Tag', 'noindex, noarchive');
      res.json({
        book: toPublicBook(book, analytics),
        content: isPlain ? parsed : null,
        envelope: isPlain ? null : parsed,
        analytics,
      });
    } catch {
      res.status(500).json({ error: 'Failed to retrieve book content.' });
    }
  });

  // Public + owner IP-hashed analytics
  app.get('/api/publish/books/:bookId/analytics', (req, res) => {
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
    const owner = getAuthenticatedAuthorLocal(db, req);
    const isOwner = Boolean(owner && book.ownerId && owner.id === book.ownerId);
    const providedToken = cleanText(req.query.token, 96);
    const tokenOk = Boolean(book.shareToken && providedToken && timingSafeCompareStrings(providedToken, book.shareToken));
    if (book.isPrivate && !isOwner && !tokenOk) {
      res.status(403).json({ error: 'Analytics are private for this book.' });
      return;
    }
    res.json({ analytics: getBookAnalyticsLocal(db, bookId) });
  });

  app.post('/api/publish/books/:bookId/track', rateLimit('track', 180, 60_000), (req, res) => {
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
    const owner = getAuthenticatedAuthorLocal(db, req);
    const isOwner = Boolean(owner && book.ownerId && owner.id === book.ownerId);
    const bodyToken = cleanText(req.body?.token, 96);
    const tokenOk = Boolean(book.shareToken && bodyToken && timingSafeCompareStrings(bodyToken, book.shareToken));
    if (book.isPrivate && !isOwner && !tokenOk) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }

    const event = req.body?.event === 'page' ? 'page' : 'view';
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const ipHash = hashViewerIpLocal(bookId, ip);
    const now = new Date().toISOString();
    db.viewers = db.viewers || [];
    db.pageViews = db.pageViews || [];

    let viewer = db.viewers.find((v) => v.bookId === bookId && v.ipHash === ipHash);
    if (!viewer) {
      viewer = { bookId, ipHash, viewCount: 0, firstViewedAt: now, lastViewedAt: now };
      db.viewers.push(viewer);
    }
    if (event === 'view') {
      viewer.viewCount += 1;
      viewer.lastViewedAt = now;
      book.readCount += 1;
      db.stats.totalReadRequests += 1;
    } else {
      viewer.lastViewedAt = now;
      if (viewer.viewCount === 0) viewer.viewCount = 1;
      const pageIndex = Math.max(0, Math.min(2000, Math.floor(Number(req.body?.pageIndex) || 0)));
      let pv = db.pageViews.find((p) => p.bookId === bookId && p.ipHash === ipHash && p.pageIndex === pageIndex);
      if (!pv) {
        pv = { bookId, ipHash, pageIndex, viewCount: 0, lastViewedAt: now };
        db.pageViews.push(pv);
      }
      pv.viewCount += 1;
      pv.lastViewedAt = now;
    }
    saveDb(db);
    res.json({ analytics: getBookAnalyticsLocal(db, bookId) });
  });

  // Owner Novel Desk endpoints
  app.get('/api/publish/my-books', (req, res) => {
    const db = loadDb();
    const account = getAuthenticatedAuthorLocal(db, req);
    if (!account) {
      res.status(401).json({ error: 'Author sign-in required.' });
      return;
    }
    const mine = db.books
      .filter((b) => b.ownerId === account.id)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map((b) => {
        const analytics = getBookAnalyticsLocal(db, b.id);
        const isPrivate = Boolean(b.isPrivate);
        return {
          ...toPublicBook(b, analytics),
          isPrivate,
          shareToken: isPrivate ? b.shareToken || null : null,
          readUrl: buildShareUrlLocal(req, b.id, isPrivate, b.shareToken),
          analytics,
        };
      });
    res.json({ books: mine, total: mine.length });
  });

  app.get('/api/publish/my-books/:bookId', (req, res) => {
    const db = loadDb();
    const account = getAuthenticatedAuthorLocal(db, req);
    if (!account) {
      res.status(401).json({ error: 'Author sign-in required.' });
      return;
    }
    const book = db.books.find((b) => b.id === req.params.bookId && b.ownerId === account.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found in your Novel Desk.' });
      return;
    }
    let chapters: unknown[] = [];
    try {
      const pkgPath = resolveSafeChild(PACKAGES_DIR, book.packageFilename);
      if (fs.existsSync(pkgPath)) {
        const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as Record<string, unknown>;
        if (Array.isArray(parsed.editableChapters)) chapters = parsed.editableChapters;
      }
    } catch {
      chapters = [];
    }
    const analytics = getBookAnalyticsLocal(db, book.id);
    const isPrivate = Boolean(book.isPrivate);
    res.json({
      book: {
        ...toPublicBook(book, analytics),
        isPrivate,
        shareToken: isPrivate ? book.shareToken || null : null,
        readUrl: buildShareUrlLocal(req, book.id, isPrivate, book.shareToken),
        analytics,
        chapters,
      },
    });
  });

  app.patch('/api/publish/my-books/:bookId', (req, res) => {
    const db = loadDb();
    const account = getAuthenticatedAuthorLocal(db, req);
    if (!account) {
      res.status(401).json({ error: 'Author sign-in required.' });
      return;
    }
    const book = db.books.find((b) => b.id === req.params.bookId && b.ownerId === account.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found in your Novel Desk.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (body.title !== undefined) {
      const t = cleanText(body.title, 120);
      if (t.length < 2) {
        res.status(400).json({ error: 'Valid title is required.' });
        return;
      }
      book.title = t;
    }
    if (body.description !== undefined) book.description = cleanText(body.description, 600);
    if (body.subtitle !== undefined) book.subtitle = cleanText(body.subtitle, 160);
    if (body.endNote !== undefined) book.endNote = cleanText(body.endNote, 120);
    if (body.category !== undefined && SAFE_CATEGORIES.has(cleanText(body.category, 60))) {
      book.category = cleanText(body.category, 60);
    }
    if (body.language !== undefined && SAFE_LANGUAGES.has(cleanText(body.language, 40))) {
      book.language = cleanText(body.language, 40);
    }
    if (body.paperTheme !== undefined) {
      book.settings.paperTone = normalizePaperTone(body.paperTheme);
    }
    if (body.status === 'published' || body.status === 'unpublished') {
      book.status = body.status;
    }
    let isPrivate = Boolean(book.isPrivate);
    if (body.visibility === 'private' || body.visibility === 'unlisted') isPrivate = true;
    if (body.visibility === 'public') isPrivate = false;
    if (typeof body.isPrivate === 'boolean') isPrivate = body.isPrivate;
    book.isPrivate = isPrivate;
    book.visibility = isPrivate ? 'unlisted' : 'public';
    if (isPrivate && (!book.shareToken || body.regenerateShareToken === true)) {
      book.shareToken = crypto.randomBytes(24).toString('base64url');
    } else if (!isPrivate) {
      book.shareToken = null;
    }
    if (body.coverDataUrl) {
      const cover = parseCoverDataUrl(body.coverDataUrl);
      if (cover) {
        const nextCoverFilename = `${book.id}.${cover.ext}`;
        writeFileAtomic(COVERS_DIR, nextCoverFilename, cover.buffer);
        if (book.coverFilename !== nextCoverFilename) deleteFileSafe(COVERS_DIR, book.coverFilename);
        book.coverFilename = nextCoverFilename;
        book.coverMime = cover.mime;
        book.coverVersion = (book.coverVersion || 1) + 1;
      }
    }
    if (body.content && typeof body.content === 'object') {
      const built = sanitizeSimpleContentLocal(body.content, {
        title: book.title,
        subtitle: book.subtitle || '',
        authorName: book.author.displayName,
        language: book.language,
        category: book.category,
        endNote: book.endNote || 'THE END',
        paperTone: book.settings.paperTone,
      });
      if (built) {
        const buf = Buffer.from(JSON.stringify({ ...built.payload, editableChapters: built.editableChapters }), 'utf-8');
        writeFileAtomic(PACKAGES_DIR, book.packageFilename, buf);
        book.pageCount = built.pageCount;
        book.chapterCount = built.chapterCount;
        book.encryptedSizeBytes = buf.length;
        book.ciphertextSha256 = crypto.createHash('sha256').update(buf).digest('hex');
        book.settings = built.settings;
        book.edition += 1;
        book.contentFormat = 'plain-json';
      }
    }
    book.updatedAt = new Date().toISOString();
    saveDb(db);
    const analytics = getBookAnalyticsLocal(db, book.id);
    res.json({
      book: {
        ...toPublicBook(book, analytics),
        isPrivate,
        shareToken: isPrivate ? book.shareToken || null : null,
        readUrl: buildShareUrlLocal(req, book.id, isPrivate, book.shareToken),
        analytics,
      },
    });
  });

  app.delete('/api/publish/my-books/:bookId', (req, res) => {
    const db = loadDb();
    const account = getAuthenticatedAuthorLocal(db, req);
    if (!account) {
      res.status(401).json({ error: 'Author sign-in required.' });
      return;
    }
    const idx = db.books.findIndex((b) => b.id === req.params.bookId && b.ownerId === account.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Book not found in your Novel Desk.' });
      return;
    }
    const [removed] = db.books.splice(idx, 1);
    deleteFileSafe(PACKAGES_DIR, removed.packageFilename);
    deleteFileSafe(COVERS_DIR, removed.coverFilename);
    db.viewers = (db.viewers || []).filter((v) => v.bookId !== removed.id);
    db.pageViews = (db.pageViews || []).filter((p) => p.bookId !== removed.id);
    saveDb(db);
    res.json({ deleted: true, bookId: removed.id });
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
        books: books.map((b) => toPublicBook(b)),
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
        const subtitle = cleanText(body.subtitle, 160);
        const description = cleanText(body.description, 600);
        const endNote = cleanText(body.endNote, 120) || 'THE END';
        const category = cleanText(body.category, 60);
        const language = cleanText(body.language, 40);
        const isPrivate =
          body.visibility === 'private' || body.visibility === 'unlisted' || body.isPrivate === true;
        const visibility: 'public' | 'unlisted' = isPrivate ? 'unlisted' : 'public';
        const paperTheme = normalizePaperTone(
          body.paperTheme || (body.content as Record<string, unknown> | undefined)?.paperTone
        );
        const status: 'published' | 'unpublished' =
          body.status === 'unpublished' ? 'unpublished' : 'published';

        const tagsRaw = Array.isArray(body.tags) ? body.tags : [];
        const tags = tagsRaw
          .map((t) => cleanText(t, 28))
          .filter(Boolean)
          .slice(0, 8);

        const db = loadDb();
        const ownerAccount = getAuthenticatedAuthorLocal(db, req);

        const authorRaw = (body.author && typeof body.author === 'object'
          ? body.author
          : {}) as Record<string, unknown>;
        const displayName = cleanText(authorRaw.displayName, 80) || ownerAccount?.displayName || '';
        const bio = cleanText(authorRaw.bio, 400) || ownerAccount?.bio || '';

        if (!title || title.length < 2) {
          recordFailedUpload();
          res.status(400).json({ error: 'Book title is required (min 2 characters).' });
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

        const isLegacyEncrypted = Boolean(body.encryptedPackage && !body.content);
        let storedBuf: Buffer;
        let pageCount = 1;
        let chapterCount = 1;
        let ciphertextSha256 = '';
        let settings: StoredBook['settings'];
        let contentFormat: 'plain-json' | 'cpbk-v1' = 'plain-json';

        if (isLegacyEncrypted) {
          const sanitizedPkg = sanitizeEnvelope(body.encryptedPackage);
          if (!sanitizedPkg) {
            recordFailedUpload();
            res.status(400).json({ error: 'Invalid or corrupted encrypted package.' });
            return;
          }
          storedBuf = sanitizedPkg.envelopeBuf;
          pageCount = sanitizedPkg.pageCount;
          chapterCount = sanitizedPkg.chapterCount;
          ciphertextSha256 = sanitizedPkg.ciphertextSha256;
          settings = sanitizedPkg.settings;
          contentFormat = 'cpbk-v1';
        } else {
          const built = sanitizeSimpleContentLocal(body.content || { chapters: body.chapters || [] }, {
            title,
            subtitle,
            authorName: displayName,
            language,
            category,
            endNote,
            paperTone: paperTheme,
          });
          if (!built) {
            recordFailedUpload();
            res.status(400).json({ error: 'Book content is required.' });
            return;
          }
          storedBuf = Buffer.from(
            JSON.stringify({ ...built.payload, editableChapters: built.editableChapters }),
            'utf-8'
          );
          if (storedBuf.length > MAX_PACKAGE_BYTES) {
            recordFailedUpload();
            res.status(413).json({ error: 'Book content exceeds configured size limit.' });
            return;
          }
          pageCount = built.pageCount;
          chapterCount = built.chapterCount;
          ciphertextSha256 = crypto.createHash('sha256').update(storedBuf).digest('hex');
          settings = built.settings;
        }

        const currentUsed = getTotalStorageUsed(db);
        if (currentUsed + storedBuf.length > STORAGE_QUOTA_BYTES) {
          recordFailedUpload();
          res.status(507).json({
            error: 'Free-tier storage quota reached. Please contact the platform administrator.',
          });
          return;
        }

        const bookId = `bk_${crypto.randomBytes(5).toString('hex')}`;
        const managementToken = `chk_${crypto.randomBytes(28).toString('base64url')}`;
        const recoveryCode = `rec_${crypto.randomBytes(18).toString('base64url')}`;
        const shareToken = isPrivate ? crypto.randomBytes(24).toString('base64url') : null;

        pkgFilename = contentFormat === 'cpbk-v1' ? `${bookId}.cpbk` : `${bookId}.json`;
        coverFilename = `${bookId}.${parsedCover.ext}`;

        writeFileAtomic(PACKAGES_DIR, pkgFilename, storedBuf);
        writeFileAtomic(COVERS_DIR, coverFilename, parsedCover.buffer);

        const now = new Date().toISOString();
        const contact = buildAuthorContact(authorRaw);
        const privateEmailRaw = cleanText(authorRaw.email, 160);
        const privateContactNoteHash =
          !authorRaw.makeContactPublic && privateEmailRaw
            ? hashSecret(privateEmailRaw)
            : undefined;

        const record: StoredBook = {
          id: bookId,
          title,
          subtitle: subtitle || undefined,
          description: description || '',
          endNote,
          category,
          language,
          tags,
          visibility,
          status,
          edition: 1,
          coverVersion: 1,
          pageCount,
          chapterCount,
          encryptedSizeBytes: storedBuf.length,
          ciphertextSha256,
          packageVersion: 1,
          packageFilename: pkgFilename,
          coverFilename,
          coverMime: parsedCover.mime,
          settings,
          ownerId: ownerAccount?.id,
          isPrivate,
          shareToken,
          contentFormat,
          pricingMode: 'free',
          priceCents: 0,
          currency: 'INR',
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

        const readPath =
          isPrivate && shareToken
            ? `/read/private?token=${encodeURIComponent(shareToken)}`
            : `/read/${bookId}`;

        res.status(201).json({
          bookId,
          edition: record.edition,
          readPath,
          readUrl: buildShareUrlLocal(req, bookId, isPrivate, shareToken),
          detailPath: `/books/${bookId}`,
          isPrivate,
          shareToken,
          visibility: isPrivate ? 'private' : 'public',
          status: record.status,
          paperTheme,
          contentFormat,
          encryptedSizeBytes: record.encryptedSizeBytes,
          ciphertextSha256: record.ciphertextSha256,
          managementToken,
          recoveryCode,
        });
      } catch {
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
