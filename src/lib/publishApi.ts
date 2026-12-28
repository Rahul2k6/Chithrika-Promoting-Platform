import type {
  BookStatus,
  BookVisibility,
  ChithrikaPackageEnvelopeV1,
  DiscoverResponse,
  ManagedBookView,
  PublicAuthorSummary,
  PublicBookRecord,
  PublishResult,
} from '../types/publish';

const API_BASE = (import.meta.env.VITE_PUBLISH_API_BASE || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export interface PublishConfig {
  maxPackageBytes: number;
  maxCoverBytes: number;
  storageQuotaBytes: number;
  storageUsedBytes: number;
  packageFormat: string;
  packageVersion: number;
  cipher: string;
  categories: string[];
  languages: string[];
}

export interface PublishBookPayload {
  title: string;
  description: string;
  category: string;
  language: string;
  tags: string[];
  visibility: BookVisibility;
  coverDataUrl: string;
  encryptedPackage: ChithrikaPackageEnvelopeV1;
  author: {
    displayName: string;
    bio?: string;
    email?: string;
    phone?: string;
    whatsapp?: string;
    preferredMethod: 'none' | 'email' | 'phone' | 'whatsapp';
    makeContactPublic: boolean;
    socialLinks?: {
      website?: string;
      instagram?: string;
      linkedin?: string;
      youtube?: string;
      x?: string;
    };
  };
}

export async function fetchPublishConfig(): Promise<PublishConfig> {
  const res = await fetch(apiUrl('/api/publish/config'));
  return handleJson<PublishConfig>(res);
}

export async function fetchDiscover(): Promise<DiscoverResponse> {
  const res = await fetch(apiUrl('/api/publish/discover'));
  return handleJson<DiscoverResponse>(res);
}

export async function fetchPublicBooks(filters?: {
  q?: string;
  category?: string;
  language?: string;
  author?: string;
  sort?: 'recent' | 'popular' | 'title';
}): Promise<{ books: PublicBookRecord[]; total: number }> {
  const params = new URLSearchParams();
  if (filters?.q) params.set('q', filters.q);
  if (filters?.category && filters.category !== 'All') {
    params.set('category', filters.category);
  }
  if (filters?.language && filters.language !== 'All') {
    params.set('language', filters.language);
  }
  if (filters?.author) params.set('author', filters.author);
  if (filters?.sort) params.set('sort', filters.sort);
  const qs = params.toString();
  const res = await fetch(apiUrl(`/api/publish/books${qs ? `?${qs}` : ''}`));
  return handleJson<{ books: PublicBookRecord[]; total: number }>(res);
}

export async function fetchPublicBook(bookId: string): Promise<PublicBookRecord> {
  const res = await fetch(
    apiUrl(`/api/publish/books/${encodeURIComponent(bookId)}`)
  );
  const data = await handleJson<{ book: PublicBookRecord }>(res);
  return data.book;
}

export async function fetchEncryptedPackage(bookId: string): Promise<{
  envelope: ChithrikaPackageEnvelopeV1;
  integrityHeader: string | null;
}> {
  const res = await fetch(
    apiUrl(`/api/publish/books/${encodeURIComponent(bookId)}/package`),
    { cache: 'no-store' }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Could not load book package (${res.status}).`);
  }
  const integrityHeader = res.headers.get('X-Chithrika-Integrity');
  const envelope = (await res.json()) as ChithrikaPackageEnvelopeV1;
  return { envelope, integrityHeader };
}

export async function fetchAuthors(): Promise<PublicAuthorSummary[]> {
  const res = await fetch(apiUrl('/api/publish/authors'));
  const data = await handleJson<{ authors: PublicAuthorSummary[] }>(res);
  return data.authors;
}

export async function fetchAuthorBySlug(slug: string): Promise<PublicAuthorSummary> {
  const res = await fetch(
    apiUrl(`/api/publish/authors/${encodeURIComponent(slug)}`)
  );
  const data = await handleJson<{ author: PublicAuthorSummary }>(res);
  return data.author;
}

export async function publishEncryptedBook(
  payload: PublishBookPayload
): Promise<PublishResult> {
  const res = await fetch(apiUrl('/api/publish/books'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<PublishResult>(res);
}

export async function verifyManagementToken(
  bookId: string,
  managementToken: string
): Promise<ManagedBookView> {
  const res = await fetch(apiUrl('/api/publish/manage/verify'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, managementToken }),
  });
  const data = await handleJson<{ book: ManagedBookView }>(res);
  return data.book;
}

export async function recoverManagementToken(
  bookId: string,
  recoveryCode: string
): Promise<{ bookId: string; managementToken: string; warning: string }> {
  const res = await fetch(apiUrl('/api/publish/manage/recover'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, recoveryCode }),
  });
  return handleJson<{ bookId: string; managementToken: string; warning: string }>(
    res
  );
}

export async function updateManagedBook(
  bookId: string,
  managementToken: string,
  patch: {
    title?: string;
    description?: string;
    category?: string;
    language?: string;
    tags?: string[];
    visibility?: BookVisibility;
    status?: BookStatus;
    author?: {
      bio?: string;
      email?: string;
      phone?: string;
      whatsapp?: string;
      preferredMethod?: 'none' | 'email' | 'phone' | 'whatsapp';
      makeContactPublic?: boolean;
      socialLinks?: {
        website?: string;
        instagram?: string;
        linkedin?: string;
        youtube?: string;
        x?: string;
      };
    };
  }
): Promise<ManagedBookView> {
  const res = await fetch(
    apiUrl(`/api/publish/manage/books/${encodeURIComponent(bookId)}`),
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managementToken}`,
      },
      body: JSON.stringify(patch),
    }
  );
  const data = await handleJson<{ book: ManagedBookView }>(res);
  return data.book;
}

export async function replaceManagedEdition(
  bookId: string,
  managementToken: string,
  encryptedPackage: ChithrikaPackageEnvelopeV1
): Promise<ManagedBookView> {
  const res = await fetch(
    apiUrl(`/api/publish/manage/books/${encodeURIComponent(bookId)}/edition`),
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managementToken}`,
      },
      body: JSON.stringify({ encryptedPackage }),
    }
  );
  const data = await handleJson<{ book: ManagedBookView }>(res);
  return data.book;
}

export async function replaceManagedCover(
  bookId: string,
  managementToken: string,
  coverDataUrl: string
): Promise<ManagedBookView> {
  const res = await fetch(
    apiUrl(`/api/publish/manage/books/${encodeURIComponent(bookId)}/cover`),
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managementToken}`,
      },
      body: JSON.stringify({ coverDataUrl }),
    }
  );
  const data = await handleJson<{ book: ManagedBookView }>(res);
  return data.book;
}

export async function deleteManagedBook(
  bookId: string,
  managementToken: string
): Promise<{ deleted: true; bookId: string }> {
  const res = await fetch(
    apiUrl(`/api/publish/manage/books/${encodeURIComponent(bookId)}`),
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${managementToken}`,
      },
    }
  );
  return handleJson<{ deleted: true; bookId: string }>(res);
}

