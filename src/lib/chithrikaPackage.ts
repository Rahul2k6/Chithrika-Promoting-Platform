import type {
  BookReaderSettings,
  ChithrikaBookPayloadV1,
  ChithrikaPackageEnvelopeV1,
} from '../types/publish';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  return base64ToBytes(full);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return bytesToHex(new Uint8Array(digest));
}

export interface EncryptedBookBundle {
  envelope: ChithrikaPackageEnvelopeV1;
  decryptionKeyBase64Url: string;
}

/**
 * Encrypts a Chithrika flipbook payload strictly inside the browser using
 * AES-256-GCM with a fresh 256-bit key and 96-bit IV, plus SHA-256 integrity hash.
 * The returned key must ONLY be placed in the URL fragment (#k=...) — never uploaded.
 */
export async function encryptFlipbookPayload(
  payload: ChithrikaBookPayloadV1,
  settings: BookReaderSettings
): Promise<EncryptedBookBundle> {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(payload));

  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    plaintextBytes
  );
  const ciphertextBytes = new Uint8Array(ciphertextBuf);
  const ciphertextSha256 = await sha256Hex(ciphertextBytes);

  const envelope: ChithrikaPackageEnvelopeV1 = {
    format: 'chithrika-cpbk',
    packageVersion: 1,
    cipher: 'AES-256-GCM',
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(ciphertextBytes),
    ciphertextSha256,
    pageCount: payload.pages.length,
    chapterCount: payload.chapters.length,
    byteLength: ciphertextBytes.byteLength,
    settings,
    createdAt: new Date().toISOString(),
  };

  return {
    envelope,
    decryptionKeyBase64Url: bytesToBase64Url(keyBytes),
  };
}

/**
 * Verifies SHA-256 integrity and decrypts a Chithrika .cpbk v1 envelope
 * strictly inside browser memory using the URL fragment key.
 */
export async function decryptFlipbookEnvelope(
  envelope: ChithrikaPackageEnvelopeV1,
  keyBase64Url: string,
  expectedSha256Header?: string | null
): Promise<ChithrikaBookPayloadV1> {
  if (
    !envelope ||
    envelope.format !== 'chithrika-cpbk' ||
    envelope.packageVersion !== 1 ||
    envelope.cipher !== 'AES-256-GCM'
  ) {
    throw new Error('Unsupported or invalid Chithrika flipbook package format.');
  }

  const ciphertextBytes = base64ToBytes(envelope.ciphertextBase64);
  const ivBytes = base64ToBytes(envelope.ivBase64);
  const actualSha = await sha256Hex(ciphertextBytes);

  if (actualSha.toLowerCase() !== envelope.ciphertextSha256.toLowerCase()) {
    throw new Error('Package integrity check failed. The encrypted file may be corrupted.');
  }

  if (
    expectedSha256Header &&
    actualSha.toLowerCase() !== expectedSha256Header.toLowerCase()
  ) {
    throw new Error('Server integrity header mismatch.');
  }

  let keyBytes: Uint8Array;
  try {
    keyBytes = base64UrlToBytes(keyBase64Url.trim());
  } catch {
    throw new Error('Invalid decryption key format.');
  }

  if (keyBytes.byteLength !== 32) {
    throw new Error('Decryption key must be a valid 256-bit AES key.');
  }

  const ivCopy = new Uint8Array(ivBytes.byteLength);
  ivCopy.set(ivBytes);
  const keyCopy = new Uint8Array(keyBytes.byteLength);
  keyCopy.set(keyBytes);
  const cipherCopy = new Uint8Array(ciphertextBytes.byteLength);
  cipherCopy.set(ciphertextBytes);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyCopy.buffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  let plaintextBuf: ArrayBuffer;
  try {
    plaintextBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy },
      cryptoKey,
      cipherCopy.buffer
    );
  } catch {
    throw new Error('Unable to decrypt this book. Please check that the full sharing link or key is intact.');
  }

  const decoded = new TextDecoder().decode(plaintextBuf);
  const parsed = JSON.parse(decoded) as ChithrikaBookPayloadV1;

  if (parsed.format !== 'chithrika-flipbook-payload' || !Array.isArray(parsed.pages)) {
    throw new Error('Decrypted content is not a valid Chithrika flipbook.');
  }

  return parsed;
}

/**
 * Optimizes an uploaded image client-side without visibly degrading quality,
 * keeping free-tier R2 / package storage lean.
 */
export async function optimizeImageToDataUrl(
  file: File,
  maxDimension = 1400,
  quality = 0.86
): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPEG, PNG, or WebP image.');
  }

  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas optimization is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = 'image/webp';
    const webp = canvas.toDataURL(outMime, quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function extractFragmentKey(hash: string): string {
  const clean = hash.replace(/^#/, '');
  if (!clean) return '';
  const params = new URLSearchParams(clean);
  const direct = params.get('k');
  if (direct) return direct;
  if (/^[A-Za-z0-9_-]{40,46}$/.test(clean)) return clean;
  return '';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}
