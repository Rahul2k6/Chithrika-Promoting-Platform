import { Film } from 'lucide-react';
import { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fallbackLabel?: string;
  dark?: boolean;
}

/**
 * Resilient image component that ensures zero broken-image states and enforces
 * consistent aspect framing with a restrained editorial fallback surface.
 */
export function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fallbackLabel,
  dark = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 p-6 text-center ${
          dark ? 'bg-[#141210] text-[#A8A195]' : 'bg-[#F0ECE3] text-[#706A60]'
        } ${className}`}
      >
        <Film className="h-6 w-6 stroke-[1.35] opacity-70" aria-hidden="true" />
        <span className="max-w-[240px] text-xs tracking-wide">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
