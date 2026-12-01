import React from 'react';
import { Download, RotateCcw, Sliders } from 'lucide-react';
import { SeparatedStem, StemEditParams, StemId } from '../types/audio';

interface StemChannelEditorProps {
  stems: SeparatedStem[];
  stemParams: Record<StemId, StemEditParams>;
  selectedStemId: StemId;
  stemLevels: Record<StemId, number>; // 0..1 live RMS meter
  onSelectStem: (id: StemId) => void;
  onUpdateStemParam: (id: StemId, patch: Partial<StemEditParams>) => void;
  onResetStem: (id: StemId) => void;
  onExportStemWav: (id: StemId) => void;
  exportingStemId: StemId | null;
}

const STEM_ACCENT: Record<StemId, string> = {
  vocals: '#F59E0B',
  drums: '#38BDF8',
  bass: '#34D399',
  instruments: '#A78BFA',
};

const STEM_MASTERING_GUIDE: Record<StemId, string> = {
  vocals:
    'Gunakan High-Pass Filter di 80–100 Hz untuk membuang gemuruh mikrofon, lalu beri sentuhan +1.5 dB di High (8 kHz) agar vokal menembus instrumen saat di-mastering.',
  drums:
    'Jaga kompresor di kisaran 35–45% untuk mengikat transient kick & snare. Sedikit dorongan Low (100 Hz) dan High (8 kHz) menjaga punch setelah limiter.',
  bass:
    'Pastikan Lebar Stereo di bawah 30% (mendekati Mono) agar sub-bass tetap fokus dan lolos uji korelasi fase di speaker klub maupun distributor.',
  instruments:
    'Bersihkan area di bawah 95 Hz dengan HPF agar tidak bertabrakan dengan Bass, dan perluas Stereo Width (110–125%) untuk memberi ruang bagi Vokal di tengah.',
};

