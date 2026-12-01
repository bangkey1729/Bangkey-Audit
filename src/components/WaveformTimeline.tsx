import React, { useEffect, useRef } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Wand2 } from 'lucide-react';
import { SeparatedStem, StemEditParams, StemId } from '../types/audio';

interface WaveformTimelineProps {
  stems: SeparatedStem[];
  stemParams: Record<StemId, StemEditParams>;
  originalPeaks: number[];
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  compareOriginal: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onRestart: () => void;
  onToggleCompareOriginal: (val: boolean) => void;
  onAutoMaster?: () => void;
  isAutoMastering?: boolean;
  isDspPassed?: boolean;
}

const STEM_COLORS: Record<StemId, string> = {
  vocals: '#F59E0B',
  drums: '#38BDF8',
  bass: '#34D399',
  instruments: '#A78BFA',
};

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const WaveformTimeline: React.FC<WaveformTimelineProps> = ({
  stems,
  stemParams,
  originalPeaks,
  duration,
  currentTime,
  isPlaying,
  compareOriginal,
  onTogglePlay,
  onSeek,
  onRestart,
  onToggleCompareOriginal,
  onAutoMaster,
  isAutoMastering,
  isDspPassed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(88, Math.floor(rect.height));

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Subtle horizontal lane dividers
    ctx.strokeStyle = '#1D2432';
    ctx.lineWidth = 1;
    if (!compareOriginal && stems.length > 0) {
      const laneH = h / stems.length;
      for (let i = 1; i < stems.length; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * laneH);
        ctx.lineTo(w, i * laneH);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }

    const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const playheadX = progressRatio * w;

    if (compareOriginal && originalPeaks.length > 0) {
      const barW = w / originalPeaks.length;
      originalPeaks.forEach((amp, i) => {
        const x = i * barW;
        const barH = Math.max(3, amp * (h * 0.82));
        const y = (h - barH) / 2;
        ctx.fillStyle = x <= playheadX ? '#E2E8F0' : '#475569';
        ctx.fillRect(x, y, Math.max(1.5, barW - 1.5), barH);
      });
    } else if (stems.length > 0) {
      const anySolo = Object.values(stemParams).some((p) => p.solo);
      const laneH = h / stems.length;

      stems.forEach((stem, sIdx) => {
        const p = stemParams[stem.id];
        const active = anySolo ? p.solo && !p.muted : !p.muted;
        const laneMid = sIdx * laneH + laneH / 2;
        const peaks = stem.peaks;
        const barW = w / peaks.length;
        const color = STEM_COLORS[stem.id];

        peaks.forEach((amp, i) => {
          const x = i * barW;
          const gainScale = Math.min(1.35, Math.pow(10, p.gainDb / 20));
          const barH = Math.max(2, amp * gainScale * (laneH * 0.78));
          const y = laneMid - barH / 2;
          ctx.fillStyle = !active
            ? '#1E2430'
            : x <= playheadX
              ? color
              : `${color}66`;
          ctx.fillRect(x, y, Math.max(1.2, barW - 1), barH);
        });
      });
    }

    // Playhead indicator
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, h);
    ctx.stroke();

    ctx.restore();
  }, [stems, stemParams, originalPeaks, duration, currentTime, compareOriginal]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className="rounded-xl border border-[#242B38] bg-[#121620] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-4 text-xs font-semibold text-[#080A0F] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E59A2E]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Putar Master</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRestart}
            title="Putar dari awal"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#2A3242] bg-[#171C27] px-3 text-xs font-medium text-[#E6E9EF] transition-colors hover:border-[#4B5563] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ulang</span>
          </button>

          <div className="ml-2 rounded border border-[#242B38] bg-[#080A0F] px-3 py-1.5 font-mono text-sm font-medium text-[#F8FAFC]">
            <span>{formatTimecode(currentTime)}</span>
            <span className="mx-1.5 text-[#4B5563]">/</span>
            <span className="text-[#9CA3AF]">{formatTimecode(duration)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onAutoMaster && (
            <button
              type="button"
              disabled={isAutoMastering}
              onClick={onAutoMaster}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isDspPassed
                  ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#4ADE80] hover:bg-[#16A34A]/25'
                  : 'border-[#E59A2E]/60 bg-[#E59A2E]/15 text-[#FDE68A] hover:bg-[#E59A2E]/25'
              } disabled:opacity-50`}
            >
              {isDspPassed ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isAutoMastering
                  ? 'Mengkalibrasi DSP...'
                  : isDspPassed
                    ? 'Lulus Semua DSP · Kalibrasi Ulang'
                    : 'Auto-Master Semua DSP'}
              </span>
            </button>
          )}

          {/* A/B Comparison Segmented Switch */}
          <div className="flex items-center gap-1 rounded-md border border-[#242B38] bg-[#080A0F] p-1">
            <button
              type="button"
              onClick={() => onToggleCompareOriginal(false)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !compareOriginal
                  ? 'bg-[#1D2432] text-[#F59E0B]'
                  : 'text-[#9CA3AF] hover:text-[#F8FAFC]'
              }`}
            >
              Hasil Suntingan (4 Batang)
            </button>
            <button
              type="button"
              onClick={() => onToggleCompareOriginal(true)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                compareOriginal
                  ? 'bg-[#1D2432] text-[#F8FAFC]'
                  : 'text-[#9CA3AF] hover:text-[#F8FAFC]'
              }`}
            >
              Audio Asli (Sebelum Edit)
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 relative">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="h-24 w-full cursor-pointer rounded-md border border-[#1E2430] bg-[#080A0F]"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
          <span>Klik gelombang suara untuk melompat ke bagian lagu tertentu.</span>
          <div className="flex items-center gap-4 font-mono">
            <span className="text-[#F59E0B]">Vokal</span>
            <span className="text-[#38BDF8]">Drum</span>
            <span className="text-[#34D399]">Bass</span>
            <span className="text-[#A78BFA]">Instrumen</span>
          </div>
        </div>
      </div>
    </div>
  );
};
