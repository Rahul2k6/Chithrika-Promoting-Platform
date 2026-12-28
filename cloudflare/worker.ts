/**
 * Chithrika Publish — Phase 1 Cloudflare Worker API (chithrika-api)
 * URL: https://chithrika-api.vidhviit-api-2027.workers.dev
 *
 * Native bindings:
 * - BOOKS: Private Cloudflare R2 bucket ("chithrika")
 * - DB:    Cloudflare D1 database ("chithrika-db")
 *
 * Phase 1 scope (public website ONLY — https://chithrika.netlify.app):
 * - Author publishing without mandatory accounts
 * - Client-side AES-256-GCM encrypted .cpbk v1 uploads & integrity verification
 * - Private R2 storage for packages and covers (no S3 keys on client)
 * - Book discovery, real-metric Popular Discoveries, Featured Novels/Authors
 * - Search, category, language, and sort filters
 * - Individual book details, author profiles, and reader package streaming
 * - Author management auth (chk_ / rec_ hashed with PBKDF2-SHA256)
 * - Editing metadata, updating covers, replacing packages, unpublishing, deletion
 *
 * Phase 2 (deferred — separate admin portal project) will add administrator
 * authentication, moderation, and monitoring using ADMIN_PASSCODE Worker secret.
 * No admin portal routes or credentials are exposed in Phase 1.
 */

interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface Env {
  BOOKS: R2BucketLike;
  DB: D1DatabaseLike;
  PUBLIC_ORIGIN?: string;
  ADMIN_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  ADMIN_PASSCODE?: string;
  MAX_PACKAGE_BYTES?: string;
  MAX_COVER_BYTES?: string;
  STORAGE_QUOTA_BYTES?: string;
  ANALYTICS_SALT?: string;
}

const DEFAULT_PUBLIC_ORIGIN = 'https://chithrika.netlify.app';
const SAFE_PAPER_TONES = new Set(['obsidian', 'warm-ink', 'parchment', 'ivory', 'coffee']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AUTHOR_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SHARE_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{16,80}$/;

let extensionTablesReady = false;
const DEFAULT_MAX_PACKAGE_BYTES = 52_428_800; // 50 MB
const DEFAULT_MAX_COVER_BYTES = 5_242_880; // 5 MB
const DEFAULT_STORAGE_QUOTA_BYTES = 10_737_418_240; // 10 GB

const ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/i;
const PBKDF2_ITERATIONS = 100_000;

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

const NOVEL_CATEGORIES = new Set([
  'Visual Novel',
  'Fiction',
  'Short Story',
  'Screenplay',
  'Storyboard Book',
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

// Lightweight per-isolate sliding-window rate limiter (pair with Cloudflare WAF rules in prod)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(bucket: string, ip: string, maxRequests: number, windowMs: number): boolean {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) return false;
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function getCorsHeaders(
  request: Request,
  env: Env
): { headers: Record<string, string>; originAllowed: boolean } {
  const allowedSet = new Set<string>();
  const addOrigins = (raw?: string) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) allowedSet.add(normalized);
    }
  };
  addOrigins(env.PUBLIC_ORIGIN || DEFAULT_PUBLIC_ORIGIN);
  addOrigins(env.ADMIN_ORIGIN);
  addOrigins(env.ALLOWED_ORIGINS);

  const origin = normalizeOrigin(request.headers.get('Origin') || '');

  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Expose-Headers': 'X-Chithrika-Integrity',
    Vary: 'Origin',
  };

  // Non-browser clients (e.g. Chithrika Flutter Android app) omit Origin.
  if (!origin) {
    return { headers, originAllowed: true };
  }

  const allowed = allowedSet.has(origin);
  if (allowed) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return { headers, originAllowed: allowed };
}

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
    },
  });
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function slugifyAuthor(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'author';
}

function validateSafeUrl(raw: unknown): string | undefined {
  const value = cleanText(raw, 280);
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function validateEmail(raw: unknown): string | undefined {
  const value = cleanText(raw, 160);
  if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return undefined;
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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function timingSafeEqualDigestStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqual(new Uint8Array(hashA), new Uint8Array(hashB));
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return bytesToHex(new Uint8Array(digest));
}

async function hashSecret(secret: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2:${bytesToHex(salt)}:${bytesToHex(new Uint8Array(derived))}`;
}

async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const saltHex = parts[1];
  const expectedHex = parts[2];
  if (!saltHex || !expectedHex || saltHex.length % 2 !== 0 || expectedHex.length % 2 !== 0) {
    return false;
  }
  const salt = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < salt.length; i += 1) {
    salt[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  }
  const expected = new Uint8Array(expectedHex.length / 2);
  for (let i = 0; i < expected.length; i += 1) {
    expected[i] = parseInt(expectedHex.slice(i * 2, i * 2 + 2), 16);
  }
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return timingSafeEqual(expected, new Uint8Array(derived));
}

function randomToken(prefix: string, bytes = 28): string {
  return `${prefix}_${bytesToBase64Url(crypto.getRandomValues(new Uint8Array(bytes)))}`;
}

function extractBearer(request: Request): string {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

interface BookRow {
  id: string;
  title: string;
  description: string;
  category: string;
  language: string;
  tags_json: string;
  visibility: 'public' | 'unlisted';
  status: 'published' | 'unpublished';
  moderation_status?: string;
  is_featured?: number;
  edition: number;
  cover_version?: number;
  page_count: number;
  chapter_count: number;
  encrypted_size_bytes: number;
  ciphertext_sha256: string;
  package_version: number;
  settings_json: string;
  package_key: string;
  cover_key: string;
  cover_mime: string;
  author_slug: string;
  author_display_name: string;
  author_bio: string | null;
  author_preferred_method: 'none' | 'email' | 'phone' | 'whatsapp';
  author_public_email: string | null;
  author_public_phone: string | null;
  author_whatsapp_number: string | null;
  author_social_json: string | null;
  private_contact_hash: string | null;
  management_token_hash: string;
  recovery_code_hash: string;
  published_at: string;
  updated_at: string;
  read_count: number;
}

function toPublicBook(row: BookRow) {
  const coverVer = Number(row.cover_version || row.edition || 1);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    language: row.language,
    tags: JSON.parse(row.tags_json || '[]'),
    visibility: row.visibility,
    status: row.status,
    edition: row.edition,
    pageCount: row.page_count,
    chapterCount: row.chapter_count,
    encryptedSizeBytes: row.encrypted_size_bytes,
    ciphertextSha256: row.ciphertext_sha256,
    packageVersion: row.package_version,
    coverUrl: `/api/publish/books/${encodeURIComponent(row.id)}/cover?v=${coverVer}`,
    settings: JSON.parse(row.settings_json),
    author: {
      slug: row.author_slug,
      displayName: row.author_display_name,
      bio: row.author_bio || undefined,
      contact: {
        preferredMethod: row.author_preferred_method,
        publicEmail: row.author_public_email || undefined,
        publicPhone: row.author_public_phone || undefined,
        whatsappNumber: row.author_whatsapp_number || undefined,
        socialLinks: row.author_social_json ? JSON.parse(row.author_social_json) : undefined,
      },
    },
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    readCount: Number(row.read_count || 0),
  };
}

function buildAuthorContact(raw: unknown) {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const makePublic = c.makeContactPublic === true;
  const preferredRaw = cleanText(c.preferredMethod, 16);
  const preferredMethod: 'none' | 'email' | 'phone' | 'whatsapp' =
    makePublic &&
    (preferredRaw === 'email' || preferredRaw === 'phone' || preferredRaw === 'whatsapp')
      ? preferredRaw
      : 'none';

  const socialRaw = (c.socialLinks && typeof c.socialLinks === 'object'
    ? c.socialLinks
    : {}) as Record<string, unknown>;
  const socialLinks: Record<string, string> = {};
  for (const key of ['website', 'instagram', 'linkedin', 'youtube', 'x']) {
    const valid = validateSafeUrl(socialRaw[key]);
    if (valid) socialLinks[key] = valid;
  }

  return {
    preferredMethod,
    publicEmail: makePublic ? validateEmail(c.email) || null : null,
    publicPhone: makePublic ? validatePhone(c.phone) || null : null,
    whatsappNumber: makePublic ? validatePhone(c.whatsapp || c.phone) || null : null,
    socialLinksJson: Object.keys(socialLinks).length > 0 ? JSON.stringify(socialLinks) : null,
  };
}

function parseCoverDataUrl(raw: unknown, maxBytes: number) {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1];
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(match[3]);
  } catch {
    return null;
  }
  if (bytes.length === 0 || bytes.length > maxBytes) return null;
  return { bytes, mime, ext };
}

async function ensureExtensionTables(env: Env): Promise<void> {
  if (extensionTablesReady) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS author_accounts (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      bio TEXT,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS author_sessions (
      token_hash TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS book_extra (
      book_id TEXT PRIMARY KEY,
      owner_id TEXT,
      is_private INTEGER NOT NULL DEFAULT 0,
      share_token TEXT UNIQUE,
      content_format TEXT NOT NULL DEFAULT 'plain-json',
      paper_theme TEXT NOT NULL DEFAULT 'ivory',
      subtitle TEXT NOT NULL DEFAULT '',
      end_note TEXT NOT NULL DEFAULT 'THE END',
      pricing_mode TEXT NOT NULL DEFAULT 'free',
      price_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS book_viewers (
      book_id TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      view_count INTEGER NOT NULL DEFAULT 1,
      first_viewed_at TEXT NOT NULL,
      last_viewed_at TEXT NOT NULL,
      PRIMARY KEY (book_id, ip_hash)
    )`,
    `CREATE TABLE IF NOT EXISTS book_page_views (
      book_id TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      page_index INTEGER NOT NULL,
      view_count INTEGER NOT NULL DEFAULT 1,
      last_viewed_at TEXT NOT NULL,
      PRIMARY KEY (book_id, ip_hash, page_index)
    )`,
    `CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS platform_controls (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      service_paused INTEGER NOT NULL DEFAULT 0,
      uploads_paused INTEGER NOT NULL DEFAULT 0,
      pause_message TEXT NOT NULL DEFAULT 'Chithrika publishing is temporarily paused for maintenance.',
      storage_alert_percent INTEGER NOT NULL DEFAULT 80,
      storage_stop_percent INTEGER NOT NULL DEFAULT 95,
      auto_stop_on_storage INTEGER NOT NULL DEFAULT 1,
      storage_quota_override_bytes INTEGER,
      updated_at TEXT NOT NULL
    )`,
    `INSERT OR IGNORE INTO platform_controls (
      id, service_paused, uploads_paused, pause_message,
      storage_alert_percent, storage_stop_percent, auto_stop_on_storage,
      storage_quota_override_bytes, updated_at
    ) VALUES (
      1, 0, 0, 'Chithrika publishing is temporarily paused for maintenance.',
      80, 95, 1, NULL, '1970-01-01T00:00:00.000Z'
    )`,
  ];
  for (const sql of statements) {
    await env.DB.prepare(sql).run();
  }
  extensionTablesReady = true;
}

interface PlatformControls {
  servicePaused: boolean;
  uploadsPaused: boolean;
  pauseMessage: string;
  storageAlertPercent: number;
  storageStopPercent: number;
  autoStopOnStorage: boolean;
  storageQuotaOverrideBytes: number | null;
  updatedAt: string;
}

async function getPlatformControls(env: Env): Promise<PlatformControls> {
  const row = await env.DB.prepare('SELECT * FROM platform_controls WHERE id = 1')
    .first<Record<string, unknown>>()
    .catch(() => null);
  const overrideRaw = row?.storage_quota_override_bytes;
  const overrideBytes =
    typeof overrideRaw === 'number' && Number.isFinite(overrideRaw) && overrideRaw > 0
      ? Math.round(overrideRaw)
      : null;
  return {
    servicePaused: Number(row?.service_paused || 0) === 1,
    uploadsPaused: Number(row?.uploads_paused || 0) === 1,
    pauseMessage:
      cleanText(row?.pause_message, 240) ||
      'Chithrika publishing is temporarily paused for maintenance.',
    storageAlertPercent: Math.max(10, Math.min(99, Number(row?.storage_alert_percent || 80))),
    storageStopPercent: Math.max(20, Math.min(100, Number(row?.storage_stop_percent || 95))),
    autoStopOnStorage: row ? Number(row.auto_stop_on_storage) !== 0 : true,
    storageQuotaOverrideBytes: overrideBytes,
    updatedAt: String(row?.updated_at || new Date(0).toISOString()),
  };
}

