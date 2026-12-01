import React from 'react';
import { motion } from 'motion/react';

interface PoweredByBangkeyLabProps {
  size?: 'sm' | 'md';
  tone?: 'dark' | 'light';
}

const PREFIX = 'Powered by';
const BRAND_WORDS = ['Bangkey', 'Lab'];

export const PoweredByBangkeyLab: React.FC<PoweredByBangkeyLabProps> = ({
  size = 'sm',
  tone = 'dark',
}) => {
  const isMd = size === 'md';
  const prefixColor = tone === 'light' ? 'text-[#4B5563]' : 'text-[#9CA3AF]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative inline-flex items-center gap-2.5 select-none group"
    >
      {/* Animated mini acoustic equalizer crest */}
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 items-end gap-[2px]"
      >
        {[0.5, 1.0, 0.65].map((peak, i) => (
          <motion.span
            key={i}
            className="w-[2px] rounded-full bg-gradient-to-t from-[#B45309] via-[#E59A2E] to-[#FDE68A]"
            style={{ height: '100%', transformOrigin: 'bottom' }}
            animate={{
              scaleY: [peak * 0.35, peak, peak * 0.45, peak * 0.9, peak * 0.35],
            }}
            transition={{
              duration: 1.4 + i * 0.22,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </span>

      <span
        className={`relative inline-flex items-baseline gap-1.5 ${
          isMd ? 'text-sm' : 'text-xs'
        }`}
      >
        <span className={`font-medium tracking-wide ${prefixColor}`}>
          {PREFIX}
        </span>

        <span className="relative inline-flex items-baseline gap-1 font-display font-bold tracking-tight">
          {BRAND_WORDS.map((word, wIdx) => (
            <span key={word} className="inline-flex">
              {word.split('').map((char, cIdx) => (
                <motion.span
                  key={`${wIdx}-${cIdx}`}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: 0.1 + (wIdx * 7 + cIdx) * 0.03,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={
                    tone === 'light'
                      ? 'text-[#B45309] transition-transform duration-150 group-hover:-translate-y-[1px]'
                      : 'bangkey-text-shimmer transition-transform duration-150 group-hover:-translate-y-[1px]'
                  }
                >
                  {char}
                </motion.span>
              ))}
            </span>
          ))}

          {/* Traveling metallic light sweep underline */}
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 inset-x-0 h-[1.5px] overflow-hidden rounded-full bg-[#E59A2E]/20"
          >
            <motion.span
              className="block h-full w-1/2 bg-gradient-to-r from-transparent via-[#FDE68A] to-transparent"
              animate={{ x: ['-100%', '220%'] }}
              transition={{
                duration: 2.6,
                repeat: Infinity,
                repeatDelay: 1.2,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
          </span>
        </span>
      </span>
    </motion.div>
  );
};
