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
  MAX_PACKAGE_BYTES?: string;
  MAX_COVER_BYTES?: string;
  STORAGE_QUOTA_BYTES?: string;
}

const DEFAULT_PUBLIC_ORIGIN = 'https://chithrika.netlify.app';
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
  const allowedOrigin = normalizeOrigin(env.PUBLIC_ORIGIN || DEFAULT_PUBLIC_ORIGIN);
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

  const allowed = origin === allowedOrigin;
  if (allowed) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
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

      // GET /api/publish/config
      if (request.method === 'GET' && pathname === '/api/publish/config') {
        const storageUsedBytes = await getTotalStorageUsed(env);
        return jsonResponse(
          {
            maxPackageBytes: MAX_PACKAGE_BYTES,
            maxCoverBytes: MAX_COVER_BYTES,
            storageQuotaBytes: STORAGE_QUOTA_BYTES,
            storageUsedBytes,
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

      // Book routes: /api/publish/books/:bookId(/package|/cover)?
      const bookRoute = pathname.match(/^\/api\/publish\/books\/([^/]+)(?:\/(package|cover))?$/);
      if (request.method === 'GET' && bookRoute) {
        const bookId = decodeURIComponent(bookRoute[1]);
        const sub = bookRoute[2];
        if (!ID_PATTERN.test(bookId)) {
          return jsonResponse({ error: 'Invalid book ID.' }, 400, cors);
        }
        const row = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
          .bind(bookId)
          .first<BookRow>();
        if (!row) return jsonResponse({ error: 'Book not found.' }, 404, cors);
        if (row.status !== 'published' || (row.moderation_status && row.moderation_status !== 'approved')) {
          return jsonResponse({ error: 'This publication is currently unpublished.' }, 403, cors);
        }

        if (!sub) {
          return jsonResponse({ book: toPublicBook(row) }, 200, cors);
        }

        if (sub === 'cover') {
          const obj = await env.BOOKS.get(row.cover_key);
          if (!obj) return new Response(null, { status: 404, headers: cors });
          return new Response(await obj.arrayBuffer(), {
            status: 200,
            headers: {
              'Content-Type': row.cover_mime,
              'Cache-Control': 'public, max-age=300',
              ...cors,
            },
          });
        }

        if (sub === 'package') {
          if (!checkRateLimit('read-pkg', ip, 90, 60_000)) {
            return jsonResponse({ error: 'Too many requests.' }, 429, cors);
          }
          const obj = await env.BOOKS.get(row.package_key);
          if (!obj) return jsonResponse({ error: 'Encrypted package is unavailable.' }, 404, cors);

          await env.DB.prepare('UPDATE books SET read_count = read_count + 1 WHERE id = ?')
            .bind(bookId)
            .run();
          await env.DB.prepare(
            'UPDATE platform_stats SET total_read_requests = total_read_requests + 1, updated_at = ? WHERE id = 1'
          )
            .bind(new Date().toISOString())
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

      // POST /api/publish/books
      if (request.method === 'POST' && pathname === '/api/publish/books') {
        if (!checkRateLimit('publish', ip, 12, 10 * 60_000)) {
          return jsonResponse({ error: 'Too many publish attempts. Wait a moment.' }, 429, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const title = cleanText(body.title, 120);
        const description = cleanText(body.description, 600);
        const category = cleanText(body.category, 60);
        const language = cleanText(body.language, 40);
        const visibility: 'public' | 'unlisted' = body.visibility === 'unlisted' ? 'unlisted' : 'public';
        const tags = (Array.isArray(body.tags) ? body.tags : [])
          .map((t) => cleanText(t, 28))
          .filter(Boolean)
          .slice(0, 8);
        const authorRaw = (body.author && typeof body.author === 'object'
          ? body.author
          : {}) as Record<string, unknown>;
        const displayName = cleanText(authorRaw.displayName, 80);
        const bio = cleanText(authorRaw.bio, 400);

        if (title.length < 2 || description.length < 10 || displayName.length < 2) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Title, description, and author name are required.' }, 400, cors);
        }
        if (!SAFE_CATEGORIES.has(category) || !SAFE_LANGUAGES.has(language)) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Please select a valid category and language.' }, 400, cors);
        }

        const cover = parseCoverDataUrl(body.coverDataUrl, MAX_COVER_BYTES);
        if (!cover) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Cover must be JPEG, PNG, or WebP within size limits.' }, 400, cors);
        }

        const pkg = await sanitizeEnvelope(body.encryptedPackage, MAX_PACKAGE_BYTES);
        if (!pkg) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Invalid or corrupted encrypted Chithrika package.' }, 400, cors);
        }

        const used = await getTotalStorageUsed(env);
        if (used + pkg.encoded.byteLength > STORAGE_QUOTA_BYTES) {
          await bumpFailedUpload(env);
          return jsonResponse({ error: 'Storage quota reached.' }, 507, cors);
        }

        const bookId = `bk_${bytesToHex(crypto.getRandomValues(new Uint8Array(5)))}`;
        const managementToken = randomToken('chk', 28);
        const recoveryCode = randomToken('rec', 18);
        const packageKey = `packages/${bookId}.cpbk`;
        const coverKey = `covers/${bookId}.${cover.ext}`;
        const authorSlug = slugifyAuthor(displayName);

        await env.BOOKS.put(packageKey, pkg.encoded, {
          httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
        });
        await env.BOOKS.put(coverKey, cover.bytes, {
          httpMetadata: { contentType: cover.mime, cacheControl: 'public, max-age=300' },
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
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', 'approved', 0, 1, 1, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
          )
            .bind(
              bookId,
              title,
              description,
              category,
              language,
              JSON.stringify(tags),
              visibility,
              pkg.pageCount,
              pkg.chapterCount,
              pkg.encoded.byteLength,
              pkg.ciphertextSha256,
              JSON.stringify(pkg.settings),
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

          return jsonResponse(
            {
              bookId,
              edition: 1,
              readPath: `/read/${bookId}`,
              detailPath: `/books/${bookId}`,
              managementToken,
              recoveryCode,
              ciphertextSha256: pkg.ciphertextSha256,
              encryptedSizeBytes: pkg.encoded.byteLength,
              visibility,
              warning:
                'Save your management token and recovery code now. They are stored only as cryptographic hashes and cannot be displayed again.',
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
          const title = body.title !== undefined ? cleanText(body.title, 120) : row.title;
          const description =
            body.description !== undefined ? cleanText(body.description, 600) : row.description;
          const category = body.category !== undefined ? cleanText(body.category, 60) : row.category;
          const language = body.language !== undefined ? cleanText(body.language, 40) : row.language;
          const tagsJson = Array.isArray(body.tags)
            ? JSON.stringify(body.tags.map((t) => cleanText(t, 28)).filter(Boolean).slice(0, 8))
            : row.tags_json;
          const visibility =
            body.visibility === 'public' || body.visibility === 'unlisted'
              ? body.visibility
              : row.visibility;
          const status =
            body.status === 'published' || body.status === 'unpublished'
              ? body.status
              : row.status;

          if (
            title.length < 2 ||
            description.length < 10 ||
            !SAFE_CATEGORIES.has(category) ||
            !SAFE_LANGUAGES.has(language)
          ) {
            return jsonResponse({ error: 'Invalid metadata fields.' }, 400, cors);
          }

          let authorBio = row.author_bio;
          let pref = row.author_preferred_method;
          let email = row.author_public_email;
          let phone = row.author_public_phone;
          let whatsapp = row.author_whatsapp_number;
          let socialJson = row.author_social_json;

          if (body.author && typeof body.author === 'object') {
            const a = body.author as Record<string, unknown>;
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
          await env.DB.prepare(
            `UPDATE books SET title = ?, description = ?, category = ?, language = ?, tags_json = ?,
             visibility = ?, status = ?, author_bio = ?, author_preferred_method = ?,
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

          if (body.author && typeof body.author === 'object') {
            await env.DB.prepare(
              `UPDATE authors SET bio = ?, preferred_method = ?, public_email = ?,
               public_phone = ?, whatsapp_number = ?, social_json = ?, updated_at = ?
               WHERE slug = ?`
            )
              .bind(authorBio, pref, email, phone, whatsapp, socialJson, now, row.author_slug)
              .run();
          }

          const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(bookId)
            .first<BookRow>();
          return jsonResponse(
            { book: { ...toPublicBook(updated!), privateContactSaved: Boolean(updated!.private_contact_hash) } },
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
          return jsonResponse(
            { book: { ...toPublicBook(updated!), privateContactSaved: Boolean(updated!.private_contact_hash) } },
            200,
            cors
          );
        }

        if (request.method === 'PUT' && sub === 'edition') {
          if (!checkRateLimit('manage-edition', ip, 10, 10 * 60_000)) {
            return jsonResponse({ error: 'Too many edition replacements. Wait a moment.' }, 429, cors);
          }
          const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
          const pkg = await sanitizeEnvelope(body.encryptedPackage, MAX_PACKAGE_BYTES);
          if (!pkg) {
            await bumpFailedUpload(env);
            return jsonResponse({ error: 'Invalid encrypted package.' }, 400, cors);
          }
          const used = await getTotalStorageUsed(env);
          if (used - row.encrypted_size_bytes + pkg.encoded.byteLength > STORAGE_QUOTA_BYTES) {
            await bumpFailedUpload(env);
            return jsonResponse({ error: 'Storage quota exceeded.' }, 507, cors);
          }
          await env.BOOKS.put(row.package_key, pkg.encoded, {
            httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
          });
          const now = new Date().toISOString();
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
          await env.DB.prepare(
            'UPDATE platform_stats SET total_uploads = total_uploads + 1, updated_at = ? WHERE id = 1'
          )
            .bind(now)
            .run();
          const updated = await env.DB.prepare('SELECT * FROM books WHERE id = ?')
            .bind(bookId)
            .first<BookRow>();
          return jsonResponse(
            { book: { ...toPublicBook(updated!), privateContactSaved: Boolean(updated!.private_contact_hash) } },
            200,
            cors
          );
        }

        if (request.method === 'DELETE' && !sub) {
          await env.BOOKS.delete(row.package_key);
          await env.BOOKS.delete(row.cover_key);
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
