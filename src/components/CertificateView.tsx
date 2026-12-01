import React, { useState } from 'react';
import { Award, Download, FileCheck2, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import {
  AudioAuditReport,
  MasterParams,
  SeparatedStem,
  StemEditParams,
  StemId,
  TrackMetadata,
} from '../types/audio';
import { BangkeyLabStamp } from './BangkeyLabStamp';
import { PoweredByBangkeyLab } from './PoweredByBangkeyLab';

interface CertificateViewProps {
  metadata: TrackMetadata;
  onChangeMetadata: (next: TrackMetadata) => void;
  auditReport: AudioAuditReport | null;
  masterParams: MasterParams;
  stems: SeparatedStem[];
  stemParams: Record<StemId, StemEditParams>;
  onDownloadCertificatePng: () => Promise<void>;
  onDownloadMasterWav: (bitDepth: 16 | 24) => Promise<void>;
  onDownloadBundle: () => Promise<void>;
  isExporting: boolean;
}

export const CertificateView: React.FC<CertificateViewProps> = ({
  metadata,
  onChangeMetadata,
  auditReport,
  masterParams,
  stems,
  stemParams,
  onDownloadCertificatePng,
  onDownloadMasterWav,
  onDownloadBundle,
  isExporting,
}) => {
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);

  const handlePngClick = async () => {
    setIsDownloadingPng(true);
    try {
      await onDownloadCertificatePng();
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const formattedDate = auditReport
    ? new Date(auditReport.auditedAtIso).toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      })
    : new Date().toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      });

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      {/* Top Action & Quick Metadata Bar */}
      <div className="rounded-xl border border-[#242B38] bg-[#121620] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Sertifikat Audit Resmi & Paket Unduhan Distributor
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Sertifikat dilengkapi nomor registrasi unik dan stempel resmi &ldquo;Powered by Bangkey Lab&rdquo;.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isExporting || isDownloadingPng || !auditReport}
              onClick={onDownloadBundle}
              className="inline-flex items-center gap-2 rounded-md bg-[#E59A2E] px-4 py-2 text-xs font-semibold text-[#0B0D11] transition-colors hover:bg-[#F59E0B] disabled:opacity-50 whitespace-nowrap"
            >
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Paket Lengkap (WAV + Sertifikat)</span>
            </button>

            <button
              type="button"
              disabled={isDownloadingPng || !auditReport}
              onClick={handlePngClick}
              className="inline-flex items-center gap-2 rounded-md border border-[#2E3646] bg-[#181D27] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#4B5563] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#E59A2E]" aria-hidden="true" />
              <span>
                {isDownloadingPng ? 'Membuat PNG...' : 'Unduh Sertifikat (PNG)'}
              </span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => onDownloadMasterWav(24)}
              className="inline-flex items-center gap-2 rounded-md border border-[#2E3646] bg-[#181D27] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#4B5563] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Master WAV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-md border border-[#2E3646] bg-[#0B0D11] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#4B5563] whitespace-nowrap"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {/* Inline Editable Fields before download */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#242B38] pt-4 sm:grid-cols-4">
          <div>
            <label className="block text-[11px] font-medium text-[#9CA3AF]">
              Judul Lagu
            </label>
            <input
              type="text"
              value={metadata.title}
              onChange={(e) =>
                onChangeMetadata({ ...metadata, title: e.target.value })
              }
              className="mt-1 w-full rounded border border-[#2A3242] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#E59A2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#9CA3AF]">
              Artis
            </label>
            <input
              type="text"
              value={metadata.artist}
              onChange={(e) =>
                onChangeMetadata({ ...metadata, artist: e.target.value })
              }
              className="mt-1 w-full rounded border border-[#2A3242] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#E59A2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#9CA3AF]">
              Produser / Engineer
            </label>
            <input
              type="text"
              value={metadata.producer}
              onChange={(e) =>
                onChangeMetadata({ ...metadata, producer: e.target.value })
              }
              className="mt-1 w-full rounded border border-[#2A3242] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#E59A2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#9CA3AF]">
              Target Distributor / Publishing
            </label>
            <input
              type="text"
              value={metadata.distributor}
              onChange={(e) =>
                onChangeMetadata({ ...metadata, distributor: e.target.value })
              }
              className="mt-1 w-full rounded border border-[#2A3242] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#E59A2E] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Archival Certificate Document Preview */}
      <div
        id="certificate-print-area"
        className="rounded-sm border-4 border-[#1E2430] bg-[#FAF8F3] p-3 text-[#111827] shadow-xl"
      >
        <div className="border-2 border-[#B45309] bg-[#FAF8F3]">
          {/* Dark Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111622] px-8 py-6 text-white">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-[#E59A2E]">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>BANGKEY AUDIT · LABORATORIUM MASTERING & DISTRIBUSI</span>
              </div>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                SERTIFIKAT AUDIT KELAYAKAN MASTERING
              </h1>
            </div>

            <div className="text-left sm:text-right">
              <span className="block font-mono text-[11px] text-[#9CA3AF]">
                NOMOR REGISTRASI RESMI
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-[#FDE68A]">
                {metadata.certificateId}
              </span>
            </div>
          </div>

          <div className="p-8 space-y-7">
            {/* Release Identity + Verdict Box */}
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-b border-[#D1D5DB] pb-6">
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-wider text-[#6B7280]">
                  IDENTITAS KARYA & TARGET PENERBITAN
                </p>
                <p className="mt-1.5 font-display text-3xl font-extrabold text-[#111827]">
                  {metadata.title || 'Tanpa Judul'}
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#374151]">
                  Artis: {metadata.artist || 'Independen'} · Produser:{' '}
                  {metadata.producer || 'Bangkey Lab'}
                </p>
                <p className="mt-1 font-mono text-xs text-[#6B7280]">
                  Distributor: {metadata.distributor || 'DSP Global & Publishing'} · ISRC:{' '}
                  {metadata.isrc || 'N/A'} · Diaudit: {formattedDate}
                </p>
              </div>

              {auditReport && (
                <div
                  className={`shrink-0 rounded border-2 px-5 py-3.5 ${
                    auditReport.overallStatus === 'LULUS'
                      ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                      : 'border-[#D97706] bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  <span className="block font-mono text-[11px] font-bold">
                    STATUS KELAYAKAN
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-extrabold">
                    {auditReport.overallStatus === 'LULUS'
                      ? 'LULUS SEMUA DSP & MASTER'
                      : 'PERLU PENYESUAIAN'}
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px]">
                    Spotify · Apple Music · YouTube · TikTok · Tidal · Publishing
                  </span>
                </div>
              )}
            </div>

            {/* Technical Metrics Grid */}
            {auditReport && (
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-wider text-[#6B7280]">
                  HASIL PENGUKURAN AKUSTIK & MASTERING
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="border border-[#E5E7EB] bg-white p-3.5">
                    <span className="block font-mono text-[10px] font-semibold text-[#6B7280]">
                      INTEGRATED LOUDNESS
                    </span>
                    <span className="mt-1.5 block font-mono text-lg font-bold text-[#111827]">
                      {auditReport.integratedLufs.toFixed(1)} LUFS
                    </span>
                  </div>
                  <div className="border border-[#E5E7EB] bg-white p-3.5">
                    <span className="block font-mono text-[10px] font-semibold text-[#6B7280]">
                      TRUE PEAK CEILING
                    </span>
                    <span className="mt-1.5 block font-mono text-lg font-bold text-[#111827]">
                      {auditReport.truePeakDbtp.toFixed(2)} dBTP
                    </span>
                  </div>
                  <div className="border border-[#E5E7EB] bg-white p-3.5">
                    <span className="block font-mono text-[10px] font-semibold text-[#6B7280]">
                      DYNAMIC RANGE
                    </span>
                    <span className="mt-1.5 block font-mono text-lg font-bold text-[#111827]">
                      {auditReport.dynamicRangeDb.toFixed(1)} dB
                    </span>
                  </div>
                  <div className="border border-[#E5E7EB] bg-white p-3.5">
                    <span className="block font-mono text-[10px] font-semibold text-[#6B7280]">
                      PHASE CORRELATION
                    </span>
                    <span className="mt-1.5 block font-mono text-lg font-bold text-[#111827]">
                      {auditReport.phaseCorrelation >= 0 ? '+' : ''}
                      {auditReport.phaseCorrelation.toFixed(2)}
                    </span>
                  </div>
                  <div className="border border-[#E5E7EB] bg-white p-3.5">
                    <span className="block font-mono text-[10px] font-semibold text-[#6B7280]">
                      SIGNAL INTEGRITY
                    </span>
                    <span className="mt-1.5 block font-mono text-lg font-bold text-[#111827]">
                      {auditReport.clippedSamples} KLIP
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 4-Stem Verification Table */}
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#6B7280]">
                VERIFIKASI PEMISAHAN & PENYUNTINGAN BATANG (4-STEM AUDIT)
              </p>
              <div className="mt-3 overflow-x-auto border border-[#E5E7EB]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#111622] font-mono text-[11px] text-white">
                      <th className="px-4 py-2.5 font-semibold">BATANG AUDIO</th>
                      <th className="px-4 py-2.5 font-semibold text-right">GAIN</th>
                      <th className="px-4 py-2.5 font-semibold text-right">HPF</th>
                      <th className="px-4 py-2.5 font-semibold text-right">
                        EQ (L / M / H)
                      </th>
                      <th className="px-4 py-2.5 font-semibold text-right">KOMP.</th>
                      <th className="px-4 py-2.5 font-semibold text-right">STEREO</th>
                      <th className="px-4 py-2.5 font-semibold text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] bg-white">
                    {stems.map((stem) => {
                      const p = stemParams[stem.id];
                      return (
                        <tr key={stem.id}>
                          <td className="px-4 py-2.5 font-semibold text-[#111827]">
                            {stem.label}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#374151]">
                            {p.gainDb >= 0 ? '+' : ''}
                            {p.gainDb.toFixed(1)} dB
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#374151]">
                            {p.hpfHz} Hz
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#374151]">
                            {p.eqLowDb >= 0 ? '+' : ''}
                            {p.eqLowDb.toFixed(1)} / {p.eqMidDb >= 0 ? '+' : ''}
                            {p.eqMidDb.toFixed(1)} / {p.eqHighDb >= 0 ? '+' : ''}
                            {p.eqHighDb.toFixed(1)} dB
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#374151]">
                            {p.compression}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[#374151]">
                            {p.stereoWidth}%
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono font-bold ${
                              p.muted ? 'text-[#B91C1C]' : 'text-[#047857]'
                            }`}
                          >
                            {p.muted ? 'DI-MUTE' : 'AKTIF · BERSIH'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Declaration & Official "Powered by Bangkey Lab" Stamp */}
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-t border-[#D1D5DB] pt-6">
              <div className="max-w-xl">
                <p className="font-display text-sm font-bold text-[#1F2937]">
                  Pernyataan Pengesahan Teknis Laboratorium
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                  Dokumen ini menerangkan bahwa seluruh batang audio (Vokal, Drum, Bass, dan Instrumen) telah dipisahkan, disunting secara presisi, dan diaudit terhadap standar loudness, headroom, serta korelasi fase untuk pengiriman ke distributor digital maupun lembaga publishing resmi.
                </p>

                <div className="mt-4 w-72">
                  {/* Official Auditor Signature */}
                  <div className="-mb-3 pl-2">
                    <motion.img
                      src="/assets/aistudio/Picsart_26-12-01_17-54-58-929_380c895d.png"
                      alt="Tanda Tangan Kepala Auditor Bangkey Lab"
                      className="h-24 w-auto object-contain mix-blend-multiply select-none pointer-events-none"
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>

                  <div className="border-t-2 border-[#111827] pt-2">
                    <p className="font-display text-xs font-bold text-[#111827]">
                      Kepala Auditor Mastering · Bangkey Lab
                    </p>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      VERIFIED HASH: {metadata.certificateId}-BKL
                    </p>
                  </div>
                </div>
              </div>

              {/* Official Stamp: Powered by Bangkey Lab */}
              <div className="flex flex-col items-center md:items-end gap-2 shrink-0">
                <BangkeyLabStamp
                  certificateId={metadata.certificateId}
                  size={168}
                  variant="gold"
                />
                <PoweredByBangkeyLab size="sm" tone="light" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
