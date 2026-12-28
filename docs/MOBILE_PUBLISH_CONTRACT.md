# Chithrika Publish — Mobile Integration Contract & Free-Tier Setup

This document defines the exact `.cpbk` v1 encrypted package format, REST API contract, Cloudflare deployment steps, and Flutter Android integration workflow for **Publish Flip Style on Chithrika**.

---

## 1. Free-Tier Architecture Overview

| Layer | Service | Role |
| --- | --- | --- |
| Frontend & Reader | **Netlify (Free)** | Hosts lightweight static React build (`dist/`), SPA routes, and browser-side AES-256-GCM decryption |
| API Authorization | **Cloudflare Workers (Free)** | Upload validation, rate limits, token/recovery verification, read access control, deletion |
| Encrypted Storage | **Cloudflare R2 (Free: 10 GB storage, zero egress)** | Private bucket storing `.cpbk` encrypted envelopes and cover images |
| Metadata DB | **Cloudflare D1 (Free)** (or optional Supabase PostgreSQL) | Book metadata, author public profile, usage stats, and hashed credentials |

- No full flipbooks are stored inside the Netlify deployment folder or Netlify Blobs.
- Decryption keys live **only** in the URL fragment (`#k=<base64url-256bit-key>`) and are never transmitted to or stored on any server.

---

## 2. Encrypted Package Format (`.cpbk` v1)

1. Build plaintext JSON matching `ChithrikaBookPayloadV1`:
```json
{
  "format": "chithrika-flipbook-payload",
  "schemaVersion": 1,
  "title": "My Flipbook",
  "subtitle": "Optional subtitle",
  "authorName": "Author Name",
  "language": "English",
  "category": "Screenplay",
  "chapters": [{ "id": "ch1", "title": "Act One", "startPageIndex": 0 }],
  "pages": [
    {
      "id": "p1",
      "chapterTitle": "Act One",
      "heading": "Scene 1",
      "body": "Page copy...",
      "imageDataUrl": "data:image/webp;base64,...",
      "imageCaption": "Optional caption",
      "order": 0
    }
  ],
  "settings": {
    "layout": "spread",
    "paperTone": "obsidian",
    "aspectRatio": "3:4",
    "direction": "ltr",
    "showPageNumbers": true
  },
  "createdAt": "2026-12-28T00:00:00.000Z"
}
```
2. Generate a fresh 256-bit random key and 96-bit (12-byte) IV on the mobile device.
3. Encrypt UTF-8 JSON bytes using **AES-256-GCM** (standard 128-bit auth tag appended to ciphertext).
4. Compute **SHA-256 hex digest** of the raw `ciphertext || tag` bytes.
5. Wrap into the upload envelope (`ChithrikaPackageEnvelopeV1`):
```json
{
  "format": "chithrika-cpbk",
  "packageVersion": 1,
  "cipher": "AES-256-GCM",
  "ivBase64": "<base64 of 12-byte IV>",
  "ciphertextBase64": "<base64 of ciphertext+tag>",
  "ciphertextSha256": "<64-char lowercase hex sha256>",
  "pageCount": 12,
  "chapterCount": 3,
  "byteLength": 184320,
  "settings": { ... },
  "createdAt": "2026-12-28T00:00:00.000Z"
}
```
6. Share URL format (key stays strictly in `#k=` fragment):
```text
https://chithrika.netlify.app/read/<BOOK_ID>#k=<base64url-32-byte-key>
```

---

## 3. REST API Contract

Base URL is `VITE_PUBLISH_API_BASE` (`https://chithrika-api.vidhviit-api-2027.workers.dev`) or same-origin `/api/*` when running `server.ts` locally.

### Limits & Infrastructure
- Worker name: `chithrika-api`
- R2 bucket binding: `BOOKS` (bucket name: `chithrika`)
- D1 database binding: `DB` (database name: `chithrika-db`)
- `MAX_PACKAGE_BYTES`: `52428800` (50 MB)
- `MAX_COVER_BYTES`: `5242880` (5 MB)
- `STORAGE_QUOTA_BYTES`: `10737418240` (10 GB)
- Note on large packages: base64 JSON encoding expands 50 MB packages to ~68 MB in transit. On Cloudflare Workers Free (128 MB memory limit), very large 35–50 MB books should be migrated to direct R2 multipart/presigned uploads in a future optimization if memory limits are encountered.

