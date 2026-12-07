import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React from 'react';
import { createPortal } from 'react-dom';
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  createModalVariants,
  getStaggerDelaySec,
} from '../../shared/motionSystem';

interface BorderBeamProps {
  className?: string;
}

/**
 * Refined top-edge architectural light beam inspired by Magic UI's BorderBeam.
 * Uses pure CSS transform animation and respects prefers-reduced-motion.
 */
export function BorderBeam({ className = '' }: BorderBeamProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden ${className}`}
    >
      <div className="border-beam-runner h-full w-1/3" />
    </div>
  );
}

interface AnimatedSectionRuleProps {
  className?: string;
  accentWidthClass?: string;
}

/**
 * Architectural hairline divider that draws horizontally across as the section enters view.
 */
export function AnimatedSectionRule({
  className = '',
  accentWidthClass = 'w-14',
}: AnimatedSectionRuleProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <div
        aria-hidden="true"
        className={`relative h-px w-full bg-white/10 ${className}`}
      >
        <span
          className={`absolute left-0 top-0 h-px bg-[#D92B2B] ${accentWidthClass}`}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative h-px w-full overflow-hidden bg-white/10 ${className}`}
    >
      <motion.span
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={MOTION_VIEWPORT}
        transition={{ duration: MOTION_DURATION.slow, ease: MOTION_EASE.expoOut }}
        style={{ transformOrigin: 'left center' }}
        className={`absolute left-0 top-0 h-px bg-[#D92B2B] ${accentWidthClass}`}
      />
    </div>
  );
}

interface EqualizerBarsProps {
  active?: boolean;
  bars?: number;
  className?: string;
  barClassName?: string;
}

/**
 * Compact audio-active spectrum indicator using pure transform scaleY animation.
 */
export function EqualizerBars({
  active = true,
  bars = 3,
  className = '',
  barClassName = 'bg-[#D92B2B]',
}: EqualizerBarsProps) {
  const prefersReduced = useReducedMotion();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end gap-[2px] h-3 ${className}`}
    >
      {Array.from({ length: bars }).map((_, idx) => (
        <span
          key={idx}
          className={`w-[2px] h-full ${barClassName} ${
            active && !prefersReduced ? 'eq-bar' : ''
          }`}
          style={
            active && !prefersReduced
              ? {
                  animationDelay: `${idx * 160}ms`,
                  animationDuration: `${780 + idx * 140}ms`,
                }
              : { transform: active ? 'scaleY(0.75)' : 'scaleY(0.3)' }
          }
        />
      ))}
    </span>
  );
}

interface SectionRevealProps {
  children: React.ReactNode;
  className?: string;
  delayIndex?: number;
  delaySec?: number;
  y?: number;
}

/**
 * Unified compositor-only viewport entrance wrapper using shared motion tokens.
 * Uses high-visibility fallback opacity so scrolled elements never appear missing.
 */
export function SectionReveal({
  children,
  className = '',
  delayIndex = 0,
  delaySec,
  y = 14,
}: SectionRevealProps) {
  const prefersReduced = useReducedMotion();
  const computedDelay =
    delaySec !== undefined
      ? delaySec
      : getStaggerDelaySec(delayIndex, 0.045, 0.28);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.2, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.02 }}
      transition={{
        duration: MOTION_DURATION.base,
        delay: computedDelay,
        ease: MOTION_EASE.expoOut,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  meta?: string;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * Smooth shared-layout segmented selector inspired by Motion Primitives / Animate UI.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = '',
  size = 'md',
}: SegmentedControlProps<T>) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center bg-[#0B0B0E] border border-white/12 p-1 gap-1 max-w-full ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`ui-press relative px-3.5 ${
              size === 'sm' ? 'py-1.5 text-[11px]' : 'py-2 text-xs'
            } font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer ${
              active ? 'text-white font-medium' : 'text-[#9898A2] hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                aria-hidden="true"
                className="absolute inset-0 bg-[#D92B2B]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{opt.label}</span>
              {opt.meta && (
                <span className={active ? 'text-white/85' : 'text-[#6E6E78]'}>
                  {opt.meta}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface EditorialDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  testId?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Animated modal backdrop and crisp architectural dialog frame.
 */
export function EditorialDialog({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  testId,
  maxWidthClass = 'max-w-4xl',
  children,
}: EditorialDialogProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const variants = createModalVariants(prefersReduced);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          data-testid={testId}
          data-lenis-prevent
          initial={variants.backdrop.initial}
          animate={variants.backdrop.animate}
          exit={variants.backdrop.exit}
          onClick={onClose}
          className="fixed inset-0 z-[75] bg-black/88 flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
        >
          <motion.div
            initial={variants.panel.initial}
            animate={variants.panel.animate}
            exit={variants.panel.exit}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidthClass} bg-[#0A0A0D] border border-white/15 overflow-hidden my-auto`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
