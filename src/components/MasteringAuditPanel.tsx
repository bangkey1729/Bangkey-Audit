import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  RefreshCw,
  Wand2,
  XCircle,
} from 'lucide-react';
import { MASTER_PRESETS } from '../audio/masterEngine';
import { AudioAuditReport, MasterParams, MasteringPresetId } from '../types/audio';

interface MasteringAuditPanelProps {
  masterParams: MasterParams;
  onChangeMasterParams: (next: MasterParams) => void;
  autoMasterEnabled: boolean;
  onRunAutoMasterAllDsp: () => void;
  auditReport: AudioAuditReport | null;
  isAuditing: boolean;
  onRunAudit: () => void;
  onExportMasterWav: (bitDepth: 16 | 24) => void;
  onOpenCertificate: () => void;
  isExporting: boolean;
}

export const MasteringAuditPanel: React.FC<MasteringAuditPanelProps> = ({
  masterParams,
  onChangeMasterParams,
  autoMasterEnabled,
  onRunAutoMasterAllDsp,
  auditReport,
  isAuditing,
  onRunAudit,
  onExportMasterWav,
  onOpenCertificate,
  isExporting,
}) => {
  const applyPreset = (presetId: MasteringPresetId) => {
    const preset = MASTER_PRESETS[presetId];
    onChangeMasterParams({
      ...masterParams,
      preset: presetId,
      targetLufs: preset.targetLufs,
      ceilingDbtp: preset.ceilingDbtp,
      driveDb: preset.driveDb,
      stereoGlue: preset.stereoGlue,
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Left: Auto-Mastering & Master Bus Chain Controls */}
      <div className="lg:col-span-5 rounded-xl border border-[#242B38] bg-[#121620] p-6 space-y-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div>
          <p className="font-mono text-xs text-[#E59A2E]">
            KALIBRASI MASTERING OTOMATIS
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-[#F8FAFC]">
            Master Bus & Standar Semua DSP
          </h2>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Sistem otomatis menyetel Gain Drive, True Peak Ceiling (-1.05 dBTP), Glue Compressor, dan fase stereo agar lulus seluruh distributor digital.
          </p>
        </div>

        {/* 1-Click Auto-Master All DSP Action */}
        <div className="rounded-lg border border-[#E59A2E]/40 bg-[#0B0E14] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block font-display text-xs font-bold text-[#FDE68A]">
                Mode Auto-Master Semua DSP
              </span>
              <span className="mt-0.5 block text-[11px] text-[#9CA3AF]">
                {autoMasterEnabled
                  ? 'Aktif otomatis mengikuti setiap suntingan batang'
                  : 'Mode manual aktif · Klik tombol untuk kalibrasi ulang'}
              </span>
            </div>
            <span
              className={`font-mono text-[11px] font-bold shrink-0 ${
                autoMasterEnabled ? 'text-[#4ADE80]' : 'text-[#9CA3AF]'
              }`}
            >
              {autoMasterEnabled ? 'OTOMATIS' : 'MANUAL'}
            </span>
          </div>

          <button
            type="button"
            disabled={isAuditing}
            onClick={onRunAutoMasterAllDsp}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-4 py-2.5 text-xs font-semibold text-[#080A0F] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {isAuditing
                ? 'Mengkalibrasi Master Semua DSP...'
                : 'Kalibrasi Auto-Master Lulus Semua DSP'}
            </span>
          </button>
        </div>

        {/* Target Preset Selector */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#CBD5E1]">
            Profil Target Distributor / Publishing
          </span>
          <div className="space-y-2">
            {(Object.keys(MASTER_PRESETS) as MasteringPresetId[]).map((key) => {
              const p = MASTER_PRESETS[key];
              const active = masterParams.preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#E59A2E] bg-[#1B212E]'
                      : 'border-[#242B38] bg-[#0B0D11] hover:border-[#374151]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-semibold text-[#F8FAFC]">
                      {p.label}
                    </span>
                    {active && (
                      <span className="font-mono text-[11px] font-semibold text-[#E59A2E]">
                        AKTIF
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[#9CA3AF]">
                    {p.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Master Sliders */}
        <div className="space-y-4 border-t border-[#242B38] pt-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="master-drive" className="text-[#CBD5E1]">
                Master Drive / Makeup Gain
              </label>
              <span className="font-mono text-[#F8FAFC]">
                {masterParams.driveDb >= 0 ? '+' : ''}
                {masterParams.driveDb.toFixed(1)} dB
              </span>
            </div>
            <input
              id="master-drive"
              type="range"
              min={-18}
              max={24}
              step={0.5}
              value={masterParams.driveDb}
              onChange={(e) =>
                onChangeMasterParams({
                  ...masterParams,
                  driveDb: parseFloat(e.target.value),
                })
              }
              className="studio-slider mt-1.5 w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="master-glue" className="text-[#CBD5E1]">
                Master Bus Glue Compressor
              </label>
              <span className="font-mono text-[#F8FAFC]">
                {masterParams.stereoGlue}%
              </span>
            </div>
            <input
              id="master-glue"
              type="range"
              min={0}
              max={100}
              step={5}
              value={masterParams.stereoGlue}
              onChange={(e) =>
                onChangeMasterParams({
                  ...masterParams,
                  stereoGlue: parseInt(e.target.value, 10),
                })
              }
              className="studio-slider mt-1.5 w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="master-ceiling" className="text-[#CBD5E1]">
                True Peak Output Ceiling
              </label>
              <span className="font-mono text-[#F59E0B]">
                {masterParams.ceilingDbtp.toFixed(2)} dBTP
              </span>
            </div>
            <input
              id="master-ceiling"
              type="range"
              min={-2.0}
              max={-0.1}
              step={0.05}
              value={masterParams.ceilingDbtp}
              onChange={(e) =>
                onChangeMasterParams({
                  ...masterParams,
                  ceilingDbtp: parseFloat(e.target.value),
                })
              }
              className="studio-slider mt-1.5 w-full"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label
              htmlFor="limiter-toggle"
              className="text-xs font-medium text-[#E6E9EF]"
            >
              Brickwall True-Peak Limiter
            </label>
            <button
              id="limiter-toggle"
              type="button"
              role="switch"
              aria-checked={masterParams.limiterEnabled}
              onClick={() =>
                onChangeMasterParams({
                  ...masterParams,
                  limiterEnabled: !masterParams.limiterEnabled,
                })
              }
              className={`rounded border px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                masterParams.limiterEnabled
                  ? 'border-[#16A34A] bg-[#16A34A]/15 text-[#4ADE80]'
                  : 'border-[#374151] bg-[#0B0D11] text-[#9CA3AF]'
              }`}
            >
              {masterParams.limiterEnabled ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={isAuditing}
          onClick={onRunAudit}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#2E3646] bg-[#181D27] px-4 py-2.5 text-xs font-semibold text-[#E6E9EF] transition-colors hover:border-[#4B5563] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${isAuditing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isAuditing
              ? 'Mengukur Sinyal Master...'
              : 'Uji & Audit Ulang Tanpa Kalibrasi'}
          </span>
        </button>
      </div>

      {/* Right: Measured Technical Audit Scorecard, All-DSP Matrix & Export */}
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-xl border border-[#242B38] bg-[#121620] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242B38] pb-4">
            <div>
              <p className="font-mono text-xs text-[#9CA3AF]">
                LAPORAN PENGUKURAN ITU-R BS.1770 & TRUE PEAK
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#F8FAFC]">
                Audit Kelayakan Distributor & Publishing
              </h3>
            </div>

            {auditReport && (
              <div
                className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 font-mono text-xs font-bold ${
                  auditReport.overallStatus === 'LULUS'
                    ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#4ADE80]'
                    : 'border-[#D97706]/50 bg-[#D97706]/15 text-[#FBBF24]'
                }`}
              >
                {auditReport.overallStatus === 'LULUS' ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {auditReport.overallStatus === 'LULUS'
                    ? 'LULUS SEMUA DSP'
                    : 'PERLU PENYESUAIAN'}
                </span>
              </div>
            )}
          </div>

          {isAuditing && !auditReport ? (
            <div className="py-12 text-center text-sm text-[#9CA3AF]">
              Menjalankan kalibrasi otomatis K-weighted LUFS dan True Peak pada hasil suntingan...
            </div>
          ) : auditReport ? (
            <>
              {/* Key Numerical Strip */}
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-[#242B38] pb-5">
                <div>
                  <span className="block font-mono text-[11px] text-[#9CA3AF]">
                    LOUDNESS
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-[#F8FAFC]">
                    {auditReport.integratedLufs.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#9CA3AF]">LUFS</span>
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-[#9CA3AF]">
                    TRUE PEAK
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-[#F8FAFC]">
                    {auditReport.truePeakDbtp.toFixed(2)}{' '}
                    <span className="text-xs font-normal text-[#9CA3AF]">dBTP</span>
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-[#9CA3AF]">
                    DYNAMIC RANGE
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-[#F8FAFC]">
                    {auditReport.dynamicRangeDb.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#9CA3AF]">dB</span>
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-[#9CA3AF]">
                    PHASE CORR.
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-[#F8FAFC]">
                    {auditReport.phaseCorrelation >= 0 ? '+' : ''}
                    {auditReport.phaseCorrelation.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* All-DSP Platform Compatibility Matrix */}
              <div className="mt-5 border-b border-[#242B38] pb-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-[11px] font-semibold tracking-wide text-[#CBD5E1]">
                    MATRIKS KELULUSAN SEMUA PLATFORM DSP
                  </span>
                  <span className="font-mono text-[11px] text-[#9CA3AF]">
                    {auditReport.dspCompatibility.filter((d) => d.status === 'pass').length} /{' '}
                    {auditReport.dspCompatibility.length} PLATFORM LULUS
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {auditReport.dspCompatibility.map((dsp) => (
                    <div
                      key={dsp.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-[#242B38] bg-[#0B0E14] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-xs font-semibold text-[#F8FAFC] truncate">
                          {dsp.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#9CA3AF] truncate">
                          {dsp.detail}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold shrink-0 ${
                          dsp.status === 'pass'
                            ? 'text-[#4ADE80]'
                            : dsp.status === 'warn'
                              ? 'text-[#FBBF24]'
                              : 'text-[#F87171]'
                        }`}
                      >
                        {dsp.status === 'pass' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : dsp.status === 'warn' ? (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {dsp.status === 'pass'
                            ? 'LULUS'
                            : dsp.status === 'warn'
                              ? 'PERHATIAN'
                              : 'GAGAL'}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical Checklist Table */}
              <div className="mt-4 divide-y divide-[#242B38]">
                {auditReport.checks.map((chk) => (
                  <div key={chk.id} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {chk.status === 'pass' ? (
                          <CheckCircle2
                            className="h-4 w-4 text-[#4ADE80] shrink-0"
                            aria-hidden="true"
                          />
                        ) : chk.status === 'warn' ? (
                          <AlertTriangle
                            className="h-4 w-4 text-[#FBBF24] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="h-4 w-4 text-[#F87171] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-sm font-medium text-[#F8FAFC]">
                          {chk.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs">
                        <span className="text-[#F8FAFC] font-semibold">
                          {chk.measuredText}
                        </span>
                        <span className="text-[#6B7280]">/</span>
                        <span className="text-[#9CA3AF]">Target {chk.targetText}</span>
                      </div>
                    </div>
                    <p className="mt-1 pl-6 text-xs text-[#9CA3AF]">
                      {chk.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* Export & Official Certificate Bar */}
        <div className="rounded-xl border border-[#242B38] bg-[#121620] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                Ekspor Master Siap Distributor & Sertifikat Resmi
              </h3>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                Unduh file audio hasil mastering stereo ({auditReport?.sampleRate || 44100} Hz) beserta sertifikat resmi berstempel Bangkey Lab.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExportMasterWav(24)}
              className="inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-4 py-2.5 text-xs font-semibold text-[#080A0F] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isExporting ? 'Merender...' : 'Unduh Master 24-bit WAV'}</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExportMasterWav(16)}
              className="inline-flex items-center gap-2 rounded-md border border-[#2E3646] bg-[#181D27] px-4 py-2.5 text-xs font-medium text-[#E6E9EF] transition-colors hover:border-[#4B5563] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Master 16-bit WAV</span>
            </button>

            <button
              type="button"
              onClick={onOpenCertificate}
              className="inline-flex items-center gap-2 rounded-md border border-[#E59A2E]/60 bg-[#0B0D11] px-4 py-2.5 text-xs font-semibold text-[#FDE68A] transition-colors hover:bg-[#E59A2E]/15 whitespace-nowrap"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Lihat & Unduh Sertifikat Resmi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
