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

const API_BASE = (import.meta.env?.VITE_PUBLISH_API_BASE || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function isLikelyNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

async function safeFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err) {
    if (isLikelyNetworkError(err)) {
      throw new Error(
        'Could not reach the Chithrika publishing service. Please verify the API backend is deployed and allows this website origin.'
      );
    }
    throw err;
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  let data: unknown = null;
  const looksJson = contentType.includes('application/json') || text.trim().startsWith('{') || text.trim().startsWith('[');

  if (text && looksJson) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errObj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const message =
      (errObj && typeof errObj.error === 'string' && errObj.error) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  if (data === null || typeof data !== 'object') {
    throw new Error(
      'The Chithrika publishing API returned an unexpected non-JSON response. Make sure the Cloudflare Worker (chithrika-api) is deployed.'
    );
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
  const res = await safeFetch(apiUrl('/api/publish/config'));
  return handleJson<PublishConfig>(res);
}

export async function fetchDiscover(): Promise<DiscoverResponse> {
  const res = await safeFetch(apiUrl('/api/publish/discover'));
  const data = await handleJson<Partial<DiscoverResponse>>(res);
  return {
    recentlyPublished: Array.isArray(data.recentlyPublished) ? data.recentlyPublished : [],
    popularDiscoveries: Array.isArray(data.popularDiscoveries) ? data.popularDiscoveries : [],
    featuredNovels: Array.isArray(data.featuredNovels) ? data.featuredNovels : [],
    featuredAuthors: Array.isArray(data.featuredAuthors) ? data.featuredAuthors : [],
    totalPublicBooks: typeof data.totalPublicBooks === 'number' ? data.totalPublicBooks : 0,
  };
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
  const res = await safeFetch(apiUrl(`/api/publish/books${qs ? `?${qs}` : ''}`));
  const data = await handleJson<{ books?: unknown; total?: unknown }>(res);
  if (!Array.isArray(data.books)) {
    throw new Error('The publishing API returned an invalid books response.');
  }
  return {
    books: data.books as PublicBookRecord[],
    total: typeof data.total === 'number' ? data.total : data.books.length,
  };
}

export async function fetchPublicBook(bookId: string): Promise<PublicBookRecord> {
  const res = await safeFetch(
    apiUrl(`/api/publish/books/${encodeURIComponent(bookId)}`)
  );
  const data = await handleJson<{ book?: PublicBookRecord }>(res);
  if (!data.book || typeof data.book !== 'object') {
    throw new Error('The publishing API returned an invalid book response.');
  }
  return data.book;
}

export async function fetchEncryptedPackage(bookId: string): Promise<{
  envelope: ChithrikaPackageEnvelopeV1;
  integrityHeader: string | null;
}> {
  const res = await safeFetch(
    apiUrl(`/api/publish/books/${encodeURIComponent(bookId)}/package`),
    { cache: 'no-store' }
  );
  const integrityHeader = res.headers.get('X-Chithrika-Integrity');
  const envelope = await handleJson<ChithrikaPackageEnvelopeV1>(res);
  return { envelope, integrityHeader };
}

export async function fetchAuthors(): Promise<PublicAuthorSummary[]> {
  const res = await safeFetch(apiUrl('/api/publish/authors'));
  const data = await handleJson<{ authors?: unknown }>(res);
  if (!Array.isArray(data.authors)) {
    throw new Error('The publishing API returned an invalid authors response.');
  }
  return data.authors as PublicAuthorSummary[];
}

export async function fetchAuthorBySlug(slug: string): Promise<PublicAuthorSummary> {
  const res = await safeFetch(
    apiUrl(`/api/publish/authors/${encodeURIComponent(slug)}`)
  );
  const data = await handleJson<{ author?: PublicAuthorSummary }>(res);
  if (!data.author || typeof data.author !== 'object') {
    throw new Error('Author profile not found.');
  }
  return {
    ...data.author,
    books: Array.isArray(data.author.books) ? data.author.books : [],
  };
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