async function isAdminAuthorized(request: Request, env: Env): Promise<boolean> {
  const token = extractBearer(request);
  if (!token || !token.startsWith('adm_')) return false;
  const tokenHash = await sha256Hex(new TextEncoder().encode(token));
  const session = await env.DB.prepare(
    'SELECT expires_at FROM admin_sessions WHERE token_hash = ?'
  )
    .bind(tokenHash)
    .first<{ expires_at: number }>();
  if (!session) return false;
  if (Date.now() > Number(session.expires_at)) {
    await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return false;
  }
  return true;
}

async function hardDeleteBookAndFiles(
  env: Env,
  bookId: string
): Promise<{ deleted: boolean; freedBytes: number; deletedKeys: string[]; error?: string }> {
  const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
    .bind(bookId)
    .first<BookRow>();
  if (!row) {
    return { deleted: false, freedBytes: 0, deletedKeys: [], error: 'Book not found.' };
  }
  const deletedKeys: string[] = [];
  if (row.package_key) {
    await env.BOOKS.delete(row.package_key);
    deletedKeys.push(row.package_key);
  }
  if (row.cover_key) {
    await env.BOOKS.delete(row.cover_key);
    deletedKeys.push(row.cover_key);
  }
  await env.DB.prepare('DELETE FROM book_page_views WHERE book_id = ?').bind(bookId).run();
  await env.DB.prepare('DELETE FROM book_viewers WHERE book_id = ?').bind(bookId).run();
  await env.DB.prepare('DELETE FROM book_extra WHERE book_id = ?').bind(bookId).run();
  await env.DB.prepare('DELETE FROM books WHERE id = ?').bind(bookId).run();
  await env.DB.prepare(
    'DELETE FROM authors WHERE slug = ? AND NOT EXISTS (SELECT 1 FROM books WHERE author_slug = ?)'
  )
    .bind(row.author_slug, row.author_slug)
    .run();
  return {
    deleted: true,
    freedBytes: Number(row.encrypted_size_bytes || 0),
    deletedKeys,
  };
}

interface BookExtraRow {
  book_id: string;
  owner_id: string | null;
  is_private: number;
  share_token: string | null;
  content_format: string;
  paper_theme: string;
  subtitle: string;
  end_note: string;
  pricing_mode: string;
  price_cents: number;
  currency: string;
  updated_at: string;
}

