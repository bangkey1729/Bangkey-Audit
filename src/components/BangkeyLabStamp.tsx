import React from 'react';
import { motion } from 'motion/react';

interface BangkeyLabStampProps {
  certificateId: string;
  size?: number;
  variant?: 'gold' | 'ink';
}

const SEAL_BARS = [
  { x: 6, y: 18, h: 14 },
  { x: 14, y: 10, h: 30 },
  { x: 22, y: 4, h: 42 },
  { x: 30, y: 13, h: 24 },
  { x: 38, y: 2, h: 46 },
  { x: 46, y: 12, h: 26 },
  { x: 54, y: 7, h: 36 },
  { x: 62, y: 15, h: 20 },
  { x: 70, y: 19, h: 12 },
];

export const BangkeyLabStamp: React.FC<BangkeyLabStampProps> = ({
  certificateId,
  size = 152,
  variant = 'gold',
}) => {
  const strokeMain = variant === 'gold' ? '#B45309' : '#991B1B';
  const strokeAccent = variant === 'gold' ? '#D97706' : '#B91C1C';
  const textFill = variant === 'gold' ? '#92400E' : '#7F1D1D';

  return (
    <motion.div
      initial={{ scale: 1.28, opacity: 0, rotate: -18 }}
      animate={{ scale: 1, opacity: 1, rotate: -6 }}
      transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ scale: 1.04, rotate: -3 }}
      className="inline-block select-none shrink-0"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Stempel Resmi Powered by Bangkey Lab"
      >
        <defs>
          <path
            id={`top-arc-${certificateId}`}
            d="M 34,110 A 76,76 0 1,1 186,110"
          />
          <path
            id={`bottom-arc-${certificateId}`}
            d="M 188,114 A 78,78 0 1,1 32,114"
          />
          <linearGradient
            id={`gold-sweep-${certificateId}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor={textFill} />
            <stop offset="45%" stopColor="#D97706" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor={textFill} />
          </linearGradient>
        </defs>

        {/* Slowly rotating outer serrated/notched official lab seal ring */}
        <motion.g
          style={{ transformOrigin: '110px 110px' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="110"
            cy="110"
            r="102"
            stroke={strokeMain}
            strokeWidth="3"
            strokeDasharray="4 2.5"
          />
          <circle cx="32" cy="110" r="3" fill={strokeAccent} />
          <circle cx="188" cy="110" r="3" fill={strokeAccent} />
        </motion.g>

        <circle
          cx="110"
          cy="110"
          r="94"
          stroke={strokeMain}
          strokeWidth="2.2"
        />
        <circle
          cx="110"
          cy="110"
          r="64"
          stroke={strokeAccent}
          strokeWidth="1.5"
        />
        <circle
          cx="110"
          cy="110"
          r="59"
          stroke={strokeAccent}
          strokeWidth="0.75"
          strokeDasharray="2 2"
        />

        {/* Top curved seal text: POWERED BY BANGKEY LAB */}
        <motion.text
          fill={`url(#gold-sweep-${certificateId})`}
          fontSize="12.5"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="2.4"
          animate={{ opacity: [0.88, 1, 0.88] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <textPath
            href={`#top-arc-${certificateId}`}
            startOffset="50%"
            textAnchor="middle"
          >
            POWERED BY BANGKEY LAB
          </textPath>
        </motion.text>

        {/* Bottom curved seal text */}
        <text
          fill={textFill}
          fontSize="10.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="1.8"
        >
          <textPath
            href={`#bottom-arc-${certificateId}`}
            startOffset="50%"
            textAnchor="middle"
          >
            TERVERIFIKASI RESMI
          </textPath>
        </text>

        {/* Animated center acoustic waveform emblem */}
        <g transform="translate(68, 78)">
          {SEAL_BARS.map((bar, idx) => (
            <motion.rect
              key={idx}
              x={bar.x}
              y={bar.y}
              width="4"
              height={bar.h}
              rx="2"
              fill={idx % 2 === 0 ? strokeMain : strokeAccent}
              style={{
                transformOrigin: `${bar.x + 2}px ${bar.y + bar.h / 2}px`,
              }}
              animate={{
                scaleY: [0.78, 1.15, 0.84, 1.05, 0.78],
              }}
              transition={{
                duration: 1.5 + (idx % 4) * 0.2,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idx * 0.08,
              }}
            />
          ))}
        </g>

        {/* Center banner bar */}
        <rect
          x="40"
          y="124"
          width="140"
          height="22"
          rx="3"
          fill={strokeMain}
        />
        <text
          x="110"
          y="139"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="1.4"
        >
          MASTERING AUDIT
        </text>
      </svg>
    </motion.div>
  );
};
