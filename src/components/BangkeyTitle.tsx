import React from 'react';
import { motion } from 'motion/react';

interface BangkeyTitleProps {
  variant?: 'hero' | 'navbar';
}

const WORD_1 = 'BANGKEY'.split('');
const WORD_2 = 'AUDIT'.split('');

const EQ_HEIGHTS = [0.42, 0.85, 0.58, 1.0, 0.68, 0.92, 0.48];

export const BangkeyTitle: React.FC<BangkeyTitleProps> = ({
  variant = 'hero',
}) => {
  if (variant === 'navbar') {
    return (
      <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        {/* Mini kinetic acoustic bars */}
        <span
          aria-hidden="true"
          className="inline-flex h-4 items-end gap-[2px]"
        >
          {[0.45, 0.95, 0.65, 0.85].map((h, idx) => (
            <motion.span
              key={idx}
              className="w-[2.5px] rounded-full bg-gradient-to-t from-[#B45309] via-[#E59A2E] to-[#FDE68A]"
              style={{ height: '100%', transformOrigin: 'bottom' }}
              animate={{
                scaleY: [h * 0.45, h, h * 0.55, h * 0.9, h * 0.45],
              }}
              transition={{
                duration: 1.6 + idx * 0.18,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </span>

        <span className="bangkey-text-shimmer font-display text-lg font-extrabold tracking-tight">
          BANGKEY AUDIT
        </span>
      </span>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-4">
      {/* Kinetic Studio Equalizer Emblem */}
      <div
        aria-hidden="true"
        className="flex h-11 items-end gap-1 rounded-md border border-[#2A3242] bg-[#0B0D11] px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
      >
        {EQ_HEIGHTS.map((peak, i) => (
          <motion.span
            key={i}
            className="w-1 rounded-full bg-gradient-to-t from-[#B45309] via-[#E59A2E] to-[#FDE68A]"
            style={{ height: '100%', transformOrigin: 'bottom' }}
            animate={{
              scaleY: [peak * 0.3, peak, peak * 0.45, peak * 0.85, peak * 0.3],
              opacity: [0.75, 1, 0.85, 1, 0.75],
            }}
            transition={{
              duration: 1.35 + (i % 4) * 0.22,
              repeat: Infinity,
              ease: [0.16, 1, 0.3, 1],
              delay: i * 0.08,
            }}
          />
        ))}
      </div>

      {/* Staggered Letter Reveal + Metallic Shimmer Sweep */}
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="inline-flex font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-none">
          {WORD_1.map((char, idx) => (
            <motion.span
              key={`w1-${idx}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: idx * 0.04,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="bangkey-text-shimmer inline-block"
            >
              {char}
            </motion.span>
          ))}
        </span>

        <span className="inline-flex font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-none">
          {WORD_2.map((char, idx) => (
            <motion.span
              key={`w2-${idx}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: 0.28 + idx * 0.045,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="inline-block text-[#E59A2E]"
            >
              {char}
            </motion.span>
          ))}
        </span>
      </div>
    </div>
  );
};
