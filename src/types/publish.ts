export type BookVisibility = 'public' | 'unlisted';
export type BookStatus = 'published' | 'unpublished';
export type ContactMethod = 'none' | 'email' | 'phone' | 'whatsapp';
export type ReaderLayout = 'spread' | 'single';
export type PaperTone = 'obsidian' | 'warm-ink' | 'parchment';

export interface PublicSocialLinks {
  website?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  x?: string;
}

export interface AuthorPublicContact {
  preferredMethod: ContactMethod;
  publicEmail?: string;
  publicPhone?: string;
  whatsappNumber?: string;
  socialLinks?: PublicSocialLinks;
}

export interface AuthorPublicInfo {
  slug: string;
  displayName: string;
  bio?: string;
  contact: AuthorPublicContact;
}

export interface BookReaderSettings {
  layout: ReaderLayout;
  paperTone: PaperTone;
  aspectRatio: '3:4' | '4:5' | '2:3' | '16:10';
  direction: 'ltr' | 'rtl';
  showPageNumbers: boolean;
}

export interface FlipbookPage {
  id: string;
  chapterTitle?: string;
  heading?: string;
  body: string;
  imageDataUrl?: string;
  imageCaption?: string;
  order: number;
}

export interface FlipbookChapter {
  id: string;
  title: string;
  startPageIndex: number;
}

/**
 * Plaintext payload BEFORE client-side AES-256-GCM encryption.
 * Encrypted inside the browser or Flutter mobile app before upload.
 */
export interface ChithrikaBookPayloadV1 {
  format: 'chithrika-flipbook-payload';
  schemaVersion: 1;
  title: string;
  subtitle?: string;
  authorName: string;
  language: string;
  category: string;
  chapters: FlipbookChapter[];
  pages: FlipbookPage[];
  settings: BookReaderSettings;
  createdAt: string;
}

/**
 * Versioned encrypted envelope (.cpbk v1) stored in private object storage.
 * Contains NO plaintext book content and NO encryption key.
 */
export interface ChithrikaPackageEnvelopeV1 {
  format: 'chithrika-cpbk';
  packageVersion: 1;
  cipher: 'AES-256-GCM';
  ivBase64: string;
  ciphertextBase64: string;
  ciphertextSha256: string;
  pageCount: number;
  chapterCount: number;
  byteLength: number;
  settings: BookReaderSettings;
  createdAt: string;
}

export interface PublicBookRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  language: string;
  tags: string[];
  visibility: BookVisibility;
  status: BookStatus;
  edition: number;
  pageCount: number;
  chapterCount: number;
  encryptedSizeBytes: number;
  ciphertextSha256: string;
  packageVersion: number;
  coverUrl: string;
  settings: BookReaderSettings;
  author: AuthorPublicInfo;
  publishedAt: string;
  updatedAt: string;
  readCount: number;
}

export interface PublicAuthorSummary {
  slug: string;
  displayName: string;
  bio?: string;
  contact: AuthorPublicContact;
  bookCount: number;
  books: PublicBookRecord[];
}

export interface PublishResult {
  bookId: string;
  edition: number;
  readPath: string;
  detailPath?: string;
  managementToken: string;
  recoveryCode: string;
  ciphertextSha256: string;
  encryptedSizeBytes: number;
  visibility: BookVisibility;
  warning: string;
}

export interface DiscoverResponse {
  recentlyPublished: PublicBookRecord[];
  popularDiscoveries: PublicBookRecord[];
  featuredNovels: PublicBookRecord[];
  featuredAuthors: PublicAuthorSummary[];
  totalPublicBooks: number;
}

export interface ManagedBookView extends PublicBookRecord {
  privateContactSaved: boolean;
}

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
    status: BookStatus;
    visibility: BookVisibility;
    edition: number;
    encryptedSizeBytes: number;
    readCount: number;
    publishedAt: string;
  }>;
  updatedAt: string;
}

export const BOOK_CATEGORIES = [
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
] as const;

export const BOOK_LANGUAGES = [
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
] as const;
