export interface AdminMetricsResponse {
  totalPublishedBooks: number;
  totalUnpublishedBooks: number;
  totalUnlistedBooks: number;
  totalEncryptedStorageBytes: number;
  storageQuotaBytes: number;
  maxPackageBytes: number;
  storageUsagePercent: number;
  storageStatus: 'healthy' | 'warning' | 'critical';
  totalUploads: number;
  totalReadRequests: number;
  failedUploads: number;
  recentPublications: Array<{
    id: string;
    title: string;
    authorName: string;
    category: string;
    language: string;
    status: 'published' | 'unpublished';
    visibility: 'public' | 'unlisted';
    edition: number;
    encryptedSizeBytes: number;
    readCount: number;
    publishedAt: string;
  }>;
  updatedAt: string;
}

export interface AdminStatusResponse {
  configured: boolean;
  authenticated: boolean;
  expiresAt: string | null;
}

export interface AdminSessionResponse {
  token: string;
  expiresAt: string;
  expiresInSeconds: number;
}

const API_BASE = (import.meta.env.VITE_PUBLISH_API_BASE || '').replace(/\/+$/, '');

function adminApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function handleAdminJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data && typeof data.error === 'string' && data.error) ||
        `Request failed (${res.status})`
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function fetchAdminStatus(token?: string): Promise<AdminStatusResponse> {
  const res = await fetch(adminApiUrl('/api/admin/status'), {
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return handleAdminJson<AdminStatusResponse>(res);
}

export async function loginAdmin(passcode: string): Promise<AdminSessionResponse> {
  const res = await fetch(adminApiUrl('/api/admin/login'), {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  return handleAdminJson<AdminSessionResponse>(res);
}

export async function logoutAdmin(token: string): Promise<void> {
  await fetch(adminApiUrl('/api/admin/logout'), {
    method: 'POST',
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchAdminMetrics(token: string): Promise<AdminMetricsResponse> {
  const res = await fetch(adminApiUrl('/api/admin/metrics'), {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleAdminJson<AdminMetricsResponse>(res);
}