### Public & Discovery
- `GET /` & `GET /api/publish/health` — Worker health check returning `{ service: 'chithrika-api', phase: 1, status: 'ok', bindings: { r2, d1 } }`.
- `GET /api/publish/config` — upload limits, quota usage, supported categories/languages.
- `GET /api/publish/discover` — real D1 discovery payload (`recentlyPublished`, `popularDiscoveries` strictly where `readCount > 0`, `featuredNovels`, `featuredAuthors`, `totalPublicBooks`).
- `GET /api/publish/books?q=&category=&language=&author=&sort=recent|popular|title` — list published **public** books.
- `GET /api/publish/books/:bookId` — single book metadata (supports `unlisted` links; returns `403` if unpublished).
- `GET /api/publish/books/:bookId/package` — streams encrypted `.cpbk` (`Cache-Control: private, no-store`, `X-Chithrika-Integrity: <sha256>`), increments real `readCount`. Returns `403` if unpublished.
- `GET /api/publish/books/:bookId/cover` — serves validated JPEG/PNG/WebP cover image (`?v=<coverVersion>` for cache busting).
- `GET /api/publish/authors` — public author directory.
- `GET /api/publish/authors/:authorSlug` — public author profile + published public books.

### Publishing (No Login Required)
- `POST /api/publish/books` — uploads cover + encrypted `.cpbk` + metadata + explicit contact consent.
  - Returns `201`: `{ bookId, edition, detailPath, readPath, managementToken, recoveryCode, ciphertextSha256, encryptedSizeBytes, visibility, warning }`.
  - Both `managementToken` (`chk_...`) and `recoveryCode` (`rec_...`) are shown **once** and stored server-side only as salted PBKDF2-SHA256 hashes. Public `bookId` is never used as a management credential.

### Author Management
- `POST /api/publish/manage/verify` — `{ bookId, managementToken }` -> returns book state.
- `POST /api/publish/manage/recover` — `{ bookId, recoveryCode }` -> rotates and returns a new `managementToken` (old token immediately revoked).
- `PATCH /api/publish/manage/books/:bookId` (`Authorization: Bearer <managementToken>`) — edit metadata, visibility (`public` / `unlisted`), contact visibility, or `status` (`published` / `unpublished`).
- `PUT /api/publish/manage/books/:bookId/cover` (`Authorization: Bearer <managementToken>`) — replace cover image (JPEG/PNG/WebP, max 5 MB) and increment `coverVersion`.
- `PUT /api/publish/manage/books/:bookId/edition` (`Authorization: Bearer <managementToken>`) — atomically replace `.cpbk` package and bump edition number.
- `DELETE /api/publish/manage/books/:bookId` (`Authorization: Bearer <managementToken>`) — permanently deletes encrypted package, cover, and metadata.

### Phase 2 (Deferred — Admin Portal)
- No `/api/admin/*` routes are exposed in Phase 1.
- The D1 schema keeps `moderation_status`, `is_featured`, and the reserved `admin_sessions` table ready for Phase 2 integration with the separate admin portal (`https://chithrika72.netlify.app`).
- CORS in Phase 1 strictly allows only `https://chithrika.netlify.app` (plus non-browser clients without an `Origin` header for the Flutter app).

---

## 4. Cloudflare & Netlify Deployment Steps (Phase 1)

1. Authenticate Wrangler locally:
   ```bash
   npx wrangler login
   ```
2. Verify your existing D1 database ID for `chithrika-db`:
   ```bash
   npx wrangler d1 list
   ```
   Paste the returned `database_id` into `cloudflare/wrangler.toml` (replacing `REPLACE_WITH_CHITHRIKA_DB_ID`).
3. Verify your existing R2 bucket `chithrika` exists:
   ```bash
   npx wrangler r2 bucket list
   ```
4. Apply the D1 schema:
   ```bash
   npx wrangler d1 execute chithrika-db --remote --file=cloudflare/schema.sql
   ```
5. Deploy the Worker (`chithrika-api`):
   ```bash
   npx wrangler deploy --config cloudflare/wrangler.toml
   ```
6. Verify the live Worker health check:
   ```bash
   curl https://chithrika-api.vidhviit-api-2027.workers.dev/api/publish/health
   ```
   Confirm `status: "ok"`, `bindings.r2: true`, and `bindings.d1: true` (and verify `maxPackageBytes: 52428800` via `/api/publish/config`).
7. Deploy the **Public Website** (`https://chithrika.netlify.app`):
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Env var (also configured in `netlify.toml`): `VITE_PUBLISH_API_BASE = https://chithrika-api.vidhviit-api-2027.workers.dev`
   - Never set `ADMIN_PASSCODE` in Netlify.

---


## 5. Flutter Android Integration

See `docs/chithrika_publish_service.dart` for a drop-in Dart service replacing the legacy flipbook export action with **Publish Flip Style on Chithrika**.

Dependencies in `pubspec.yaml`:
- `cryptography: ^2.7.0`
- `http: ^1.2.2`
- `share_plus: ^10.0.0` (for Android native sharing of the returned `https://chithrika.netlify.app/read/<BOOK_ID>#k=<KEY>` link)
