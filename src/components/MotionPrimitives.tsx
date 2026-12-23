import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

export const CINEMA_EASE = [0.16, 1, 0.3, 1] as const;

interface FilmRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Compositor-only scroll reveal with settling curve inspired by optical shutter motion.
 */
export function FilmReveal({
  children,
  className = '',
  delay = 0,
  y = 22,
}: FilmRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.72, delay, ease: CINEMA_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface RuleDrawProps {
  className?: string;
  delay?: number;
}

/** Hairline dark champagne horizontal rule that expands gracefully from left edge. */
export function RuleDraw({ className = '', delay = 0.08 }: RuleDrawProps) {
  return (
    <motion.div
      initial={{ scaleX: 0, opacity: 0.45 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.85, delay, ease: CINEMA_EASE }}
      style={{ transformOrigin: 'left center' }}
      className={`h-px w-full bg-[#2A251F] ${className}`}
    />
  );
}
