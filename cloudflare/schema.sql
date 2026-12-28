-- Chithrika Publish — D1 Schema Migration (database: chithrika-db, binding: DB)
-- Supports direct smooth reading (no decrypt keys required), private shareable links,
-- author accounts for Novel Desk management, and privacy-preserving IP-hashed analytics.

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  language TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'unlisted')),
  status TEXT NOT NULL CHECK (status IN ('published', 'unpublished')),
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'pending', 'removed')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  edition INTEGER NOT NULL DEFAULT 1,
  cover_version INTEGER NOT NULL DEFAULT 1,
  page_count INTEGER NOT NULL DEFAULT 1,
  chapter_count INTEGER NOT NULL DEFAULT 1,
  encrypted_size_bytes INTEGER NOT NULL DEFAULT 0,
  ciphertext_sha256 TEXT NOT NULL,
  package_version INTEGER NOT NULL DEFAULT 1,
  settings_json TEXT NOT NULL,
  package_key TEXT NOT NULL,
  cover_key TEXT NOT NULL,
  cover_mime TEXT NOT NULL,
  author_slug TEXT NOT NULL,
  author_display_name TEXT NOT NULL,
  author_bio TEXT,
  author_preferred_method TEXT NOT NULL CHECK (author_preferred_method IN ('none', 'email', 'phone', 'whatsapp')),
  author_public_email TEXT,
  author_public_phone TEXT,
  author_whatsapp_number TEXT,
  author_social_json TEXT,
  private_contact_hash TEXT,
  management_token_hash TEXT NOT NULL,
  recovery_code_hash TEXT NOT NULL,
  published_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  read_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_books_public_discovery
  ON books (status, visibility, moderation_status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_books_popular
  ON books (status, visibility, moderation_status, read_count DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_books_category_language
  ON books (category, language, status, visibility);

CREATE INDEX IF NOT EXISTS idx_books_author_slug
  ON books (author_slug, status, visibility, moderation_status);

CREATE TABLE IF NOT EXISTS authors (
  slug TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  bio TEXT,
  preferred_method TEXT NOT NULL DEFAULT 'none' CHECK (preferred_method IN ('none', 'email', 'phone', 'whatsapp')),
  public_email TEXT,
  public_phone TEXT,
  whatsapp_number TEXT,
  social_json TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_stats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total_uploads INTEGER NOT NULL DEFAULT 0,
  total_read_requests INTEGER NOT NULL DEFAULT 0,
  failed_uploads INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO platform_stats (id, total_uploads, total_read_requests, failed_uploads, updated_at)
VALUES (1, 0, 0, 0, '1970-01-01T00:00:00.000Z');

-- Author accounts for Novel Desk (cross-device management without localStorage or token pasting)
CREATE TABLE IF NOT EXISTS author_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS author_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (account_id) REFERENCES author_accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_author_sessions_expires_at
  ON author_sessions (expires_at);

-- Non-destructive metadata extension for books (direct content format, private share link, theme, future pricing)
CREATE TABLE IF NOT EXISTS book_extra (
  book_id TEXT PRIMARY KEY,
  owner_id TEXT,
  is_private INTEGER NOT NULL DEFAULT 0,
  share_token TEXT UNIQUE,
  content_format TEXT NOT NULL DEFAULT 'plain-json',
  paper_theme TEXT NOT NULL DEFAULT 'ivory',
  subtitle TEXT NOT NULL DEFAULT '',
  end_note TEXT NOT NULL DEFAULT 'THE END',
  pricing_mode TEXT NOT NULL DEFAULT 'free' CHECK (pricing_mode IN ('free', 'paid')),
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_book_extra_owner
  ON book_extra (owner_id);

CREATE INDEX IF NOT EXISTS idx_book_extra_share_token
  ON book_extra (share_token)
  WHERE share_token IS NOT NULL;

-- Privacy-safe analytics: raw IP addresses are NEVER stored; only salted SHA-256 hashes per book
CREATE TABLE IF NOT EXISTS book_viewers (
  book_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 1,
  first_viewed_at TEXT NOT NULL,
  last_viewed_at TEXT NOT NULL,
  PRIMARY KEY (book_id, ip_hash)
);

CREATE INDEX IF NOT EXISTS idx_book_viewers_book
  ON book_viewers (book_id);

CREATE TABLE IF NOT EXISTS book_page_views (
  book_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  page_index INTEGER NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 1,
  last_viewed_at TEXT NOT NULL,
  PRIMARY KEY (book_id, ip_hash, page_index)
);

CREATE INDEX IF NOT EXISTS idx_book_page_views_book
  ON book_page_views (book_id);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at
  ON admin_sessions (expires_at);

-- Admin control panel settings: storage alert thresholds, auto-stop cap, and service pause switch
CREATE TABLE IF NOT EXISTS platform_controls (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  service_paused INTEGER NOT NULL DEFAULT 0,
  uploads_paused INTEGER NOT NULL DEFAULT 0,
  pause_message TEXT NOT NULL DEFAULT 'Chithrika publishing is temporarily paused for maintenance.',
  storage_alert_percent INTEGER NOT NULL DEFAULT 80,
  storage_stop_percent INTEGER NOT NULL DEFAULT 95,
  auto_stop_on_storage INTEGER NOT NULL DEFAULT 1,
  storage_quota_override_bytes INTEGER,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO platform_controls (
  id, service_paused, uploads_paused, pause_message,
  storage_alert_percent, storage_stop_percent, auto_stop_on_storage,
  storage_quota_override_bytes, updated_at
) VALUES (
  1, 0, 0, 'Chithrika publishing is temporarily paused for maintenance.',
  80, 95, 1, NULL, '1970-01-01T00:00:00.000Z'
);