export const StemChannelEditor: React.FC<StemChannelEditorProps> = ({
  stems,
  stemParams,
  selectedStemId,
  stemLevels,
  onSelectStem,
  onUpdateStemParam,
  onResetStem,
  onExportStemWav,
  exportingStemId,
}) => {
  const activeStem = stems.find((s) => s.id === selectedStemId) || stems[0];
  const activeParams = stemParams[activeStem.id];
  const anySolo = Object.values(stemParams).some((p) => p.solo);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Left: 4-Stem Console Channel Strips */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Konsol 4 Batang Audio Terpisah
          </h2>
          <span className="text-xs text-[#9CA3AF]">
            Pilih batang untuk penyuntingan EQ & dinamika detail
          </span>
        </div>

        <div className="divide-y divide-[#242B38] rounded-xl border border-[#242B38] bg-[#121620] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden">
          {stems.map((stem) => {
            const p = stemParams[stem.id];
            const isSelected = stem.id === activeStem.id;
            const isAudible = anySolo ? p.solo && !p.muted : !p.muted;
            const liveLevel = isAudible ? stemLevels[stem.id] || 0 : 0;
            const accent = STEM_ACCENT[stem.id];

            return (
              <div
                key={stem.id}
                onClick={() => onSelectStem(stem.id)}
                className={`cursor-pointer p-4 transition-colors duration-150 ${
                  isSelected ? 'bg-[#19202E]' : 'hover:bg-[#161B26]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: accent }}
                      />
                      <span className="font-display text-sm font-semibold text-[#F8FAFC] truncate">
                        {stem.label}
                      </span>
                      {isSelected && (
                        <span className="font-mono text-[11px] font-medium text-[#E59A2E]">
                          · SEDANG DISUNTING
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 pl-5 text-xs text-[#9CA3AF] truncate">
                      {stem.subtitle} · RMS {stem.rmsDb.toFixed(1)} dB
                    </p>
                  </div>

                  {/* Solo, Mute, and Download Stem Controls */}
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateStemParam(stem.id, { solo: !p.solo })}
                      aria-pressed={p.solo}
                      title="Solo batang ini"
                      className={`h-8 w-8 rounded border font-mono text-xs font-bold transition-colors ${
                        p.solo
                          ? 'border-[#E59A2E] bg-[#E59A2E] text-[#080A0F]'
                          : 'border-[#2E3646] bg-[#080A0F] text-[#9CA3AF] hover:text-[#F8FAFC]'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStemParam(stem.id, { muted: !p.muted })}
                      aria-pressed={p.muted}
                      title="Bisukan batang ini"
                      className={`h-8 w-8 rounded border font-mono text-xs font-bold transition-colors ${
                        p.muted
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#2E3646] bg-[#080A0F] text-[#9CA3AF] hover:text-[#F8FAFC]'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      disabled={exportingStemId === stem.id}
                      onClick={() => onExportStemWav(stem.id)}
                      title={`Unduh batang ${stem.label} (WAV)`}
                      className="inline-flex h-8 items-center gap-1.5 rounded border border-[#2E3646] bg-[#080A0F] px-2.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#4B5563] hover:text-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {exportingStemId === stem.id ? 'Ekspor...' : 'WAV'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Live RMS Level Bar + Quick Gain & Pan Faders */}
                <div
                  className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-12 items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Gain Fader */}
                  <div className="sm:col-span-7 flex items-center gap-3">
                    <label
                      htmlFor={`gain-${stem.id}`}
                      className="w-10 text-[11px] font-mono text-[#9CA3AF] shrink-0"
                    >
                      LEVEL
                    </label>
                    <input
                      id={`gain-${stem.id}`}
                      type="range"
                      min={-48}
                      max={12}
                      step={0.5}
                      value={p.gainDb}
                      onChange={(e) =>
                        onUpdateStemParam(stem.id, {
                          gainDb: parseFloat(e.target.value),
                        })
                      }
                      className="studio-slider flex-1"
                    />
                    <span className="w-16 text-right font-mono text-xs text-[#F8FAFC] shrink-0">
                      {p.gainDb <= -47.5
                        ? '-inf'
                        : `${p.gainDb >= 0 ? '+' : ''}${p.gainDb.toFixed(1)} dB`}
                    </span>
                  </div>

                  {/* Pan Control */}
                  <div className="sm:col-span-5 flex items-center gap-3">
                    <label
                      htmlFor={`pan-${stem.id}`}
                      className="w-8 text-[11px] font-mono text-[#9CA3AF] shrink-0"
                    >
                      PAN
                    </label>
                    <input
                      id={`pan-${stem.id}`}
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={p.pan}
                      onChange={(e) =>
                        onUpdateStemParam(stem.id, {
                          pan: parseFloat(e.target.value),
                        })
                      }
                      className="studio-slider flex-1"
                    />
                    <span className="w-10 text-right font-mono text-xs text-[#CBD5E1] shrink-0">
                      {Math.abs(p.pan) < 0.04
                        ? 'C'
                        : p.pan < 0
                          ? `L${Math.round(Math.abs(p.pan) * 50)}`
                          : `R${Math.round(p.pan * 50)}`}
                    </span>
                  </div>
                </div>

                {/* Live Audio Signal Meter */}
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-xs bg-[#080A0F]">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.min(100, Math.round(liveLevel * 100))}%`,
                      backgroundColor: liveLevel > 0.9 ? '#DC2626' : accent,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Surgical Parameter Rack for Active Stem */}
      <div className="lg:col-span-5 rounded-xl border border-[#242B38] bg-[#121620] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#242B38] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#E59A2E]">
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PROSESOR BATANG PRESISI</span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-[#F8FAFC]">
              {activeStem.label}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onResetStem(activeStem.id)}
            className="inline-flex items-center gap-1.5 rounded border border-[#2E3646] bg-[#0B0D11] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#4B5563] hover:text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Batang</span>
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Cleanup High-Pass Filter */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="stem-hpf" className="font-medium text-[#E6E9EF]">
                High-Pass Filter (Pembersih Sub-Rumble)
              </label>
              <span className="font-mono text-[#F59E0B]">
                {activeParams.hpfHz} Hz
              </span>
            </div>
            <input
              id="stem-hpf"
              type="range"
              min={20}
              max={220}
              step={5}
              value={activeParams.hpfHz}
              onChange={(e) =>
                onUpdateStemParam(activeStem.id, {
                  hpfHz: parseInt(e.target.value, 10),
                })
              }
              className="studio-slider mt-2 w-full"
            />
          </div>

          {/* 3-Band EQ */}
          <div className="border-t border-[#242B38] pt-4 space-y-4">
            <p className="font-mono text-[11px] font-semibold tracking-wide text-[#9CA3AF]">
              EQUALIZER 3-BAND
            </p>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="eq-low" className="text-[#CBD5E1]">
                  Low Shelf (100 Hz)
                </label>
                <span className="font-mono text-[#F8FAFC]">
                  {activeParams.eqLowDb >= 0 ? '+' : ''}
                  {activeParams.eqLowDb.toFixed(1)} dB
                </span>
              </div>
              <input
                id="eq-low"
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={activeParams.eqLowDb}
                onChange={(e) =>
                  onUpdateStemParam(activeStem.id, {
                    eqLowDb: parseFloat(e.target.value),
                  })
                }
                className="studio-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="eq-mid" className="text-[#CBD5E1]">
                  Mid Presence (1.2 kHz)
                </label>
                <span className="font-mono text-[#F8FAFC]">
                  {activeParams.eqMidDb >= 0 ? '+' : ''}
                  {activeParams.eqMidDb.toFixed(1)} dB
                </span>
              </div>
              <input
                id="eq-mid"
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={activeParams.eqMidDb}
                onChange={(e) =>
                  onUpdateStemParam(activeStem.id, {
                    eqMidDb: parseFloat(e.target.value),
                  })
                }
                className="studio-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="eq-high" className="text-[#CBD5E1]">
                  High Air Shelf (8.0 kHz)
                </label>
                <span className="font-mono text-[#F8FAFC]">
                  {activeParams.eqHighDb >= 0 ? '+' : ''}
                  {activeParams.eqHighDb.toFixed(1)} dB
                </span>
              </div>
              <input
                id="eq-high"
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={activeParams.eqHighDb}
                onChange={(e) =>
                  onUpdateStemParam(activeStem.id, {
                    eqHighDb: parseFloat(e.target.value),
                  })
                }
                className="studio-slider mt-1.5 w-full"
              />
            </div>
          </div>

          {/* Dynamics & Stereo Imaging */}
          <div className="border-t border-[#242B38] pt-4 space-y-4">
            <p className="font-mono text-[11px] font-semibold tracking-wide text-[#9CA3AF]">
              DINAMIKA & CITRA STEREO
            </p>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="stem-comp" className="text-[#CBD5E1]">
                  Kompresor Dinamika
                </label>
                <span className="font-mono text-[#F8FAFC]">
                  {activeParams.compression}%
                </span>
              </div>
              <input
                id="stem-comp"
                type="range"
                min={0}
                max={100}
                step={5}
                value={activeParams.compression}
                onChange={(e) =>
                  onUpdateStemParam(activeStem.id, {
                    compression: parseInt(e.target.value, 10),
                  })
                }
                className="studio-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="stem-width" className="text-[#CBD5E1]">
                  Lebar Stereo (Mid/Side)
                </label>
                <span className="font-mono text-[#F8FAFC]">
                  {activeParams.stereoWidth}%{' '}
                  {activeParams.stereoWidth <= 20
                    ? '(Mono)'
                    : activeParams.stereoWidth >= 120
                      ? '(Lebar)'
                      : ''}
                </span>
              </div>
              <input
                id="stem-width"
                type="range"
                min={0}
                max={150}
                step={5}
                value={activeParams.stereoWidth}
                onChange={(e) =>
                  onUpdateStemParam(activeStem.id, {
                    stereoWidth: parseInt(e.target.value, 10),
                  })
                }
                className="studio-slider mt-1.5 w-full"
              />
            </div>
          </div>

          {/* Engineering Tip */}
          <div className="border-t border-[#242B38] pt-4">
            <p className="text-xs leading-relaxed text-[#9CA3AF]">
              <span className="font-semibold text-[#CBD5E1]">Catatan Lab: </span>
              {STEM_MASTERING_GUIDE[activeStem.id]}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
