import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MessageCircle,
  Phone,
  X,
  Youtube,
} from 'lucide-react';
import { useEffect } from 'react';
import type { AuthorPublicInfo } from '../../types/publish';
import { CINEMA_EASE } from '../MotionPrimitives';

interface ContactAuthorModalProps {
  author: AuthorPublicInfo | null;
  onClose: () => void;
}

function safeDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

export function ContactAuthorModal({ author, onClose }: ContactAuthorModalProps) {
  useEffect(() => {
    if (!author) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [author, onClose]);

  const contact = author?.contact;
  const hasPublicEmail = Boolean(contact?.publicEmail);
  const hasPublicPhone = Boolean(contact?.publicPhone);
  const waDigits = safeDigits(contact?.whatsappNumber);
  const hasWhatsapp = waDigits.length >= 7 && contact?.preferredMethod === 'whatsapp';
  const socialEntries = contact?.socialLinks
    ? Object.entries(contact.socialLinks).filter(([, url]) => Boolean(url))
    : [];

  return (
    <AnimatePresence>
      {author && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-author-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
        >
          <motion.button
            type="button"
            aria-label="Close author contact dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#050403]/80 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: CINEMA_EASE }}
            className="relative z-10 w-full max-w-[480px] border border-[#C9AC77]/40 bg-[#12100D]/95 p-7 text-[#F5F2EC] shadow-2xl backdrop-blur-xl sm:p-9"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center border border-white/15 text-[#F5F2EC] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
            >
              <X className="h-4 w-4 stroke-[1.6]" />
            </button>

            <p className="font-mono text-[11px] tracking-[0.18em] text-[#C9AC77] uppercase">
              Contact Author
            </p>
            <h3
              id="contact-author-title"
              className="mt-2 pr-10 font-serif text-3xl font-medium text-[#FAF8F4]"
            >
              {author.displayName}
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[#9E978B]">
              Only contact methods this author chose to make public are displayed below.
            </p>

            <div className="mt-6 space-y-3 border-t border-[#25211C] pt-6">
              {hasPublicEmail && contact?.publicEmail && (
                <a
                  href={`mailto:${encodeURIComponent(contact.publicEmail)}`}
                  className="flex min-h-[48px] items-center justify-between border border-[#2F2A23] bg-[#0B0A08] px-4 py-3 text-[13.5px] text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                >
                  <span className="flex items-center gap-3 truncate">
                    <Mail className="h-4 w-4 shrink-0 text-[#C9AC77]" aria-hidden="true" />
                    <span className="truncate">{contact.publicEmail}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9E978B]" aria-hidden="true" />
                </a>
              )}

              {hasPublicPhone && contact?.publicPhone && (
                <a
                  href={`tel:${encodeURIComponent(contact.publicPhone)}`}
                  className="flex min-h-[48px] items-center justify-between border border-[#2F2A23] bg-[#0B0A08] px-4 py-3 text-[13.5px] text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                >
                  <span className="flex items-center gap-3">
                    <Phone className="h-4 w-4 shrink-0 text-[#C9AC77]" aria-hidden="true" />
                    <span>{contact.publicPhone}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9E978B]" aria-hidden="true" />
                </a>
              )}

              {hasWhatsapp && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] items-center justify-between border border-[#2F2A23] bg-[#0B0A08] px-4 py-3 text-[13.5px] text-[#FAF8F4] transition-colors hover:border-[#C9AC77]"
                >
                  <span className="flex items-center gap-3">
                    <MessageCircle
                      className="h-4 w-4 shrink-0 text-[#C9AC77]"
                      aria-hidden="true"
                    />
                    <span>Message on WhatsApp</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9E978B]" aria-hidden="true" />
                </a>
              )}

              {!hasPublicEmail && !hasPublicPhone && !hasWhatsapp && socialEntries.length === 0 && (
                <p className="border border-[#25211C] bg-[#0B0A08] p-4 text-[13.5px] text-[#B8B1A5]">
                  This author has chosen not to publish direct contact details.
                </p>
              )}
            </div>

            {socialEntries.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-[#25211C] pt-5">
                {socialEntries.map(([platform, url]) => {
                  const Icon =
                    platform === 'instagram'
                      ? Instagram
                      : platform === 'linkedin'
                      ? Linkedin
                      : platform === 'youtube'
                      ? Youtube
                      : Globe;
                  return (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-2 border border-[#2F2A23] px-4 text-[12px] font-medium capitalize text-[#E5CFA0] transition-colors hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {platform}
                    </a>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
