import { motion, useInView, useReducedMotion } from 'motion/react';
import { useMemo, useRef } from 'react';
import {
  getMissingReferenceGlyphs,
  layoutWordSvg,
  type LaidOutWord,
} from '../shared/introTypography';
import { MOTION_EASE } from '../shared/motionSystem';

interface IntroWordmarkTextProps {
  text: string;
  className?: string;
  staggerMs?: number;
  delayMs?: number;
  animate?: boolean;
  singleLine?: boolean;
  capHeightEm?: number;
}

const DEFAULT_CAP_HEIGHT_EM = 0.78;

function WordVectorSvg({
  word,
  capHeightEm,
  singleLine,
}: {
  word: LaidOutWord;
  capHeightEm: number;
  singleLine: boolean;
}) {
  const widthEm = Number(((word.width / word.height) * capHeightEm).toFixed(4));

  return (
    <svg
      viewBox={`0 0 ${word.width} ${word.height}`}
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className="block overflow-visible select-none"
      style={{
        width: `${widthEm}em`,
        maxWidth: singleLine ? 'none' : '100%',
        height: 'auto',
        aspectRatio: `${word.width} / ${word.height}`,
      }}
    >
      <g fill="currentColor">
        {word.items.map((item, idx) =>
          item.glyph ? (
            <g
              key={`${item.char}-${idx}`}
              transform={`translate(${item.x}, 0)`}
            >
              {item.glyph.paths.map((d, pIdx) => (
                <path
                  key={pIdx}
                  d={d}
                  fillRule={item.glyph?.fillRule ?? 'nonzero'}
                />
              ))}
            </g>
          ) : (
            <text
              key={`${item.char}-${idx}`}
              x={item.x + item.width / 2}
              y={88}
              textAnchor="middle"
              fill="currentColor"
              fontFamily='"Syne", sans-serif'
              fontWeight="700"
              fontSize="94"
            >
              {item.char}
            </text>
          ),
        )}
      </g>
    </svg>
  );
}

/**
 * Authoritative MANUEL TEJADA custom A-Z vector typography renderer.
 * Preserves SplitText word-stagger entrance animation by default (Phase 13 hero),
 * and supports static single-line rendering for compact UI slots such as the
 * top-left navigation header (Phase 14).
 */
export function IntroWordmarkText({
  text,
  className = '',
  staggerMs = 70,
  delayMs = 0,
  animate = true,
  singleLine = false,
  capHeightEm = DEFAULT_CAP_HEIGHT_EM,
}: IntroWordmarkTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.01 });
  const prefersReduced = useReducedMotion();

  const words = useMemo(() => {
    return text
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => layoutWordSvg(w));
  }, [text]);

  const missingGlyphs = useMemo(() => getMissingReferenceGlyphs(text), [text]);
  const shouldStaticRender = !animate || prefersReduced;

  // Match the authoritative 63.5 / 100 word-space ratio relative to capHeightEm
  const wordGapEm = Number((0.635 * capHeightEm).toFixed(4));

  return (
    <span
      ref={ref}
      aria-label={text}
      data-typography-system="intro-vector-glyphs"
      data-missing-reference-glyphs={
        missingGlyphs.length > 0 ? missingGlyphs.join(',') : undefined
      }
      style={{ columnGap: `${wordGapEm}em` }}
      className={`inline-flex ${
        singleLine
          ? 'flex-nowrap items-center whitespace-nowrap'
          : 'flex-wrap items-baseline gap-y-[0.26em] max-w-full'
      } ${className}`}
    >
      {words.map((word, idx) =>
        shouldStaticRender ? (
          <span
            key={`${word.rawWord}-${idx}`}
            aria-hidden="true"
            className={`inline-block ${singleLine ? 'shrink-0' : 'max-w-full'}`}
          >
            <WordVectorSvg
              word={word}
              capHeightEm={capHeightEm}
              singleLine={singleLine}
            />
          </span>
        ) : (
          <motion.span
            key={`${word.rawWord}-${idx}`}
            aria-hidden="true"
            initial={{ opacity: 0.2, y: 10 }}
            animate={inView ? { opacity: 1, y: 0 } : { opacity: 0.2, y: 10 }}
            transition={{
              duration: 0.3,
              delay: (delayMs + idx * staggerMs) / 1000,
              ease: MOTION_EASE.expoOut,
            }}
            className="inline-block max-w-full will-change-transform"
          >
            <WordVectorSvg
              word={word}
              capHeightEm={capHeightEm}
              singleLine={singleLine}
            />
          </motion.span>
        ),
      )}
    </span>
  );
}

export { IntroWordmarkText as ManuelTejadaTypography };
