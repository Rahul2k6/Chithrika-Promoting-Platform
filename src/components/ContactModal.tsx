import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CINEMA_EASE } from './MotionPrimitives';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
}

export function ContactModal({ open, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleResetAndClose = () => {
    setError('');
    setSubmitted(false);
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError('Please complete your name, email address, and message.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSubmitted(true);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
        >
          <motion.button
            type="button"
            aria-label="Close contact dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleResetAndClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: CINEMA_EASE }}
            className="relative z-10 w-full max-w-[500px] border border-[#2C261F] bg-[#0F0E0B] p-8 text-[#F5F2EC] shadow-2xl sm:p-10"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#25211C] pb-5">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#C9AC77] uppercase">
                  Studio Inquiry
                </p>
                <h3
                  id="contact-modal-title"
                  className="mt-1 font-serif text-3xl font-medium text-[#FAF8F4]"
                >
                  Contact Chithrika
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={handleResetAndClose}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#2F2A23] text-[#F5F2EC] hover:border-[#C9AC77] hover:bg-[#C9AC77] hover:text-[#070605]"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            {submitted ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#C9AC77] text-[#C9AC77]">
                  <Check className="h-5 w-5 stroke-[1.5]" />
                </div>
                <p className="mt-5 font-serif text-2xl text-[#FAF8F4]">
                  Thank you, {name.trim()}.
                </p>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#C8C1B4]">
                  Your inquiry has been prepared locally. Connect a mail
                  endpoint or backend route when deploying to receive messages
                  directly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setName('');
                    setEmail('');
                    setMessage('');
                    handleResetAndClose();
                  }}
                  className="mt-7 inline-flex h-11 items-center justify-center bg-[#C9AC77] px-7 text-[13px] font-semibold tracking-[0.05em] text-[#070605] hover:bg-[#E5CFA0]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-[12px] font-medium tracking-wide text-[#C8C1B4]"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3.5 text-[14px] text-[#FAF8F4] placeholder:text-[#6E675C] focus:border-[#C9AC77] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-[12px] font-medium tracking-wide text-[#C8C1B4]"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.com"
                    className="mt-2 h-11 w-full border border-[#2F2A23] bg-[#070605] px-3.5 text-[14px] text-[#FAF8F4] placeholder:text-[#6E675C] focus:border-[#C9AC77] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-[12px] font-medium tracking-wide text-[#C8C1B4]"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your film, team, or Android release question."
                    className="mt-2 w-full border border-[#2F2A23] bg-[#070605] p-3.5 text-[14px] text-[#FAF8F4] placeholder:text-[#6E675C] focus:border-[#C9AC77] focus:outline-none"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-[13px] text-[#F2A096]">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="inline-flex h-11 items-center justify-center border border-[#2F2A23] px-5 text-[13px] font-medium text-[#F5F2EC] hover:border-[#C9AC77]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center justify-center bg-[#C9AC77] px-6 text-[13px] font-semibold tracking-[0.05em] text-[#070605] hover:bg-[#E5CFA0]"
                  >
                    Send inquiry
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
