import { motion, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { MOTION_EASE } from '../../shared/motionSystem';

interface SplitTextProps {
  text: string;
  className?: string;
  animateBy?: 'words' | 'letters';
  staggerMs?: number;
  delayMs?: number;
}

/**
 * React Bits-inspired SplitText reveal using staggered words or characters.
 * Respects prefers-reduced-motion with immediate static rendering.
 */
export function SplitText({
  text,
  className = '',
  animateBy = 'words',
  staggerMs = 28,
  delayMs = 0,
}: SplitTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.01 });
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <span className={className}>{text}</span>;
  }

  const tokens = animateBy === 'letters' ? Array.from(text) : text.split(' ');

  return (
    <span ref={ref} className={`inline-block ${className}`} aria-label={text}>
      {tokens.map((token, idx) => (
        <motion.span
          key={`${token}-${idx}`}
          aria-hidden="true"
          initial={{ opacity: 0.2, y: 10 }}
          animate={inView ? { opacity: 1, y: 0 } : { opacity: 0.2, y: 10 }}
          transition={{
            duration: 0.3,
            delay: (delayMs + idx * staggerMs) / 1000,
            ease: MOTION_EASE.expoOut,
          }}
          className="inline-block will-change-transform"
        >
          {token === ' ' ? '\u00A0' : token}
          {animateBy === 'words' && idx < tokens.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </span>
  );
}

interface BlurTextProps {
  text: string;
  className?: string;
  animateBy?: 'words' | 'letters';
  direction?: 'top' | 'bottom';
  delayMs?: number;
}

/**
 * Crisp word-staggered reveal with immediate base readability and fast settling.
 */
export function BlurText({
  text,
  className = '',
  animateBy = 'words',
  direction = 'bottom',
  delayMs = 20,
}: BlurTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.01 });
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <span className={className}>{text}</span>;
  }

  const segments =
    animateBy === 'letters' ? Array.from(text) : text.split(' ');
  const yStart = direction === 'top' ? -6 : 6;

  return (
    <span ref={ref} className={`inline-block ${className}`} aria-label={text}>
      {segments.map((seg, i) => (
        <motion.span
          key={`${seg}-${i}`}
          aria-hidden="true"
          initial={{ opacity: 0.25, y: yStart }}
          animate={
            inView
              ? { opacity: 1, y: 0 }
              : { opacity: 0.25, y: yStart }
          }
          transition={{
            duration: 0.24,
            delay: (i * delayMs) / 1000,
            ease: MOTION_EASE.expoOut,
          }}
          className="inline-block will-change-transform"
        >
          {seg === ' ' ? '\u00A0' : seg}
          {animateBy === 'words' && i < segments.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </span>
  );
}

interface DecryptedTextProps {
  text: string;
  className?: string;
  speed?: number;
  maxIterations?: number;
  durationMs?: number;
  animateOn?: 'view' | 'hover' | 'both';
}

const SCRAMBLE_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/:_-';

/**
 * React Bits DecryptedText: time-bounded cryptographic character lock-in
 * reveal tailored for verified Spotify artist IDs, dates, and catalog numbers.
 */
export function DecryptedText({
  text,
  className = '',
  durationMs = 460,
  animateOn = 'view',
}: DecryptedTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const prefersReduced = useReducedMotion();
  const [displayText, setDisplayText] = useState(text);
  const hasPlayedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const runScramble = () => {
    if (prefersReduced) {
      setDisplayText(text);
      return;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    const startTime = performance.now();
    const totalMs = Math.max(180, durationMs);

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / totalMs);
      if (progress >= 1) {
        setDisplayText(text);
        rafRef.current = null;
        return;
      }

      const lockedCount = Math.floor(progress * text.length);
      const next = text
        .split('')
        .map((ch, idx) => {
          if (ch === ' ') return ' ';
          if (idx < lockedCount) return ch;
          return SCRAMBLE_CHARSET[
            Math.floor(Math.random() * SCRAMBLE_CHARSET.length)
          ];
        })
        .join('');
      setDisplayText(next);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    setDisplayText(text);
  }, [text]);

  useEffect(() => {
    if (
      inView &&
      !hasPlayedRef.current &&
      (animateOn === 'view' || animateOn === 'both')
    ) {
      hasPlayedRef.current = true;
      runScramble();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, animateOn, text]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (animateOn === 'hover' || animateOn === 'both') {
      runScramble();
    }
  };

  return (
    <span
      ref={ref}
      onMouseEnter={handleMouseEnter}
      className={className}
      aria-label={text}
    >
      {prefersReduced ? text : displayText}
    </span>
  );
}