interface AuthorAccountRow {
  id: string;
  email: string;
  display_name: string;
  bio: string | null;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

interface BookAnalytics {
  bookId: string;
  uniqueViewers: number;
  totalViews: number;
  totalPagesViewed: number;
  uniquePagesSeen: number;
  avgPagesPerViewer: number;
  lastViewedAt: string | null;
}

async function hashViewerIp(bookId: string, ip: string, env: Env): Promise<string> {
  const salt = env.ANALYTICS_SALT || 'chithrika-viewer-salt-v1';
  const bytes = new TextEncoder().encode(`${bookId}|${ip || 'unknown'}|${salt}`);
  return sha256Hex(bytes);
}

async function getBookExtra(env: Env, bookId: string): Promise<BookExtraRow | null> {
  return env.DB.prepare('SELECT * FROM book_extra WHERE book_id = ?')
    .bind(bookId)
    .first<BookExtraRow>();
}

async function getBookAnalytics(env: Env, bookId: string): Promise<BookAnalytics> {
  const viewerRow = await env.DB.prepare(
    'SELECT COUNT(*) AS unique_viewers, COALESCE(SUM(view_count), 0) AS total_views, MAX(last_viewed_at) AS last_viewed_at FROM book_viewers WHERE book_id = ?'
  )
    .bind(bookId)
    .first<{ unique_viewers: number; total_views: number; last_viewed_at: string | null }>();
  const pageRow = await env.DB.prepare(
    'SELECT COUNT(*) AS unique_pages_seen, COALESCE(SUM(view_count), 0) AS total_pages_viewed FROM book_page_views WHERE book_id = ?'
  )
    .bind(bookId)
    .first<{ unique_pages_seen: number; total_pages_viewed: number }>();

  const uniqueViewers = Number(viewerRow?.unique_viewers || 0);
  const totalViews = Number(viewerRow?.total_views || 0);
  const uniquePagesSeen = Number(pageRow?.unique_pages_seen || 0);
  const totalPagesViewed = Number(pageRow?.total_pages_viewed || 0);
  const avgPagesPerViewer =
    uniqueViewers > 0 ? Number((uniquePagesSeen / uniqueViewers).toFixed(1)) : 0;

  return {
    bookId,
    uniqueViewers,
    totalViews,
    totalPagesViewed,
    uniquePagesSeen,
    avgPagesPerViewer,
    lastViewedAt: viewerRow?.last_viewed_at || null,
  };
}

async function getAuthenticatedAuthor(
  request: Request,
  env: Env
): Promise<AuthorAccountRow | null> {
  const token = extractBearer(request);
  if (!token || !token.startsWith('aut_')) return null;
  const tokenHash = await sha256Hex(new TextEncoder().encode(token));
  const session = await env.DB.prepare(
    'SELECT account_id, expires_at FROM author_sessions WHERE token_hash = ?'
  )
    .bind(tokenHash)
    .first<{ account_id: string; expires_at: number }>();
  if (!session) return null;
  if (Date.now() > Number(session.expires_at)) {
    await env.DB.prepare('DELETE FROM author_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return env.DB.prepare('SELECT * FROM author_accounts WHERE id = ?')
    .bind(session.account_id)
    .first<AuthorAccountRow>();
}

function normalizePaperTone(raw: unknown): string {
  const val = cleanText(raw, 24).toLowerCase();
  return SAFE_PAPER_TONES.has(val) ? val : 'ivory';
}

function sanitizeSimpleContent(
  raw: unknown,
  meta: { title: string; subtitle: string; authorName: string; language: string; category: string; endNote: string; paperTone: string }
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
      chapters.push({
        id: cleanText(c.id, 40) || `ch_${i + 1}`,
        title: chTitle,
        startPageIndex: order,
      });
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
      pages.push({
        id: `p_${order + 1}`,
        heading: meta.endNote,
        body: meta.title,
        order,
      });
    }
  }

  if (pages.length === 0) {
    pages.push({ id: 'p_1', heading: meta.title, body: '', order: 0 });
  }

  const rawSettings = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<string, unknown>;
  const settings = {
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

function enrichBook(row: BookRow, extra?: BookExtraRow | null, analytics?: BookAnalytics) {
  const pub = toPublicBook(row);
  const paperTheme = normalizePaperTone(extra?.paper_theme || pub.settings.paperTone);
  return {
    ...pub,
    subtitle: extra?.subtitle || undefined,
    endNote: extra?.end_note || undefined,
    paperTheme,
    contentFormat: (extra?.content_format === 'cpbk-v1' ? 'cpbk-v1' : 'plain-json') as 'plain-json' | 'cpbk-v1',
    pricingMode: (extra?.pricing_mode === 'paid' ? 'paid' : 'free') as 'free' | 'paid',
    priceCents: Number(extra?.price_cents || 0),
    currency: extra?.currency || 'INR',
    settings: {
      ...pub.settings,
      paperTone: paperTheme,
    },
    ...(analytics ? { analytics } : {}),
  };
}

function buildShareUrl(env: Env, bookId: string, isPrivate: boolean, shareToken: string | null): string {
  const base = normalizeOrigin(env.PUBLIC_ORIGIN || DEFAULT_PUBLIC_ORIGIN);
  if (isPrivate && shareToken) {
    return `${base}/read/private?token=${encodeURIComponent(shareToken)}`;
  }
  return `${base}/read/${encodeURIComponent(bookId)}`;
}

async function sanitizeEnvelope(raw: unknown, maxBytes: number) {
  if (!raw || typeof raw !== 'object') return null;
  const env = raw as Record<string, unknown>;
  if (env.format !== 'chithrika-cpbk' || env.packageVersion !== 1 || env.cipher !== 'AES-256-GCM') {
    return null;
  }
  if (typeof env.ivBase64 !== 'string' || typeof env.ciphertextBase64 !== 'string') {
    return null;
  }
  if (typeof env.ciphertextSha256 !== 'string' || !SHA256_HEX_PATTERN.test(env.ciphertextSha256)) {
    return null;
  }

  let ivBytes: Uint8Array;
  let ciphertextBytes: Uint8Array;
  try {
    ivBytes = base64ToBytes(env.ivBase64);
    ciphertextBytes = base64ToBytes(env.ciphertextBase64);
  } catch {
    return null;
  }
  if (ivBytes.length !== 12 || ciphertextBytes.length < 16) return null;

  const actualSha = await sha256Hex(ciphertextBytes);
  if (!(await timingSafeEqualDigestStrings(actualSha.toLowerCase(), env.ciphertextSha256.toLowerCase()))) {
    return null;
  }

  const rawSettings = (env.settings && typeof env.settings === 'object'
    ? env.settings
    : {}) as Record<string, unknown>;
  const settings = {
    layout: rawSettings.layout === 'single' ? 'single' : 'spread',
    paperTone: normalizePaperTone(rawSettings.paperTone),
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

  const normalized = JSON.stringify({
    format: 'chithrika-cpbk',
    packageVersion: 1,
    cipher: 'AES-256-GCM',
    ivBase64: env.ivBase64,
    ciphertextBase64: env.ciphertextBase64,
    ciphertextSha256: actualSha.toLowerCase(),
    pageCount,
    chapterCount,
    byteLength: ciphertextBytes.length,
    settings,
    createdAt:
      typeof env.createdAt === 'string' && !Number.isNaN(Date.parse(env.createdAt))
        ? env.createdAt
        : new Date().toISOString(),
  });

  const encoded = new TextEncoder().encode(normalized);
  if (encoded.byteLength > maxBytes) return null;

  return {
    encoded,
    ciphertextSha256: actualSha.toLowerCase(),
    pageCount,
    chapterCount,
    settings,
  };
}

async function getTotalStorageUsed(env: Env): Promise<number> {
  const row = await env.DB.prepare(
    'SELECT COALESCE(SUM(encrypted_size_bytes), 0) AS used FROM books'
  ).first<{ used: number }>();
  return Number(row?.used || 0);
}

async function bumpFailedUpload(env: Env): Promise<void> {
  await env.DB.prepare(
    'UPDATE platform_stats SET failed_uploads = failed_uploads + 1, updated_at = ? WHERE id = 1'
  )
    .bind(new Date().toISOString())
    .run();
}

function buildAuthorsFromRows(rows: BookRow[]) {
  const map = new Map<
    string,
    {
      slug: string;
      displayName: string;
      bio?: string;
      contact: unknown;
      totalReads: number;
      books: ReturnType<typeof toPublicBook>[];
    }
  >();

  for (const row of rows) {
    const pub = toPublicBook(row);
    const existing = map.get(pub.author.slug);
    if (!existing) {
      map.set(pub.author.slug, {
        slug: pub.author.slug,
        displayName: pub.author.displayName,
        bio: pub.author.bio,
        contact: pub.author.contact,
        totalReads: pub.readCount,
        books: [pub],
      });
    } else {
      existing.books.push(pub);
      existing.totalReads += pub.readCount;
      if (!existing.bio && pub.author.bio) existing.bio = pub.author.bio;
    }
  }

  return Array.from(map.values())
    .map(({ totalReads: _reads, ...a }) => ({
      ...a,
      bookCount: a.books.length,
    }))
    .sort((a, b) => b.bookCount - a.bookCount || a.displayName.localeCompare(b.displayName));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { headers: cors, originAllowed } = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: originAllowed ? 204 : 403, headers: cors });
    }

    if (!originAllowed) {
      return jsonResponse({ error: 'Origin not authorized.' }, 403, cors);
    }

    const url = new URL(request.url);
    const pathname = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

    const MAX_PACKAGE_BYTES = Math.max(
      256 * 1024,
      Number(env.MAX_PACKAGE_BYTES || DEFAULT_MAX_PACKAGE_BYTES)
    );
    const MAX_COVER_BYTES = Math.max(
      128 * 1024,
      Number(env.MAX_COVER_BYTES || DEFAULT_MAX_COVER_BYTES)
    );
    const STORAGE_QUOTA_BYTES = Math.max(
      50 * 1024 * 1024,
      Number(env.STORAGE_QUOTA_BYTES || DEFAULT_STORAGE_QUOTA_BYTES)
    );

    // Reject oversized request bodies before parsing JSON
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    const maxHttpPayload = Math.ceil((MAX_PACKAGE_BYTES + MAX_COVER_BYTES) * 1.45) + 256 * 1024;
    if (contentLength > maxHttpPayload) {
      return jsonResponse({ error: 'Upload payload exceeds configured limit.' }, 413, cors);
    }

    try {
      // GET / & GET /api/publish/health (clean production readiness response)
      if (request.method === 'GET' && (pathname === '/' || pathname === '/api/publish/health')) {
        const hasR2 = Boolean(env.BOOKS);
        const hasD1 = Boolean(env.DB);
        return jsonResponse(
          {
            service: 'chithrika-api',
            phase: 1,
            status: hasR2 && hasD1 ? 'ok' : 'degraded',
            bindings: {
              r2: hasR2,
              d1: hasD1,
            },
          },
          200,
          cors
        );
      }

      // Fail loudly with clear diagnostics if Cloudflare Dashboard bindings are not attached yet
      if (!env.BOOKS || !env.DB) {
        const missing = [!env.BOOKS ? 'BOOKS (R2 bucket: chithrika)' : '', !env.DB ? 'DB (D1 database: chithrika-db)' : '']
          .filter(Boolean)
          .join(', ');
        return jsonResponse(
          {
            error: `Worker is missing required Cloudflare binding(s): ${missing}. Attach them in Cloudflare Dashboard -> Workers -> chithrika-api -> Settings -> Bindings.`,
          },
          503,
          cors
        );
      }

      // Ensure non-destructive extension tables exist on first call
      await ensureExtensionTables(env);

      // POST /api/publish/auth/register — create author account for Novel Desk
      if (request.method === 'POST' && pathname === '/api/publish/auth/register') {
        if (!checkRateLimit('auth-register', ip, 12, 10 * 60_000)) {
          return jsonResponse({ error: 'Too many signup attempts. Wait a moment.' }, 429, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const email = cleanText(body.email, 160).toLowerCase();
        const displayName = cleanText(body.displayName, 80);
        const bio = cleanText(body.bio, 400);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!EMAIL_PATTERN.test(email) || displayName.length < 2 || password.length < 6) {
          return jsonResponse(
            { error: 'Enter a valid email, name (2+ chars), and password (6+ chars).' },
            400,
            cors
          );
        }
        const existing = await env.DB.prepare('SELECT id FROM author_accounts WHERE email = ?')
          .bind(email)
          .first<{ id: string }>();
        if (existing) {
          return jsonResponse({ error: 'An account with this email already exists.' }, 409, cors);
        }
        const accountId = `acc_${bytesToHex(crypto.getRandomValues(new Uint8Array(6)))}`;
        const now = new Date().toISOString();
        const passwordHash = await hashSecret(password);
        await env.DB.prepare(
          'INSERT INTO author_accounts (id, email, display_name, bio, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(accountId, email, displayName, bio || null, passwordHash, now, now)
          .run();

        const sessionToken = randomToken('aut', 32);
        const tokenHash = await sha256Hex(new TextEncoder().encode(sessionToken));
        await env.DB.prepare(
          'INSERT INTO author_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)'
        )
          .bind(tokenHash, accountId, Date.now() + AUTHOR_SESSION_TTL_MS)
          .run();

        return jsonResponse(
          {
            token: sessionToken,
            account: { id: accountId, email, displayName, bio: bio || undefined },
          },
          201,
          cors
        );
      }

      // POST /api/publish/auth/login — sign into Novel Desk
      if (request.method === 'POST' && pathname === '/api/publish/auth/login') {
        if (!checkRateLimit('auth-login', ip, 20, 5 * 60_000)) {
          return jsonResponse({ error: 'Too many login attempts. Wait a moment.' }, 429, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const email = cleanText(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!EMAIL_PATTERN.test(email) || !password) {
          return jsonResponse({ error: 'Email and password are required.' }, 400, cors);
        }
        const account = await env.DB.prepare('SELECT * FROM author_accounts WHERE email = ?')
          .bind(email)
          .first<AuthorAccountRow>();
        if (!account || !(await verifySecret(password, account.password_hash))) {
          return jsonResponse({ error: 'Invalid email or password.' }, 401, cors);
        }
        const sessionToken = randomToken('aut', 32);
        const tokenHash = await sha256Hex(new TextEncoder().encode(sessionToken));
        await env.DB.prepare(
          'INSERT INTO author_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)'
        )
          .bind(tokenHash, account.id, Date.now() + AUTHOR_SESSION_TTL_MS)
          .run();

        return jsonResponse(
          {
            token: sessionToken,
            account: {
              id: account.id,
              email: account.email,
              displayName: account.display_name,
              bio: account.bio || undefined,
            },
          },
          200,
          cors
        );
      }

      // POST /api/publish/auth/logout
      if (request.method === 'POST' && pathname === '/api/publish/auth/logout') {
        const token = extractBearer(request);
        if (token && token.startsWith('aut_')) {
          const tokenHash = await sha256Hex(new TextEncoder().encode(token));
          await env.DB.prepare('DELETE FROM author_sessions WHERE token_hash = ?').bind(tokenHash).run();
        }
        return jsonResponse({ loggedOut: true }, 200, cors);
      }

      // GET /api/publish/auth/me
      if (request.method === 'GET' && pathname === '/api/publish/auth/me') {
        const account = await getAuthenticatedAuthor(request, env);
        if (!account) return jsonResponse({ error: 'Sign in required.' }, 401, cors);
        return jsonResponse(
          {
            account: {
              id: account.id,
              email: account.email,
              displayName: account.display_name,
              bio: account.bio || undefined,
            },
          },
          200,
          cors
        );
      }

      // GET /api/publish/private/:token — direct smooth private link reader (NO decrypt key!)
      const privateMatch = pathname.match(/^\/api\/publish\/private\/([^/]+)$/);
      if (request.method === 'GET' && privateMatch) {
        await ensureExtensionTables(env);
        const controls = await getPlatformControls(env);
        if (controls.servicePaused) {
          return jsonResponse({ error: controls.pauseMessage, servicePaused: true }, 503, cors);
        }
        if (!checkRateLimit('private-read', ip, 90, 60_000)) {
          return jsonResponse({ error: 'Too many requests.' }, 429, cors);
        }
        const shareToken = cleanText(decodeURIComponent(privateMatch[1]), 96);
        if (!SHARE_TOKEN_PATTERN.test(shareToken)) {
          return jsonResponse({ error: 'Invalid private share link.' }, 400, cors);
        }
        const extra = await env.DB.prepare('SELECT * FROM book_extra WHERE share_token = ?')
          .bind(shareToken)
          .first<BookExtraRow>();
        if (!extra || Number(extra.is_private) !== 1) {
          return jsonResponse({ error: 'This private link is invalid or has been revoked.' }, 404, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(extra.book_id)
          .first<BookRow>();
        if (!row || row.status !== 'published' || (row.moderation_status && row.moderation_status !== 'approved')) {
          return jsonResponse({ error: 'This book is currently unavailable.' }, 403, cors);
        }
        const obj = await env.BOOKS.get(row.package_key);
        if (!obj) return jsonResponse({ error: 'Book content is unavailable.' }, 404, cors);
        const contentRaw = JSON.parse(await obj.text());
        const analytics = await getBookAnalytics(env, row.id);
        return new Response(
          JSON.stringify({
            book: enrichBook(row, extra, analytics),
            content: extra.content_format === 'cpbk-v1' ? null : contentRaw,
            envelope: extra.content_format === 'cpbk-v1' ? contentRaw : null,
            analytics,
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'private, no-store',
              'X-Robots-Tag': 'noindex, noarchive',
              ...cors,
            },
          }
        );
      }

      // GET /api/publish/my-books — owner Novel Desk list with live analytics
      if (request.method === 'GET' && pathname === '/api/publish/my-books') {
        const account = await getAuthenticatedAuthor(request, env);
        if (!account) return jsonResponse({ error: 'Author sign-in required.' }, 401, cors);

        const extrasRes = await env.DB.prepare(
          'SELECT * FROM book_extra WHERE owner_id = ? ORDER BY updated_at DESC'
        )
          .bind(account.id)
          .all<BookExtraRow>();
        const extras = extrasRes.results || [];
        const books = [];
        for (const extra of extras) {
          const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(extra.book_id)
            .first<BookRow>();
          if (!row) continue;
          const analytics = await getBookAnalytics(env, row.id);
          const isPrivate = Number(extra.is_private) === 1;
          books.push({
            ...enrichBook(row, extra, analytics),
            isPrivate,
            shareToken: isPrivate ? extra.share_token : null,
            readUrl: buildShareUrl(env, row.id, isPrivate, extra.share_token),
            analytics,
          });
        }
        books.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        return jsonResponse({ books, total: books.length }, 200, cors);
      }

      // GET / PATCH / DELETE /api/publish/my-books/:bookId
      const myBookMatch = pathname.match(/^\/api\/publish\/my-books\/([^/]+)$/);
      if (myBookMatch) {
        const account = await getAuthenticatedAuthor(request, env);
        if (!account) return jsonResponse({ error: 'Author sign-in required.' }, 401, cors);
        const bookId = decodeURIComponent(myBookMatch[1]);
        if (!ID_PATTERN.test(bookId)) return jsonResponse({ error: 'Invalid book ID.' }, 400, cors);
        const extra = await getBookExtra(env, bookId);
        if (!extra || extra.owner_id !== account.id) {
          return jsonResponse({ error: 'Book not found in your Novel Desk.' }, 404, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row) return jsonResponse({ error: 'Book not found.' }, 404, cors);

        if (request.method === 'GET') {
          const obj = await env.BOOKS.get(row.package_key);
          const stored = obj ? (JSON.parse(await obj.text()) as Record<string, unknown>) : null;
          const analytics = await getBookAnalytics(env, bookId);
          const isPrivate = Number(extra.is_private) === 1;
          return jsonResponse(
            {
              book: {
                ...enrichBook(row, extra, analytics),
                isPrivate,
                shareToken: isPrivate ? extra.share_token : null,
                readUrl: buildShareUrl(env, bookId, isPrivate, extra.share_token),
                analytics,
                chapters: stored && Array.isArray(stored.editableChapters) ? stored.editableChapters : [],
              },
            },
            200,
            cors
          );
        }

        if (request.method === 'PATCH') {
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const now = new Date().toISOString();
          const title = body.title !== undefined ? cleanText(body.title, 120) : row.title;
          const description = body.description !== undefined ? cleanText(body.description, 600) : row.description;
          const category = body.category !== undefined ? cleanText(body.category, 60) : row.category;
          const language = body.language !== undefined ? cleanText(body.language, 40) : row.language;
          const subtitle = body.subtitle !== undefined ? cleanText(body.subtitle, 160) : extra.subtitle;
          const endNote = body.endNote !== undefined ? cleanText(body.endNote, 120) : extra.end_note;
          const paperTheme = body.paperTheme !== undefined ? normalizePaperTone(body.paperTheme) : extra.paper_theme;
          const status: 'published' | 'unpublished' =
            body.status === 'published' || body.status === 'unpublished' ? body.status : row.status;

          let isPrivate = Number(extra.is_private) === 1;
          if (body.visibility === 'private' || body.visibility === 'unlisted') isPrivate = true;
          if (body.visibility === 'public') isPrivate = false;
          if (typeof body.isPrivate === 'boolean') isPrivate = body.isPrivate;

          let shareToken = extra.share_token;
          if (isPrivate && (!shareToken || body.regenerateShareToken === true)) {
            shareToken = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)));
          } else if (!isPrivate) {
            shareToken = null;
          }

          if (title.length < 2 || !SAFE_CATEGORIES.has(category) || !SAFE_LANGUAGES.has(language)) {
            return jsonResponse({ error: 'Valid title, category, and language are required.' }, 400, cors);
          }

          const visibility: 'public' | 'unlisted' = isPrivate ? 'unlisted' : 'public';
          let coverKey = row.cover_key;
          let coverMime = row.cover_mime;
          let coverVerBump = 0;

          if (body.coverDataUrl) {
            const cover = parseCoverDataUrl(body.coverDataUrl, MAX_COVER_BYTES);
            if (!cover) {
              return jsonResponse({ error: 'Cover must be JPEG, PNG, or WebP within 5 MB.' }, 400, cors);
            }
            const nextCoverKey = `covers/${bookId}.${cover.ext}`;
            await env.BOOKS.put(nextCoverKey, cover.bytes, {
              httpMetadata: { contentType: cover.mime, cacheControl: isPrivate ? 'private, max-age=120' : 'public, max-age=300' },
            });
            if (coverKey && coverKey !== nextCoverKey) await env.BOOKS.delete(coverKey);
            coverKey = nextCoverKey;
            coverMime = cover.mime;
            coverVerBump = 1;
          }

          let pageCount = row.page_count;
          let chapterCount = row.chapter_count;
          let sizeBytes = row.encrypted_size_bytes;
          let checksum = row.ciphertext_sha256;
          let settingsJson = row.settings_json;

          if (body.content && typeof body.content === 'object') {
            const built = sanitizeSimpleContent(body.content, {
              title,
              subtitle,
              authorName: row.author_display_name,
              language,
              category,
              endNote,
              paperTone: paperTheme,
            });
            if (!built) return jsonResponse({ error: 'Invalid book content.' }, 400, cors);
            const encoded = new TextEncoder().encode(
              JSON.stringify({ ...built.payload, editableChapters: built.editableChapters })
            );
            if (encoded.byteLength > MAX_PACKAGE_BYTES) {
              return jsonResponse({ error: 'Book content exceeds configured size limit.' }, 413, cors);
            }
            await env.BOOKS.put(row.package_key, encoded, {
              httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
            });
            pageCount = built.pageCount;
            chapterCount = built.chapterCount;
            sizeBytes = encoded.byteLength;
            checksum = await sha256Hex(encoded);
            settingsJson = JSON.stringify(built.settings);
          }

          await env.DB.prepare(
            `UPDATE books SET title = ?, description = ?, category = ?, language = ?, visibility = ?, status = ?,
             page_count = ?, chapter_count = ?, encrypted_size_bytes = ?, ciphertext_sha256 = ?,
             settings_json = ?, cover_key = ?, cover_mime = ?, cover_version = COALESCE(cover_version, 1) + ?,
             edition = edition + ?, updated_at = ? WHERE id = ?`
          )
            .bind(
              title,
              description,
              category,
              language,
              visibility,
              status,
              pageCount,
              chapterCount,
              sizeBytes,
              checksum,
              settingsJson,
              coverKey,
              coverMime,
              coverVerBump,
              body.content ? 1 : 0,
              now,
              bookId
            )
            .run();

          await env.DB.prepare(
            `UPDATE book_extra SET is_private = ?, share_token = ?, paper_theme = ?, subtitle = ?, end_note = ?, updated_at = ?
             WHERE book_id = ?`
          )
            .bind(isPrivate ? 1 : 0, shareToken, paperTheme, subtitle, endNote, now, bookId)
            .run();

          const updatedRow = await env.DB.prepare('SELECT * FROM books WHERE id = ?').bind(bookId).first<BookRow>();
          const updatedExtra = await getBookExtra(env, bookId);
          const analytics = await getBookAnalytics(env, bookId);
          return jsonResponse(
            {
              book: {
                ...enrichBook(updatedRow!, updatedExtra, analytics),
                isPrivate,
                shareToken: isPrivate ? shareToken : null,
                readUrl: buildShareUrl(env, bookId, isPrivate, shareToken),
                analytics,
              },
            },
            200,
            cors
          );
        }

        if (request.method === 'DELETE') {
          await env.BOOKS.delete(row.package_key);
          if (row.cover_key) await env.BOOKS.delete(row.cover_key);
          await env.DB.prepare('DELETE FROM book_extra WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM book_viewers WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM book_page_views WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM books WHERE id = ?').bind(bookId).run();
          await env.DB.prepare(
            'DELETE FROM authors WHERE slug = ? AND NOT EXISTS (SELECT 1 FROM books WHERE author_slug = ?)'
          )
            .bind(row.author_slug, row.author_slug)
            .run();
          return jsonResponse({ deleted: true, bookId }, 200, cors);
        }
      }

      // ============================================================
      // ADMIN PORTAL ROUTES (/api/publish/admin/*)
      // Protected by ADMIN_PASSCODE Worker secret + adm_ session token
      // ============================================================
      if (pathname.startsWith('/api/publish/admin/')) {
        await ensureExtensionTables(env);

        // POST /api/publish/admin/login
        if (request.method === 'POST' && pathname === '/api/publish/admin/login') {
          if (!checkRateLimit('admin-login', ip, 8, 10 * 60_000)) {
            return jsonResponse({ error: 'Too many login attempts. Please wait.' }, 429, cors);
          }
          const configuredPasscode = (env.ADMIN_PASSCODE || '').trim();
          if (!configuredPasscode) {
            return jsonResponse(
              {
                error:
                  'ADMIN_PASSCODE secret is not configured on this Worker. Set it in Cloudflare Dashboard -> Workers -> Settings -> Variables & Secrets (or run: npx wrangler secret put ADMIN_PASSCODE).',
              },
              503,
              cors
            );
          }
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const provided = typeof body.passcode === 'string' ? body.passcode : '';
          if (!provided || !(await timingSafeEqualDigestStrings(provided, configuredPasscode))) {
            return jsonResponse({ error: 'Invalid admin passcode.' }, 401, cors);
          }
          const token = randomToken('adm', 32);
          const tokenHash = await sha256Hex(new TextEncoder().encode(token));
          const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
          await env.DB.prepare(
            'INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)'
          )
            .bind(tokenHash, expiresAt)
            .run();
          return jsonResponse({ token, expiresAt }, 200, cors);
        }

        // All remaining admin routes require valid Bearer adm_ session
        if (!(await isAdminAuthorized(request, env))) {
          return jsonResponse({ error: 'Admin authentication required.' }, 401, cors);
        }

        // POST /api/publish/admin/logout
        if (request.method === 'POST' && pathname === '/api/publish/admin/logout') {
          const token = extractBearer(request);
          if (token) {
            const tokenHash = await sha256Hex(new TextEncoder().encode(token));
            await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?')
              .bind(tokenHash)
              .run();
          }
          return jsonResponse({ ok: true }, 200, cors);
        }

        // GET /api/publish/admin/overview
        if (request.method === 'GET' && pathname === '/api/publish/admin/overview') {
          const controls = await getPlatformControls(env);
          const usedBytes = await getTotalStorageUsed(env);
          const effectiveQuotaBytes = controls.storageQuotaOverrideBytes || STORAGE_QUOTA_BYTES;
          const usedPercent =
            effectiveQuotaBytes > 0
              ? Number(((usedBytes / effectiveQuotaBytes) * 100).toFixed(2))
              : 0;
          const alertActive = usedPercent >= controls.storageAlertPercent;
          const stopActive =
            controls.autoStopOnStorage && usedPercent >= controls.storageStopPercent;

          const booksSummary = await env.DB.prepare(
            `SELECT
               COUNT(*) AS total_books,
               SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_books,
               SUM(CASE WHEN status = 'unpublished' THEN 1 ELSE 0 END) AS unpublished_books,
               SUM(CASE WHEN visibility = 'public' THEN 1 ELSE 0 END) AS public_books,
               SUM(CASE WHEN visibility = 'unlisted' THEN 1 ELSE 0 END) AS private_books
             FROM books`
          ).first<Record<string, number>>();
          const authorCount = await env.DB.prepare(
            'SELECT COUNT(*) AS total_authors FROM authors'
          ).first<{ total_authors: number }>();
          const statsRow = await env.DB.prepare(
            'SELECT * FROM platform_stats WHERE id = 1'
          ).first<Record<string, number>>();
          const viewerCount = await env.DB.prepare(
            'SELECT COUNT(*) AS total_unique_viewers FROM book_viewers'
          ).first<{ total_unique_viewers: number }>();
          const pagesCount = await env.DB.prepare(
            'SELECT COUNT(*) AS total_pages_seen FROM book_page_views'
          ).first<{ total_pages_seen: number }>();

          const alerts: Array<{ level: 'warning' | 'critical'; code: string; message: string }> = [];
          if (controls.servicePaused) {
            alerts.push({
              level: 'critical',
              code: 'service_paused',
              message: `Public reading & uploads are manually stopped: "${controls.pauseMessage}"`,
            });
          } else if (controls.uploadsPaused) {
            alerts.push({
              level: 'warning',
              code: 'uploads_paused',
              message: 'New publishing & uploads are paused (existing books remain readable).',
            });
          }
          if (stopActive) {
            alerts.push({
              level: 'critical',
              code: 'storage_stop_reached',
              message: `Storage reached ${usedPercent}% (stop threshold: ${controls.storageStopPercent}%). New uploads are automatically blocked.`,
            });
          } else if (alertActive) {
            alerts.push({
              level: 'warning',
              code: 'storage_alert_reached',
              message: `Storage reached ${usedPercent}% (alert threshold: ${controls.storageAlertPercent}%). Delete old files or raise your quota soon.`,
            });
          }

          return jsonResponse(
            {
              storage: {
                usedBytes,
                quotaBytes: STORAGE_QUOTA_BYTES,
                effectiveQuotaBytes,
                usedPercent,
                alertPercent: controls.storageAlertPercent,
                stopPercent: controls.storageStopPercent,
                alertActive,
                stopActive,
                autoStopOnStorage: controls.autoStopOnStorage,
              },
              counts: {
                totalBooks: Number(booksSummary?.total_books || 0),
                publishedBooks: Number(booksSummary?.published_books || 0),
                unpublishedBooks: Number(booksSummary?.unpublished_books || 0),
                publicBooks: Number(booksSummary?.public_books || 0),
                privateBooks: Number(booksSummary?.private_books || 0),
                totalAuthors: Number(authorCount?.total_authors || 0),
                totalUploads: Number(statsRow?.total_uploads || 0),
                totalReadRequests: Number(statsRow?.total_read_requests || 0),
                failedUploads: Number(statsRow?.failed_uploads || 0),
                totalUniqueViewers: Number(viewerCount?.total_unique_viewers || 0),
                totalPagesSeen: Number(pagesCount?.total_pages_seen || 0),
              },
              controls,
              alerts,
            },
            200,
            cors
          );
        }

        // PATCH /api/publish/admin/controls
        if (request.method === 'PATCH' && pathname === '/api/publish/admin/controls') {
          const current = await getPlatformControls(env);
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const servicePaused =
            typeof body.servicePaused === 'boolean' ? body.servicePaused : current.servicePaused;
          const uploadsPaused =
            typeof body.uploadsPaused === 'boolean' ? body.uploadsPaused : current.uploadsPaused;
          const pauseMessage =
            typeof body.pauseMessage === 'string'
              ? cleanText(body.pauseMessage, 240) || current.pauseMessage
              : current.pauseMessage;
          const storageAlertPercent =
            typeof body.storageAlertPercent === 'number' && Number.isFinite(body.storageAlertPercent)
              ? Math.max(10, Math.min(99, Math.round(body.storageAlertPercent)))
              : current.storageAlertPercent;
          const storageStopPercentRaw =
            typeof body.storageStopPercent === 'number' && Number.isFinite(body.storageStopPercent)
              ? Math.max(20, Math.min(100, Math.round(body.storageStopPercent)))
              : current.storageStopPercent;
          const storageStopPercent = Math.max(storageAlertPercent, storageStopPercentRaw);
          const autoStopOnStorage =
            typeof body.autoStopOnStorage === 'boolean'
              ? body.autoStopOnStorage
              : current.autoStopOnStorage;
          let storageQuotaOverrideBytes = current.storageQuotaOverrideBytes;
          if (body.storageQuotaOverrideBytes === null) {
            storageQuotaOverrideBytes = null;
          } else if (
            typeof body.storageQuotaOverrideBytes === 'number' &&
            Number.isFinite(body.storageQuotaOverrideBytes) &&
            body.storageQuotaOverrideBytes >= 10 * 1024 * 1024
          ) {
            storageQuotaOverrideBytes = Math.round(body.storageQuotaOverrideBytes);
          }

          const now = new Date().toISOString();
          await env.DB.prepare(
            `UPDATE platform_controls SET
               service_paused = ?, uploads_paused = ?, pause_message = ?,
               storage_alert_percent = ?, storage_stop_percent = ?,
               auto_stop_on_storage = ?, storage_quota_override_bytes = ?, updated_at = ?
             WHERE id = 1`
          )
            .bind(
              servicePaused ? 1 : 0,
              uploadsPaused ? 1 : 0,
              pauseMessage,
              storageAlertPercent,
              storageStopPercent,
              autoStopOnStorage ? 1 : 0,
              storageQuotaOverrideBytes,
              now
            )
            .run();

          return jsonResponse({ controls: await getPlatformControls(env) }, 200, cors);
        }

        // GET /api/publish/admin/storage/files (largest files first for cleanup)
        if (request.method === 'GET' && pathname === '/api/publish/admin/storage/files') {
          const res = await env.DB.prepare(
            `SELECT id, title, author_display_name, status, visibility, package_key, cover_key,
                    cover_mime, encrypted_size_bytes, page_count, chapter_count, updated_at, published_at
             FROM books ORDER BY encrypted_size_bytes DESC, updated_at DESC`
          ).all<Record<string, unknown>>();
          const usedBytes = await getTotalStorageUsed(env);
          const files = (res.results || []).map((r) => ({
            bookId: String(r.id),
            title: String(r.title),
            authorName: String(r.author_display_name),
            status: String(r.status),
            visibility: r.visibility === 'unlisted' ? 'private' : 'public',
            packageKey: String(r.package_key || ''),
            coverKey: String(r.cover_key || ''),
            coverMime: String(r.cover_mime || ''),
            sizeBytes: Number(r.encrypted_size_bytes || 0),
            pageCount: Number(r.page_count || 0),
            chapterCount: Number(r.chapter_count || 0),
            publishedAt: String(r.published_at || ''),
            updatedAt: String(r.updated_at || ''),
          }));
          return jsonResponse({ usedBytes, totalFiles: files.length, files }, 200, cors);
        }

        // GET /api/publish/admin/books
        if (request.method === 'GET' && pathname === '/api/publish/admin/books') {
          const q = cleanText(url.searchParams.get('q'), 100).toLowerCase();
          const statusFilter = cleanText(url.searchParams.get('status'), 20);
          const visFilter = cleanText(url.searchParams.get('visibility'), 20);
          const modFilter = cleanText(url.searchParams.get('moderation'), 20);
          const sort = cleanText(url.searchParams.get('sort'), 20) || 'newest';

          const res = await env.DB.prepare('SELECT * FROM books ORDER BY updated_at DESC').all<BookRow>();
          const items = [];
          for (const row of res.results || []) {
            const extra = await getBookExtra(env, row.id);
            const isPrivate = Boolean(extra?.is_private || row.visibility === 'unlisted');
            const modStatus = String(row.moderation_status || 'approved');
            if (statusFilter && row.status !== statusFilter) continue;
            if (visFilter === 'private' && !isPrivate) continue;
            if (visFilter === 'public' && isPrivate) continue;
            if (modFilter && modStatus !== modFilter) continue;
            if (q) {
              const hay = `${row.id} ${row.title} ${row.description} ${row.author_display_name} ${row.category} ${row.language}`.toLowerCase();
              if (!hay.includes(q)) continue;
            }
            const analytics = await getBookAnalytics(env, row.id);
            items.push({
              ...enrichBook(row, extra, analytics),
              isPrivate,
              moderationStatus: modStatus,
              isFeatured: Number(row.is_featured || 0) === 1,
              packageKey: row.package_key,
              coverKey: row.cover_key,
              shareToken: extra?.share_token || undefined,
              readUrl: buildShareUrl(env, row.id, isPrivate, extra?.share_token || null),
              analytics,
            });
          }

          if (sort === 'largest') {
            items.sort((a, b) => b.encryptedSizeBytes - a.encryptedSizeBytes);
          } else if (sort === 'most_read') {
            items.sort((a, b) => (b.analytics?.totalViews || 0) - (a.analytics?.totalViews || 0));
          } else if (sort === 'oldest') {
            items.sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
          }

          return jsonResponse({ books: items, total: items.length }, 200, cors);
        }

        // POST /api/publish/admin/books/bulk-delete
        if (request.method === 'POST' && pathname === '/api/publish/admin/books/bulk-delete') {
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const ids = (Array.isArray(body.bookIds) ? body.bookIds : [])
            .map((v) => cleanText(v, 64))
            .filter((v) => ID_PATTERN.test(v))
            .slice(0, 50);
          if (ids.length === 0) {
            return jsonResponse({ error: 'Provide at least one valid bookId.' }, 400, cors);
          }
          let deletedCount = 0;
          let freedBytes = 0;
          const failedIds: string[] = [];
          for (const id of ids) {
            const out = await hardDeleteBookAndFiles(env, id);
            if (out.deleted) {
              deletedCount += 1;
              freedBytes += out.freedBytes;
            } else {
              failedIds.push(id);
            }
          }
          return jsonResponse({ deletedCount, freedBytes, failedIds }, 200, cors);
        }

        // PATCH / DELETE /api/publish/admin/books/:bookId
        const adminBookMatch = pathname.match(/^\/api\/publish\/admin\/books\/([^/]+)$/);
        if (adminBookMatch) {
          const bookId = decodeURIComponent(adminBookMatch[1]);
          if (!ID_PATTERN.test(bookId)) {
            return jsonResponse({ error: 'Invalid book ID.' }, 400, cors);
          }

          if (request.method === 'DELETE') {
            const out = await hardDeleteBookAndFiles(env, bookId);
            if (!out.deleted) {
              return jsonResponse({ error: out.error || 'Book not found.' }, 404, cors);
            }
            return jsonResponse(out, 200, cors);
          }

          if (request.method === 'PATCH') {
            const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
              .bind(bookId)
              .first<BookRow>();
            if (!row) {
              return jsonResponse({ error: 'Book not found.' }, 404, cors);
            }
            const extra = await getBookExtra(env, bookId);
            const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
            const nextStatus =
              body.status === 'published' || body.status === 'unpublished'
                ? body.status
                : row.status;
            const nextMod =
              body.moderationStatus === 'approved' ||
              body.moderationStatus === 'pending' ||
              body.moderationStatus === 'removed'
                ? body.moderationStatus
                : String(row.moderation_status || 'approved');
            const nextFeatured =
              typeof body.isFeatured === 'boolean'
                ? body.isFeatured
                  ? 1
                  : 0
                : Number(row.is_featured || 0);
            const isPrivate =
              body.visibility === 'private' || body.visibility === 'unlisted'
                ? true
                : body.visibility === 'public'
                  ? false
                  : Boolean(extra?.is_private || row.visibility === 'unlisted');
            const nextVis: 'public' | 'unlisted' = isPrivate ? 'unlisted' : 'public';
            const now = new Date().toISOString();

            let shareToken = extra?.share_token || null;
            if (isPrivate && (!shareToken || body.regenerateShareToken === true)) {
              shareToken = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)));
            } else if (!isPrivate) {
              shareToken = null;
            }

            await env.DB.prepare(
              `UPDATE books SET status = ?, moderation_status = ?, is_featured = ?,
               visibility = ?, updated_at = ? WHERE id = ?`
            )
              .bind(nextStatus, nextMod, nextFeatured, nextVis, now, bookId)
              .run();

            await env.DB.prepare(
              `INSERT INTO book_extra (book_id, owner_id, is_private, share_token, content_format, paper_theme, subtitle, end_note, pricing_mode, price_cents, currency, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(book_id) DO UPDATE SET
                 is_private = excluded.is_private,
                 share_token = excluded.share_token,
                 updated_at = excluded.updated_at`
            )
              .bind(
                bookId,
                extra?.owner_id || null,
                isPrivate ? 1 : 0,
                shareToken,
                extra?.content_format || 'plain-json',
                extra?.paper_theme || 'ivory',
                extra?.subtitle || '',
                extra?.end_note || 'THE END',
                extra?.pricing_mode || 'free',
                Number(extra?.price_cents || 0),
                extra?.currency || 'INR',
                now
              )
              .run();

            const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
              .bind(bookId)
              .first<BookRow>();
            const updatedExtra = await getBookExtra(env, bookId);
            const analytics = await getBookAnalytics(env, bookId);
            return jsonResponse(
              {
                book: {
                  ...enrichBook(updated!, updatedExtra, analytics),
                  isPrivate,
                  moderationStatus: nextMod,
                  isFeatured: nextFeatured === 1,
                  shareToken: shareToken || undefined,
                  readUrl: buildShareUrl(env, bookId, isPrivate, shareToken),
                },
              },
              200,
              cors
            );
          }
        }

        return jsonResponse({ error: 'Admin endpoint not found.' }, 404, cors);
      }

      // GET /api/publish/config
      if (request.method === 'GET' && pathname === '/api/publish/config') {
        await ensureExtensionTables(env);
        const controls = await getPlatformControls(env);
        const storageUsedBytes = await getTotalStorageUsed(env);
        const effectiveQuotaBytes = controls.storageQuotaOverrideBytes || STORAGE_QUOTA_BYTES;
        const usedPercent =
          effectiveQuotaBytes > 0
            ? Number(((storageUsedBytes / effectiveQuotaBytes) * 100).toFixed(2))
            : 0;
        return jsonResponse(
          {
            maxPackageBytes: MAX_PACKAGE_BYTES,
            maxCoverBytes: MAX_COVER_BYTES,
            storageQuotaBytes: effectiveQuotaBytes,
            storageUsedBytes,
            storageUsedPercent: usedPercent,
            storageAlertPercent: controls.storageAlertPercent,
            storageStopPercent: controls.storageStopPercent,
            storageAlertActive: usedPercent >= controls.storageAlertPercent,
            storageStopActive:
              controls.autoStopOnStorage && usedPercent >= controls.storageStopPercent,
            servicePaused: controls.servicePaused,
            uploadsPaused: controls.uploadsPaused,
            pauseMessage:
              controls.servicePaused || controls.uploadsPaused ? controls.pauseMessage : undefined,
            packageFormat: 'chithrika-cpbk',
            packageVersion: 1,
            cipher: 'AES-256-GCM',
            categories: Array.from(SAFE_CATEGORIES),
            languages: Array.from(SAFE_LANGUAGES),
          },
          200,
          cors
        );
      }

      // GET /api/publish/discover (real D1 metrics only — zero invented numbers)
      if (request.method === 'GET' && pathname === '/api/publish/discover') {
        const res = await env.DB.prepare(
          `SELECT * FROM books
           WHERE status = 'published' AND visibility = 'public' AND COALESCE(moderation_status, 'approved') = 'approved'
           ORDER BY published_at DESC`
        ).all<BookRow>();
        const rows = res.results || [];
        const publicBooks = rows.map(toPublicBook);

        const recentlyPublished = publicBooks.slice(0, 8);
        const popularDiscoveries = [...publicBooks]
          .filter((b) => b.readCount > 0)
          .sort((a, b) => b.readCount - a.readCount || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
          .slice(0, 8);
        const featuredNovels = [...rows]
          .filter((r) => Number(r.is_featured) === 1 || NOVEL_CATEGORIES.has(r.category))
          .sort((a, b) => Number(b.is_featured || 0) - Number(a.is_featured || 0) || b.read_count - a.read_count || Date.parse(b.published_at) - Date.parse(a.published_at))
          .slice(0, 8)
          .map(toPublicBook);
        const featuredAuthors = buildAuthorsFromRows(rows).slice(0, 6);

        return jsonResponse(
          {
            recentlyPublished,
            popularDiscoveries,
            featuredNovels,
            featuredAuthors,
            totalPublicBooks: publicBooks.length,
          },
          200,
          cors
        );
      }

      // GET /api/publish/books
      if (request.method === 'GET' && pathname === '/api/publish/books') {
        const q = cleanText(url.searchParams.get('q'), 120).toLowerCase();
        const category = cleanText(url.searchParams.get('category'), 60);
        const language = cleanText(url.searchParams.get('language'), 40);
        const author = cleanText(url.searchParams.get('author'), 80).toLowerCase();
        const sort = cleanText(url.searchParams.get('sort'), 20);

        const res = await env.DB.prepare(
          `SELECT * FROM books
           WHERE status = 'published' AND visibility = 'public' AND COALESCE(moderation_status, 'approved') = 'approved'
           ORDER BY published_at DESC`
        ).all<BookRow>();
        const filtered = (res.results || [])
          .filter((row) => {
            if (category && category !== 'All' && row.category !== category) return false;
            if (language && language !== 'All' && row.language !== language) return false;
            if (author && row.author_slug !== author) return false;
            if (q) {
              const tags = JSON.parse(row.tags_json || '[]') as string[];
              const hay = [
                row.title,
                row.description,
                row.author_display_name,
                row.category,
                row.language,
                ...tags,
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
        }

        return jsonResponse({ books: filtered, total: filtered.length }, 200, cors);
      }

      // GET /api/publish/authors
      if (request.method === 'GET' && pathname === '/api/publish/authors') {
        const res = await env.DB.prepare(
          `SELECT * FROM books
           WHERE status = 'published' AND visibility = 'public' AND COALESCE(moderation_status, 'approved') = 'approved'
           ORDER BY published_at DESC`
        ).all<BookRow>();
        const authors = buildAuthorsFromRows(res.results || []);
        return jsonResponse({ authors }, 200, cors);
      }

      // GET /api/publish/authors/:slug
      const authorMatch = pathname.match(/^\/api\/publish\/authors\/([^/]+)$/);
      if (request.method === 'GET' && authorMatch) {
        const slug = cleanText(decodeURIComponent(authorMatch[1]), 60).toLowerCase();
        const res = await env.DB.prepare(
          `SELECT * FROM books
           WHERE status = 'published' AND visibility = 'public' AND COALESCE(moderation_status, 'approved') = 'approved' AND author_slug = ?
           ORDER BY published_at DESC`
        )
          .bind(slug)
          .all<BookRow>();
        const rows = res.results || [];
        if (rows.length === 0) {
          return jsonResponse({ error: 'Author profile not found.' }, 404, cors);
        }
        const newest = toPublicBook(rows[0]);
        return jsonResponse(
          {
            author: {
              slug: newest.author.slug,
              displayName: newest.author.displayName,
              bio: newest.author.bio,
              contact: newest.author.contact,
              bookCount: rows.length,
              books: rows.map(toPublicBook),
            },
          },
          200,
          cors
        );
      }

      // Book routes: /api/publish/books/:bookId(/package|/cover|/content|/analytics|/track)?
      const bookRoute = pathname.match(/^\/api\/publish\/books\/([^/]+)(?:\/(package|cover|content|analytics|track))?$/);
      if (bookRoute) {
        const bookId = decodeURIComponent(bookRoute[1]);
        const sub = bookRoute[2];
        if (!ID_PATTERN.test(bookId)) {
          return jsonResponse({ error: 'Invalid book ID.' }, 400, cors);
        }
        if (request.method === 'GET' && (sub === 'content' || sub === 'package')) {
          const controls = await getPlatformControls(env);
          if (controls.servicePaused) {
            return jsonResponse({ error: controls.pauseMessage, servicePaused: true }, 503, cors);
          }
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row) return jsonResponse({ error: 'Book not found.' }, 404, cors);
        const extra = await getBookExtra(env, bookId);
        const isPrivate = extra ? Number(extra.is_private) === 1 : row.visibility !== 'public';
        const providedToken = cleanText(url.searchParams.get('token'), 96);

        const canAccessPrivate = async (tokenOverride?: string): Promise<boolean> => {
          if (!isPrivate) return true;
          const candidate = tokenOverride || providedToken;
          if (extra?.share_token && candidate && (await timingSafeEqualDigestStrings(candidate, extra.share_token))) {
            return true;
          }
          const author = await getAuthenticatedAuthor(request, env);
          return Boolean(author && extra?.owner_id && author.id === extra.owner_id);
        };

        // POST /api/publish/books/:bookId/track — record IP-hashed unique viewer and pages seen
        if (request.method === 'POST' && sub === 'track') {
          if (!checkRateLimit('track', ip, 180, 60_000)) {
            return jsonResponse({ error: 'Too many analytics updates.' }, 429, cors);
          }
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const bodyToken = cleanText(body.token, 96);
          if (!(await canAccessPrivate(bodyToken))) {
            return jsonResponse({ error: 'Unauthorized.' }, 403, cors);
          }
          const event = body.event === 'page' ? 'page' : 'view';
          const now = new Date().toISOString();
          const ipHash = await hashViewerIp(bookId, ip, env);

          if (event === 'view') {
            await env.DB.prepare(
              `INSERT INTO book_viewers (book_id, ip_hash, view_count, first_viewed_at, last_viewed_at)
               VALUES (?, ?, 1, ?, ?)
               ON CONFLICT(book_id, ip_hash) DO UPDATE SET
                 view_count = view_count + 1,
                 last_viewed_at = excluded.last_viewed_at`
            )
              .bind(bookId, ipHash, now, now)
              .run();
            await env.DB.prepare('UPDATE books SET read_count = read_count + 1 WHERE id = ?')
              .bind(bookId)
              .run();
            await env.DB.prepare(
              'UPDATE platform_stats SET total_read_requests = total_read_requests + 1, updated_at = ? WHERE id = 1'
            )
              .bind(now)
              .run();
          } else {
            const pageIndex = Math.max(0, Math.min(2000, Math.floor(Number(body.pageIndex) || 0)));
            await env.DB.prepare(
              `INSERT INTO book_viewers (book_id, ip_hash, view_count, first_viewed_at, last_viewed_at)
               VALUES (?, ?, 1, ?, ?)
               ON CONFLICT(book_id, ip_hash) DO UPDATE SET
                 last_viewed_at = excluded.last_viewed_at`
            )
              .bind(bookId, ipHash, now, now)
              .run();
            await env.DB.prepare(
              `INSERT INTO book_page_views (book_id, ip_hash, page_index, view_count, last_viewed_at)
               VALUES (?, ?, ?, 1, ?)
               ON CONFLICT(book_id, ip_hash, page_index) DO UPDATE SET
                 view_count = view_count + 1,
                 last_viewed_at = excluded.last_viewed_at`
            )
              .bind(bookId, ipHash, pageIndex, now)
              .run();
          }

          const analytics = await getBookAnalytics(env, bookId);
          return jsonResponse({ analytics }, 200, cors);
        }

        if (request.method === 'GET') {
          if (row.status !== 'published' || (row.moderation_status && row.moderation_status !== 'approved')) {
            const author = await getAuthenticatedAuthor(request, env);
            if (!author || !extra?.owner_id || author.id !== extra.owner_id) {
              return jsonResponse({ error: 'This publication is currently unpublished.' }, 403, cors);
            }
          }

          if (sub === 'analytics') {
            if (!(await canAccessPrivate())) {
              return jsonResponse({ error: 'Analytics are private for this book.' }, 403, cors);
            }
            const analytics = await getBookAnalytics(env, bookId);
            return jsonResponse({ analytics }, 200, cors);
          }

          if (!sub) {
            if (!(await canAccessPrivate())) {
              return jsonResponse({ error: 'This book requires a valid private share link.' }, 403, cors);
            }
            const analytics = await getBookAnalytics(env, bookId);
            return jsonResponse({ book: enrichBook(row, extra, analytics) }, 200, cors);
          }

          if (sub === 'cover') {
            const obj = await env.BOOKS.get(row.cover_key);
            if (!obj) return new Response(null, { status: 404, headers: cors });
            return new Response(await obj.arrayBuffer(), {
              status: 200,
              headers: {
                'Content-Type': row.cover_mime,
                'Cache-Control': isPrivate ? 'private, max-age=120' : 'public, max-age=300',
                ...cors,
              },
            });
          }

          if (sub === 'content') {
            if (!checkRateLimit('read-content', ip, 120, 60_000)) {
              return jsonResponse({ error: 'Too many requests.' }, 429, cors);
            }
            if (!(await canAccessPrivate())) {
              return jsonResponse({ error: 'A valid private link is required to read this book.' }, 403, cors);
            }
            const obj = await env.BOOKS.get(row.package_key);
            if (!obj) return jsonResponse({ error: 'Book content is unavailable.' }, 404, cors);
            const rawText = await obj.text();
            const parsed = JSON.parse(rawText);
            const analytics = await getBookAnalytics(env, bookId);
            const isPlain = extra?.content_format !== 'cpbk-v1' && parsed?.format !== 'chithrika-cpbk';
            return new Response(
              JSON.stringify({
                book: enrichBook(row, extra, analytics),
                content: isPlain ? parsed : null,
                envelope: isPlain ? null : parsed,
                analytics,
              }),
              {
                status: 200,
                headers: {
                  'Content-Type': 'application/json; charset=utf-8',
                  'Cache-Control': 'private, no-store',
                  ...(isPrivate ? { 'X-Robots-Tag': 'noindex, noarchive' } : {}),
                  ...cors,
                },
              }
            );
          }

          if (sub === 'package') {
            if (!checkRateLimit('read-pkg', ip, 90, 60_000)) {
              return jsonResponse({ error: 'Too many requests.' }, 429, cors);
            }
            if (!(await canAccessPrivate())) {
              return jsonResponse({ error: 'Unauthorized.' }, 403, cors);
            }
            const obj = await env.BOOKS.get(row.package_key);
            if (!obj) return jsonResponse({ error: 'Book package is unavailable.' }, 404, cors);

            const now = new Date().toISOString();
            const ipHash = await hashViewerIp(bookId, ip, env);
            await env.DB.prepare(
              `INSERT INTO book_viewers (book_id, ip_hash, view_count, first_viewed_at, last_viewed_at)
               VALUES (?, ?, 1, ?, ?)
               ON CONFLICT(book_id, ip_hash) DO UPDATE SET
                 view_count = view_count + 1,
                 last_viewed_at = excluded.last_viewed_at`
            )
              .bind(bookId, ipHash, now, now)
              .run();
            await env.DB.prepare('UPDATE books SET read_count = read_count + 1 WHERE id = ?')
              .bind(bookId)
              .run();
            await env.DB.prepare(
              'UPDATE platform_stats SET total_read_requests = total_read_requests + 1, updated_at = ? WHERE id = 1'
            )
              .bind(now)
              .run();

            return new Response(await obj.arrayBuffer(), {
              status: 200,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'private, no-store',
                'X-Chithrika-Integrity': row.ciphertext_sha256,
                ...cors,
              },
            });
          }
        }
      }

      // POST /api/publish/books — supports simple direct publishing (NO key/SHA needed) and legacy .cpbk
      if (request.method === 'POST' && pathname === '/api/publish/books') {
        await ensureExtensionTables(env);
        const controls = await getPlatformControls(env);
        if (controls.servicePaused || controls.uploadsPaused) {
          return jsonResponse(
            { error: controls.pauseMessage, servicePaused: true },
            503,
            cors
          );
        }
        if (!checkRateLimit('publish', ip, 16, 10 * 60_000)) {
          return jsonResponse({ error: 'Too many publish attempts. Wait a moment.' }, 429, cors);
        }
        const ownerAccount = await getAuthenticatedAuthor(request, env);
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const title = cleanText(body.title, 120);
        const subtitle = cleanText(body.subtitle, 160);
        const description = cleanText(body.description, 600);
        const endNote = cleanText(body.endNote, 120) || 'THE END';
        const category = cleanText(body.category, 60);
        const language = cleanText(body.language, 40);
        const isPrivate =
          body.visibility === 'private' || body.visibility === 'unlisted' || body.isPrivate === true;
        const visibility: 'public' | 'unlisted' = isPrivate ? 'unlisted' : 'public';
        const tags = (Array.isArray(body.tags) ? body.tags : [])
          .map((t) => cleanText(t, 28))
          .filter(Boolean)
          .slice(0, 8);
        const authorRaw = (body.author && typeof body.author === 'object'
          ? body.author
          : {}) as Record<string, unknown>;
        const displayName =
          cleanText(authorRaw.displayName, 80) || ownerAccount?.display_name || '';
        const bio = cleanText(authorRaw.bio, 400) || ownerAccount?.bio || '';
        const paperTheme = normalizePaperTone(
          body.paperTheme || (body.content as Record<string, unknown> | undefined)?.paperTone
        );
        const status: 'published' | 'unpublished' =
          body.status === 'unpublished' ? 'unpublished' : 'published';

        if (title.length < 2 || displayName.length < 2) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Book title and author name are required.' }, 400, cors);
        }
        if (!SAFE_CATEGORIES.has(category) || !SAFE_LANGUAGES.has(language)) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Please select a valid category and language.' }, 400, cors);
        }

        const cover = parseCoverDataUrl(body.coverDataUrl, MAX_COVER_BYTES);
        if (!cover) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Cover must be JPEG, PNG, or WebP within 5 MB.' }, 400, cors);
        }

        const isLegacyEncrypted = Boolean(body.encryptedPackage && !body.content);
        let storedBytes: Uint8Array;
        let pageCount = 1;
        let chapterCount = 1;
        let checksum = '';
        let settingsObj: Record<string, unknown>;
        let contentFormat: 'plain-json' | 'cpbk-v1' = 'plain-json';

        if (isLegacyEncrypted) {
          const pkg = await sanitizeEnvelope(body.encryptedPackage, MAX_PACKAGE_BYTES);
          if (!pkg) {
            await bumpFailedUpload(env);
            return jsonResponse({ error: 'Invalid encrypted package.' }, 400, cors);
          }
          storedBytes = pkg.encoded;
          pageCount = pkg.pageCount;
          chapterCount = pkg.chapterCount;
          checksum = pkg.ciphertextSha256;
          settingsObj = pkg.settings;
          contentFormat = 'cpbk-v1';
        } else {
          const built = sanitizeSimpleContent(body.content || { chapters: body.chapters || [] }, {
            title,
            subtitle,
            authorName: displayName,
            language,
            category,
            endNote,
            paperTone: paperTheme,
          });
          if (!built) {
            await bumpFailedUpload(env);
            return jsonResponse({ error: 'Book content is required.' }, 400, cors);
          }
          storedBytes = new TextEncoder().encode(
            JSON.stringify({ ...built.payload, editableChapters: built.editableChapters })
          );
          if (storedBytes.byteLength > MAX_PACKAGE_BYTES) {
            await bumpFailedUpload(env);
            return jsonResponse({ error: 'Book content exceeds configured size limit.' }, 413, cors);
          }
          pageCount = built.pageCount;
          chapterCount = built.chapterCount;
          checksum = await sha256Hex(storedBytes);
          settingsObj = built.settings;
        }

        const used = await getTotalStorageUsed(env);
        const effectiveQuotaBytes = controls.storageQuotaOverrideBytes || STORAGE_QUOTA_BYTES;
        const projectedPercent =
          effectiveQuotaBytes > 0 ? ((used + storedBytes.byteLength) / effectiveQuotaBytes) * 100 : 0;
        if (
          used + storedBytes.byteLength > effectiveQuotaBytes ||
          (controls.autoStopOnStorage && projectedPercent >= controls.storageStopPercent)
        ) {
          await bumpFailedUpload(env);
          return jsonResponse(
            {
              error: `Storage limit reached (${controls.storageStopPercent}% safety cap). New uploads are temporarily paused.`,
              storageStopped: true,
            },
            507,
            cors
          );
        }

        const bookId = `bk_${bytesToHex(crypto.getRandomValues(new Uint8Array(5)))}`;
        const managementToken = randomToken('chk', 28);
        const recoveryCode = randomToken('rec', 18);
        const shareToken = isPrivate
          ? bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)))
          : null;
        const packageKey = contentFormat === 'cpbk-v1' ? `packages/${bookId}.cpbk` : `books/${bookId}.json`;
        const coverKey = `covers/${bookId}.${cover.ext}`;
        const authorSlug = slugifyAuthor(displayName);

        await env.BOOKS.put(packageKey, storedBytes, {
          httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
        });
        await env.BOOKS.put(coverKey, cover.bytes, {
          httpMetadata: {
            contentType: cover.mime,
            cacheControl: isPrivate ? 'private, max-age=120' : 'public, max-age=300',
          },
        });

        try {
          const now = new Date().toISOString();
          const contact = buildAuthorContact(authorRaw);
          const privateEmail = cleanText(authorRaw.email, 160);
          const privateContactHash =
            !authorRaw.makeContactPublic && privateEmail ? await hashSecret(privateEmail) : null;

          await env.DB.prepare(
            `INSERT INTO books (
              id, title, description, category, language, tags_json, visibility, status,
              moderation_status, is_featured, edition, cover_version, page_count, chapter_count,
              encrypted_size_bytes, ciphertext_sha256, package_version, settings_json,
              package_key, cover_key, cover_mime, author_slug, author_display_name, author_bio,
              author_preferred_method, author_public_email, author_public_phone,
              author_whatsapp_number, author_social_json, private_contact_hash,
              management_token_hash, recovery_code_hash, published_at, updated_at, read_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0, 1, 1, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
          )
            .bind(
              bookId,
              title,
              description || '',
              category,
              language,
              JSON.stringify(tags),
              visibility,
              status,
              pageCount,
              chapterCount,
              storedBytes.byteLength,
              checksum,
              JSON.stringify(settingsObj),
              packageKey,
              coverKey,
              cover.mime,
              authorSlug,
              displayName,
              bio || null,
              contact.preferredMethod,
              contact.publicEmail,
              contact.publicPhone,
              contact.whatsappNumber,
              contact.socialLinksJson,
              privateContactHash,
              await hashSecret(managementToken),
              await hashSecret(recoveryCode),
              now,
              now
            )
            .run();

          await env.DB.prepare(
            `INSERT INTO book_extra (book_id, owner_id, is_private, share_token, content_format, paper_theme, subtitle, end_note, pricing_mode, price_cents, currency, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'free', 0, 'INR', ?)`
          )
            .bind(
              bookId,
              ownerAccount?.id || null,
              isPrivate ? 1 : 0,
              shareToken,
              contentFormat,
              paperTheme,
              subtitle,
              endNote,
              now
            )
            .run();

          await env.DB.prepare(
            `INSERT INTO authors (slug, display_name, bio, preferred_method, public_email, public_phone, whatsapp_number, social_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(slug) DO UPDATE SET
               display_name = excluded.display_name,
               bio = COALESCE(excluded.bio, authors.bio),
               updated_at = excluded.updated_at`
          )
            .bind(
              authorSlug,
              displayName,
              bio || null,
              contact.preferredMethod,
              contact.publicEmail,
              contact.publicPhone,
              contact.whatsappNumber,
              contact.socialLinksJson,
              now
            )
            .run();

          await env.DB.prepare(
            'UPDATE platform_stats SET total_uploads = total_uploads + 1, updated_at = ? WHERE id = 1'
          )
            .bind(now)
            .run();

          const readPath = isPrivate && shareToken
            ? `/read/private?token=${encodeURIComponent(shareToken)}`
            : `/read/${bookId}`;

          const coverVer = 1;
          return jsonResponse(
            {
              bookId,
              edition: 1,
              readPath,
              detailPath: isPrivate && shareToken ? readPath : `/books/${bookId}`,
              readUrl: buildShareUrl(env, bookId, isPrivate, shareToken),
              coverUrl: `/api/publish/books/${encodeURIComponent(bookId)}/cover?v=${coverVer}`,
              shareToken: shareToken || undefined,
              isPrivate,
              visibility: isPrivate ? 'private' : 'public',
              pageCount,
              chapterCount,
              paperTheme,
              encryptedSizeBytes: storedBytes.byteLength,
              managementToken,
              recoveryCode,
              ...(isLegacyEncrypted ? { ciphertextSha256: checksum } : {}),
            },
            201,
            cors
          );
        } catch {
          await env.BOOKS.delete(packageKey);
          await env.BOOKS.delete(coverKey);
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Publishing failed safely with no leftover files.' }, 500, cors);
        }
      }

      // POST /api/publish/manage/verify
      if (request.method === 'POST' && pathname === '/api/publish/manage/verify') {
        if (!checkRateLimit('manage-verify', ip, 20, 60_000)) {
          return jsonResponse({ error: 'Too many attempts.' }, 429, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const bookId = cleanText(body.bookId, 64);
        const token = cleanText(body.managementToken, 160);
        if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
          return jsonResponse({ error: 'Book ID and valid management token are required.' }, 400, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row || !(await verifySecret(token, row.management_token_hash))) {
          return jsonResponse({ error: 'Invalid book ID or management token.' }, 401, cors);
        }
        return jsonResponse(
          { book: { ...toPublicBook(row), privateContactSaved: Boolean(row.private_contact_hash) } },
          200,
          cors
        );
      }

      // POST /api/publish/manage/recover
      if (request.method === 'POST' && pathname === '/api/publish/manage/recover') {
        if (!checkRateLimit('manage-recover', ip, 8, 10 * 60_000)) {
          return jsonResponse({ error: 'Too many recovery attempts.' }, 429, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const bookId = cleanText(body.bookId, 64);
        const code = cleanText(body.recoveryCode, 160);
        if (!ID_PATTERN.test(bookId) || !code || !code.startsWith('rec_')) {
          return jsonResponse({ error: 'Book ID and valid recovery code are required.' }, 400, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row || !(await verifySecret(code, row.recovery_code_hash))) {
          return jsonResponse({ error: 'Invalid book ID or recovery code.' }, 401, cors);
        }
        const nextToken = randomToken('chk', 28);
        await env.DB.prepare(
          'UPDATE books SET management_token_hash = ?, updated_at = ? WHERE id = ?'
        )
          .bind(await hashSecret(nextToken), new Date().toISOString(), bookId)
          .run();
        return jsonResponse(
          {
            bookId,
            managementToken: nextToken,
            warning: 'Previous management token has been revoked. Save this new token securely.',
          },
          200,
          cors
        );
      }

      // PATCH / PUT / DELETE /api/publish/manage/books/:bookId(/(edition|cover))?
      const manageMatch = pathname.match(/^\/api\/publish\/manage\/books\/([^/]+)(?:\/(edition|cover))?$/);
      if (manageMatch) {
        const bookId = decodeURIComponent(manageMatch[1]);
        const sub = manageMatch[2];
        const token = extractBearer(request);
        if (!ID_PATTERN.test(bookId) || !token || !token.startsWith('chk_')) {
          return jsonResponse({ error: 'Missing book ID or valid author management token.' }, 401, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row || !(await verifySecret(token, row.management_token_hash))) {
          return jsonResponse({ error: 'Unauthorized management token.' }, 401, cors);
        }

        if (request.method === 'PATCH' && !sub) {
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const existingExtra = await getBookExtra(env, bookId);
          const title = body.title !== undefined ? cleanText(body.title, 120) : row.title;
          const description =
            body.description !== undefined ? cleanText(body.description, 600) : row.description;
          const category = body.category !== undefined ? cleanText(body.category, 60) : row.category;
          const language = body.language !== undefined ? cleanText(body.language, 40) : row.language;
          const tagsJson = Array.isArray(body.tags)
            ? JSON.stringify(body.tags.map((t) => cleanText(t, 28)).filter(Boolean).slice(0, 8))
            : row.tags_json;

          const hasVisibilityPatch =
            body.visibility === 'public' ||
            body.visibility === 'unlisted' ||
            body.visibility === 'private' ||
            typeof body.isPrivate === 'boolean';
          const isPrivate = hasVisibilityPatch
            ? body.visibility === 'private' || body.visibility === 'unlisted' || body.isPrivate === true
            : Boolean(existingExtra?.is_private || row.visibility === 'unlisted');
          const visibility: 'public' | 'unlisted' = isPrivate ? 'unlisted' : 'public';

          const status =
            body.status === 'published' || body.status === 'unpublished'
              ? body.status
              : row.status;

          const subtitle =
            body.subtitle !== undefined ? cleanText(body.subtitle, 160) : existingExtra?.subtitle || '';
          const endNote =
            body.endNote !== undefined
              ? cleanText(body.endNote, 120) || 'THE END'
              : existingExtra?.end_note || 'THE END';
          const paperTheme =
            body.paperTheme !== undefined
              ? normalizePaperTone(body.paperTheme)
              : normalizePaperTone(existingExtra?.paper_theme);
          const pricingMode =
            body.pricingMode === 'paid' || body.pricingMode === 'free'
              ? body.pricingMode
              : existingExtra?.pricing_mode === 'paid'
                ? 'paid'
                : 'free';
          const priceCents =
            typeof body.priceCents === 'number' && Number.isFinite(body.priceCents) && body.priceCents >= 0
              ? Math.round(body.priceCents)
              : Number(existingExtra?.price_cents || 0);
          const currency =
            body.currency !== undefined
              ? cleanText(body.currency, 8).toUpperCase() || 'INR'
              : existingExtra?.currency || 'INR';

          if (title.length < 2 || !SAFE_CATEGORIES.has(category) || !SAFE_LANGUAGES.has(language)) {
            return jsonResponse({ error: 'Invalid metadata fields.' }, 400, cors);
          }

          let authorDisplayName = row.author_display_name;
          let authorSlug = row.author_slug;
          let authorBio = row.author_bio;
          let pref = row.author_preferred_method;
          let email = row.author_public_email;
          let phone = row.author_public_phone;
          let whatsapp = row.author_whatsapp_number;
          let socialJson = row.author_social_json;

          if (body.author && typeof body.author === 'object') {
            const a = body.author as Record<string, unknown>;
            if (a.displayName !== undefined) {
              const nextName = cleanText(a.displayName, 80);
              if (nextName.length >= 2) {
                authorDisplayName = nextName;
                authorSlug = slugifyAuthor(nextName);
              }
            }
            if (a.bio !== undefined) authorBio = cleanText(a.bio, 400) || null;
            if (a.makeContactPublic !== undefined) {
              const c = buildAuthorContact(a);
              pref = c.preferredMethod;
              email = c.publicEmail;
              phone = c.publicPhone;
              whatsapp = c.whatsappNumber;
              socialJson = c.socialLinksJson;
            }
          }

          const now = new Date().toISOString();
          let shareToken = existingExtra?.share_token || null;
          if (isPrivate) {
            if (!shareToken || body.regenerateShareToken === true) {
              shareToken = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)));
            }
          } else {
            shareToken = null;
          }

          let nextCoverKey = row.cover_key;
          let nextCoverMime = row.cover_mime;
          let coverVersionInc = 0;
          if (typeof body.coverDataUrl === 'string' && body.coverDataUrl.length > 0) {
            const cover = parseCoverDataUrl(body.coverDataUrl, MAX_COVER_BYTES);
            if (!cover) {
              return jsonResponse({ error: 'Cover must be JPEG, PNG, or WebP within size limits.' }, 400, cors);
            }
            nextCoverKey = `covers/${bookId}.${cover.ext}`;
            nextCoverMime = cover.mime;
            await env.BOOKS.put(nextCoverKey, cover.bytes, {
              httpMetadata: {
                contentType: cover.mime,
                cacheControl: isPrivate ? 'private, max-age=120' : 'public, max-age=300',
              },
            });
            if (row.cover_key !== nextCoverKey) {
              await env.BOOKS.delete(row.cover_key);
            }
            coverVersionInc = 1;
          }

          let nextEdition = row.edition;
          let nextPageCount = row.page_count;
          let nextChapterCount = row.chapter_count;
          let nextSizeBytes = row.encrypted_size_bytes;
          let nextChecksum = row.ciphertext_sha256;
          let nextSettingsJson = row.settings_json;
          let nextPackageKey = row.package_key;
          let nextContentFormat = existingExtra?.content_format || 'plain-json';

          if (body.content && typeof body.content === 'object') {
            const built = sanitizeSimpleContent(body.content, {
              title,
              subtitle,
              authorName: authorDisplayName,
              language,
              category,
              endNote,
              paperTone: paperTheme,
            });
            if (!built) {
              return jsonResponse({ error: 'Invalid book content.' }, 400, cors);
            }
            const storedBytes = new TextEncoder().encode(
              JSON.stringify({ ...built.payload, editableChapters: built.editableChapters })
            );
            if (storedBytes.byteLength > MAX_PACKAGE_BYTES) {
              return jsonResponse({ error: 'Book content exceeds configured size limit.' }, 413, cors);
            }
            const used = await getTotalStorageUsed(env);
            if (used - row.encrypted_size_bytes + storedBytes.byteLength > STORAGE_QUOTA_BYTES) {
              return jsonResponse({ error: 'Storage quota exceeded.' }, 507, cors);
            }
            nextPackageKey = `books/${bookId}.json`;
            await env.BOOKS.put(nextPackageKey, storedBytes, {
              httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
            });
            if (row.package_key !== nextPackageKey) {
              await env.BOOKS.delete(row.package_key);
            }
            nextEdition = row.edition + 1;
            nextPageCount = built.pageCount;
            nextChapterCount = built.chapterCount;
            nextSizeBytes = storedBytes.byteLength;
            nextChecksum = await sha256Hex(storedBytes);
            nextSettingsJson = JSON.stringify(built.settings);
            nextContentFormat = 'plain-json';
          }

          await env.DB.prepare(
            `UPDATE books SET title = ?, description = ?, category = ?, language = ?, tags_json = ?,
             visibility = ?, status = ?, edition = ?, cover_version = COALESCE(cover_version, 1) + ?,
             page_count = ?, chapter_count = ?, encrypted_size_bytes = ?, ciphertext_sha256 = ?,
             settings_json = ?, package_key = ?, cover_key = ?, cover_mime = ?,
             author_slug = ?, author_display_name = ?, author_bio = ?, author_preferred_method = ?,
             author_public_email = ?, author_public_phone = ?, author_whatsapp_number = ?,
             author_social_json = ?, updated_at = ? WHERE id = ?`
          )
            .bind(
              title,
              description,
              category,
              language,
              tagsJson,
              visibility,
              status,
              nextEdition,
              coverVersionInc,
              nextPageCount,
              nextChapterCount,
              nextSizeBytes,
              nextChecksum,
              nextSettingsJson,
              nextPackageKey,
              nextCoverKey,
              nextCoverMime,
              authorSlug,
              authorDisplayName,
              authorBio,
              pref,
              email,
              phone,
              whatsapp,
              socialJson,
              now,
              bookId
            )
            .run();

          await env.DB.prepare(
            `INSERT INTO book_extra (book_id, owner_id, is_private, share_token, content_format, paper_theme, subtitle, end_note, pricing_mode, price_cents, currency, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(book_id) DO UPDATE SET
               is_private = excluded.is_private,
               share_token = excluded.share_token,
               content_format = excluded.content_format,
               paper_theme = excluded.paper_theme,
               subtitle = excluded.subtitle,
               end_note = excluded.end_note,
               pricing_mode = excluded.pricing_mode,
               price_cents = excluded.price_cents,
               currency = excluded.currency,
               updated_at = excluded.updated_at`
          )
            .bind(
              bookId,
              existingExtra?.owner_id || null,
              isPrivate ? 1 : 0,
              shareToken,
              nextContentFormat,
              paperTheme,
              subtitle,
              endNote,
              pricingMode,
              priceCents,
              currency,
              now
            )
            .run();

          if (body.author && typeof body.author === 'object') {
            await env.DB.prepare(
              `INSERT INTO authors (slug, display_name, bio, preferred_method, public_email, public_phone, whatsapp_number, social_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(slug) DO UPDATE SET
                 display_name = excluded.display_name,
                 bio = excluded.bio,
                 preferred_method = excluded.preferred_method,
                 public_email = excluded.public_email,
                 public_phone = excluded.public_phone,
                 whatsapp_number = excluded.whatsapp_number,
                 social_json = excluded.social_json,
                 updated_at = excluded.updated_at`
            )
              .bind(authorSlug, authorDisplayName, authorBio, pref, email, phone, whatsapp, socialJson, now)
              .run();
          }

          const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(bookId)
            .first<BookRow>();
          const updatedExtra = await getBookExtra(env, bookId);
          const analytics = await getBookAnalytics(env, bookId);
          const readUrl = buildShareUrl(env, bookId, isPrivate, shareToken);
          const coverVer = Number(updated?.cover_version || updated?.edition || 1);
          return jsonResponse(
            {
              book: {
                ...enrichBook(updated!, updatedExtra, analytics),
                privateContactSaved: Boolean(updated!.private_contact_hash),
              },
              readUrl,
              shareToken: shareToken || undefined,
              isPrivate,
              coverUrl: `/api/publish/books/${encodeURIComponent(bookId)}/cover?v=${coverVer}`,
              pageCount: nextPageCount,
              chapterCount: nextChapterCount,
              analytics,
            },
            200,
            cors
          );
        }

        if (request.method === 'PUT' && sub === 'cover') {
          if (!checkRateLimit('manage-cover', ip, 15, 10 * 60_000)) {
            return jsonResponse({ error: 'Too many cover updates. Wait a moment.' }, 429, cors);
          }
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const cover = parseCoverDataUrl(body.coverDataUrl, MAX_COVER_BYTES);
          if (!cover) {
            return jsonResponse({ error: 'Cover must be JPEG, PNG, or WebP within size limits.' }, 400, cors);
          }

          const newCoverKey = `covers/${bookId}.${cover.ext}`;
          await env.BOOKS.put(newCoverKey, cover.bytes, {
            httpMetadata: { contentType: cover.mime, cacheControl: 'public, max-age=300' },
          });
          if (row.cover_key !== newCoverKey) {
            await env.BOOKS.delete(row.cover_key);
          }

          const now = new Date().toISOString();
          await env.DB.prepare(
            'UPDATE books SET cover_key = ?, cover_mime = ?, cover_version = COALESCE(cover_version, 1) + 1, updated_at = ? WHERE id = ?'
          )
            .bind(newCoverKey, cover.mime, now, bookId)
            .run();

          const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(bookId)
            .first<BookRow>();
          const updatedExtra = await getBookExtra(env, bookId);
          return jsonResponse(
            { book: { ...enrichBook(updated!, updatedExtra), privateContactSaved: Boolean(updated!.private_contact_hash) } },
            200,
            cors
          );
        }

        if (request.method === 'PUT' && sub === 'edition') {
          const controls = await getPlatformControls(env);
          if (controls.servicePaused || controls.uploadsPaused) {
            return jsonResponse({ error: controls.pauseMessage, servicePaused: true }, 503, cors);
          }
          if (!checkRateLimit('manage-edition', ip, 10, 10 * 60_000)) {
            return jsonResponse({ error: 'Too many edition replacements. Wait a moment.' }, 429, cors);
          }
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const existingExtra = await getBookExtra(env, bookId);
          const now = new Date().toISOString();

          if (body.content && typeof body.content === 'object') {
            const paperTheme = normalizePaperTone(
              body.paperTheme || existingExtra?.paper_theme || (body.content as Record<string, unknown>).paperTone
            );
            const subtitle =
              body.subtitle !== undefined ? cleanText(body.subtitle, 160) : existingExtra?.subtitle || '';
            const endNote =
              body.endNote !== undefined
                ? cleanText(body.endNote, 120) || 'THE END'
                : existingExtra?.end_note || 'THE END';
            const built = sanitizeSimpleContent(body.content, {
              title: row.title,
              subtitle,
              authorName: row.author_display_name,
              language: row.language,
              category: row.category,
              endNote,
              paperTone: paperTheme,
            });
            if (!built) {
              await bumpFailedUpload(env);
              return jsonResponse({ error: 'Invalid book content.' }, 400, cors);
            }
            const storedBytes = new TextEncoder().encode(
              JSON.stringify({ ...built.payload, editableChapters: built.editableChapters })
            );
            if (storedBytes.byteLength > MAX_PACKAGE_BYTES) {
              await bumpFailedUpload(env);
              return jsonResponse({ error: 'Book content exceeds configured size limit.' }, 413, cors);
            }
            const used = await getTotalStorageUsed(env);
            if (used - row.encrypted_size_bytes + storedBytes.byteLength > STORAGE_QUOTA_BYTES) {
              await bumpFailedUpload(env);
              return jsonResponse({ error: 'Storage quota exceeded.' }, 507, cors);
            }
            const nextKey = `books/${bookId}.json`;
            await env.BOOKS.put(nextKey, storedBytes, {
              httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
            });
            if (row.package_key !== nextKey) {
              await env.BOOKS.delete(row.package_key);
            }
            await env.DB.prepare(
              `UPDATE books SET edition = edition + 1, page_count = ?, chapter_count = ?,
               encrypted_size_bytes = ?, ciphertext_sha256 = ?, settings_json = ?, package_key = ?, updated_at = ?
               WHERE id = ?`
            )
              .bind(
                built.pageCount,
                built.chapterCount,
                storedBytes.byteLength,
                await sha256Hex(storedBytes),
                JSON.stringify(built.settings),
                nextKey,
                now,
                bookId
              )
              .run();
            await env.DB.prepare(
              `INSERT INTO book_extra (book_id, owner_id, is_private, share_token, content_format, paper_theme, subtitle, end_note, pricing_mode, price_cents, currency, updated_at)
               VALUES (?, ?, ?, ?, 'plain-json', ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(book_id) DO UPDATE SET
                 content_format = 'plain-json',
                 paper_theme = excluded.paper_theme,
                 subtitle = excluded.subtitle,
                 end_note = excluded.end_note,
                 updated_at = excluded.updated_at`
            )
              .bind(
                bookId,
                existingExtra?.owner_id || null,
                existingExtra?.is_private || (row.visibility === 'unlisted' ? 1 : 0),
                existingExtra?.share_token || null,
                paperTheme,
                subtitle,
                endNote,
                existingExtra?.pricing_mode || 'free',
                Number(existingExtra?.price_cents || 0),
                existingExtra?.currency || 'INR',
                now
              )
              .run();
          } else {
            const pkg = await sanitizeEnvelope(body.encryptedPackage, MAX_PACKAGE_BYTES);
            if (!pkg) {
              await bumpFailedUpload(env);
              return jsonResponse({ error: 'Invalid book package or content.' }, 400, cors);
            }
            const used = await getTotalStorageUsed(env);
            if (used - row.encrypted_size_bytes + pkg.encoded.byteLength > STORAGE_QUOTA_BYTES) {
              await bumpFailedUpload(env);
              return jsonResponse({ error: 'Storage quota exceeded.' }, 507, cors);
            }
            await env.BOOKS.put(row.package_key, pkg.encoded, {
              httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
            });
            await env.DB.prepare(
              `UPDATE books SET edition = edition + 1, page_count = ?, chapter_count = ?,
               encrypted_size_bytes = ?, ciphertext_sha256 = ?, settings_json = ?, updated_at = ?
               WHERE id = ?`
            )
              .bind(
                pkg.pageCount,
                pkg.chapterCount,
                pkg.encoded.byteLength,
                pkg.ciphertextSha256,
                JSON.stringify(pkg.settings),
                now,
                bookId
              )
              .run();
          }

          await env.DB.prepare(
            'UPDATE platform_stats SET total_uploads = total_uploads + 1, updated_at = ? WHERE id = 1'
          )
            .bind(now)
            .run();
          const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(bookId)
            .first<BookRow>();
          const updatedExtra = await getBookExtra(env, bookId);
          return jsonResponse(
            { book: { ...enrichBook(updated!, updatedExtra), privateContactSaved: Boolean(updated!.private_contact_hash) } },
            200,
            cors
          );
        }

        if (request.method === 'DELETE' && !sub) {
          await env.BOOKS.delete(row.package_key);
          await env.BOOKS.delete(row.cover_key);
          await env.DB.prepare('DELETE FROM book_page_views WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM book_viewers WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM book_extra WHERE book_id = ?').bind(bookId).run();
          await env.DB.prepare('DELETE FROM books WHERE id = ?').bind(bookId).run();
          await env.DB.prepare(
            'DELETE FROM authors WHERE slug = ? AND NOT EXISTS (SELECT 1 FROM books WHERE author_slug = ?)'
          )
            .bind(row.author_slug, row.author_slug)
            .run();
          return jsonResponse({ deleted: true, bookId }, 200, cors);
        }
      }

      return jsonResponse({ error: 'API endpoint not found.' }, 404, cors);
    } catch (err) {
      console.error('chithrika-api error:', err instanceof Error ? err.message : String(err));
      return jsonResponse({ error: 'Internal server error.' }, 500, cors);
    }
  },
};
