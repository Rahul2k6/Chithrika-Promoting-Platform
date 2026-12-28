# Chithrika API — Cloudflare Dashboard Deployment Guide

Deploy the backend to your existing Worker **`chithrika-api`** (`https://chithrika-api.vidhviit-api-2027.workers.dev/`) directly in the Cloudflare Dashboard.

## 1. Run the D1 SQL Schema
1. Open **Cloudflare Dashboard → Storage & Databases → D1 SQL Database → `chithrika-db` → Console**.
2. Paste the entire contents of `cloudflare/schema.sql` and click **Execute**.
3. Confirm tables exist: `books`, `authors`, `platform_stats`, and `admin_sessions` (reserved for Phase 2).

## 2. Configure Bindings & Variables on `chithrika-api`
Open **Cloudflare Dashboard → Workers & Pages → `chithrika-api` → Settings**.

### Bindings (exact names required)
| Type | Variable name | Resource |
| --- | --- | --- |
| **R2 Bucket** | `BOOKS` | `chithrika` |
| **D1 Database** | `DB` | `chithrika-db` |

### Environment Variables (Plain text — non-secret)
| Variable name | Value |
| --- | --- |
| `PUBLIC_ORIGIN` | `https://chithrika.netlify.app` |
| `MAX_PACKAGE_BYTES` | `52428800` |
| `MAX_COVER_BYTES` | `5242880` |
| `STORAGE_QUOTA_BYTES` | `10737418240` |

### Secrets (Phase 1)
- **None required for Phase 1.** Do **not** add `ADMIN_PASSCODE` or any R2 S3 keys to the frontend or Phase 1 Worker. (`ADMIN_PASSCODE` is reserved for Phase 2 admin portal integration.)

## 3. Deploy the Worker Code
1. Open **`chithrika-api` → Edit Code** (Cloudflare Dashboard quick editor).
2. Delete the default `"Hello World!"` code.
3. Copy the entire contents of **`cloudflare/worker.js`** (pure JavaScript — ready for the Dashboard editor; generated directly from `cloudflare/worker.ts`).
4. Paste it into the editor and click **Deploy**.

> If you prefer the CLI later, `cloudflare/worker.ts` and `cloudflare/wrangler.toml` are already configured with your `chithrika-db` ID (`3373ea07-4277-49b1-914f-5cfa3caf1bbc`) — run `npx wrangler deploy --config cloudflare/wrangler.toml`.

## 4. Verify Live Deployment
After clicking **Deploy**, run these checks (or open the URLs in a browser):

1. Health check:
   `https://chithrika-api.vidhviit-api-2027.workers.dev/api/publish/health`
   Expect:
   ```json
   { "service": "chithrika-api", "phase": 1, "status": "ok", "bindings": { "r2": true, "d1": true } }
   ```
2. Authors endpoint:
   `https://chithrika-api.vidhviit-api-2027.workers.dev/api/publish/authors`
   Expect: `{"authors":[]}` (HTTP `200`, `Content-Type: application/json`)
3. Config endpoint:
   `https://chithrika-api.vidhviit-api-2027.workers.dev/api/publish/config`
   Expect: `maxPackageBytes: 52428800`, `maxCoverBytes: 5242880`, `storageQuotaBytes: 10737418240`.
4. Open `https://chithrika.netlify.app/authors` and `https://chithrika.netlify.app/explore` — both should load cleanly with zero CORS or JSON errors.

## Implemented Endpoints (Matches `src/lib/publishApi.ts` 1:1)
- `GET /` & `GET /api/publish/health`
- `GET /api/publish/config`
- `GET /api/publish/discover`
- `GET /api/publish/books?q=&category=&language=&author=&sort=recent|popular|title`
- `GET /api/publish/books/:bookId`
- `GET /api/publish/books/:bookId/cover`
- `GET /api/publish/books/:bookId/package`
- `GET /api/publish/authors`
- `GET /api/publish/authors/:slug`
- `POST /api/publish/books`
- `POST /api/publish/manage/verify`
- `POST /api/publish/manage/recover`
- `PATCH /api/publish/manage/books/:bookId`
- `PUT /api/publish/manage/books/:bookId/cover`
- `PUT /api/publish/manage/books/:bookId/edition`
- `DELETE /api/publish/manage/books/:bookId`
