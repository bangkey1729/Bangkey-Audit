import React, { useState } from 'react';
import { AudioWaveform, Disc3, FileAudio, ShieldCheck, Sliders, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { SeparationProgress, TrackMetadata } from '../types/audio';
import { BangkeyTitle } from './BangkeyTitle';
import { PoweredByBangkeyLab } from './PoweredByBangkeyLab';

interface UploadStageProps {
  metadata: TrackMetadata;
  onChangeMetadata: (next: TrackMetadata) => void;
  onFileSelected: (file: File) => void;
  onLoadDemoTrack: () => void;
  isProcessing: boolean;
  progress: SeparationProgress | null;
  errorMessage: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  loadedFileName: string | null;
}

export const UploadStage: React.FC<UploadStageProps> = ({
  metadata,
  onChangeMetadata,
  onFileSelected,
  onLoadDemoTrack,
  isProcessing,
  progress,
  errorMessage,
  fileInputRef,
  loadedFileName,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  return (
    <section className="mx-auto max-w-[1440px] px-6 py-10">
      {/* Animated Centerpiece Console Title */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#222936] pb-7"
      >
        <div>
          <BangkeyTitle variant="hero" />
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#9CA3AF]">
            Pemisah 4 batang audio spektral, penyuntingan presisi per batang, dan audit mastering distributor resmi berstempel Bangkey Lab.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <PoweredByBangkeyLab size="md" tone="dark" />
          <div className="font-mono text-xs text-[#9CA3AF]">
            <span>FORMAT EKSPOR: 24-BIT PCM WAV</span>
            <span className="mx-2 text-[#374151]">·</span>
            <span className="text-[#E59A2E]">ITU-R BS.1770 AUDIT</span>
          </div>
        </div>
      </motion.div>

      {/* Two-Column Studio Intake */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
        {/* Left: Primary Upload & Stem Separation Dropzone */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#242B38] bg-[#121620] p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        >
          <div>
            <p className="font-mono text-xs tracking-wide text-[#E59A2E]">
              STASIUN PEMISAH BATANG & PRA-MASTERING
            </p>
            <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
              Pisahkan setiap batang lagu, sempurnakan mastering, dan terbitkan sertifikat resmi.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">
              Unggah file lagu utuh Anda. Vokal, Drum, Bass, dan Instrumen akan dipisahkan secara otomatis sehingga Anda dapat menyempurnakan EQ, kompresi, dan lebar stereo sebelum dikirim ke distributor maupun publishing.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`mt-7 rounded-lg border border-dashed p-8 text-center transition-colors duration-150 ${
              isDragging
                ? 'border-[#E59A2E] bg-[#E59A2E]/10'
                : 'border-[#2E3646] bg-[#0B0E14] hover:border-[#4B5563]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />

            {isProcessing && progress ? (
              <div className="mx-auto max-w-md py-4">
                <div className="flex items-center justify-between text-xs font-mono text-[#E59A2E]">
                  <span>{progress.stage}</span>
                  <span>{progress.percent}%</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-[#242B38]">
                  <div
                    className="h-full bg-gradient-to-r from-[#D97706] to-[#FBBF24] transition-all duration-150"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <p className="mt-3 text-xs text-[#9CA3AF]">
                  Memproses dekomposisi spektral Mid/Side & transien per frame STFT...
                </p>
              </div>
            ) : (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#2A3242] bg-[#141924] text-[#E59A2E] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                  <FileAudio className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 font-display text-base font-semibold text-[#F8FAFC]">
                  {loadedFileName
                    ? `File aktif: ${loadedFileName}`
                    : 'Seret file lagu lengkap ke sini atau pilih dari perangkat'}
                </p>
                <p className="mt-1.5 text-xs text-[#9CA3AF]">
                  Mendukung WAV, MP3, FLAC, M4A, OGG · Stereo atau Mono · Pemrosesan lokal langsung di browser
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-5 py-2.5 text-sm font-semibold text-[#080A0F] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E59A2E]"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>{loadedFileName ? 'Unggah Lagu Lain' : 'Unggah Lagu Lengkap'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onLoadDemoTrack}
                    className="inline-flex items-center gap-2 rounded-md border border-[#2E3646] bg-[#171C27] px-5 py-2.5 text-sm font-medium text-[#E6E9EF] transition-colors hover:border-[#4B5563] hover:bg-[#1E2533] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E59A2E]"
                  >
                    <Disc3 className="h-4 w-4 text-[#E59A2E]" aria-hidden="true" />
                    <span>Coba Lagu Studio Demo</span>
                  </button>
                </div>
              </>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="mt-4 text-xs font-medium text-[#F87171]"
              >
                {errorMessage}
              </p>
            )}
          </div>
        </motion.div>

        {/* Right: Release & Certificate Metadata Intake */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#242B38] bg-[#121620] p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        >
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Identitas Rilis & Sertifikat Resmi
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Informasi ini dicetak langsung ke dokumen audit dan sertifikat resmi berstempel Bangkey Lab.
            </p>

            <div className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="track-title"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Judul Lagu
                </label>
                <input
                  id="track-title"
                  type="text"
                  value={metadata.title}
                  onChange={(e) =>
                    onChangeMetadata({ ...metadata, title: e.target.value })
                  }
                  placeholder="Contoh: Malam di Pelabuhan"
                  className="mt-1.5 w-full rounded-md border border-[#2A3242] bg-[#080A0F] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#4B5563] focus:border-[#E59A2E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="track-artist"
                    className="block text-xs font-medium text-[#CBD5E1]"
                  >
                    Nama Artis / Penampil
                  </label>
                  <input
                    id="track-artist"
                    type="text"
                    value={metadata.artist}
                    onChange={(e) =>
                      onChangeMetadata({ ...metadata, artist: e.target.value })
                    }
                    placeholder="Contoh: Arjuna Nada"
                    className="mt-1.5 w-full rounded-md border border-[#2A3242] bg-[#080A0F] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#4B5563] focus:border-[#E59A2E] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-producer"
                    className="block text-xs font-medium text-[#CBD5E1]"
                  >
                    Produser / Audio Engineer
                  </label>
                  <input
                    id="track-producer"
                    type="text"
                    value={metadata.producer}
                    onChange={(e) =>
                      onChangeMetadata({ ...metadata, producer: e.target.value })
                    }
                    placeholder="Contoh: Bangkey Lab"
                    className="mt-1.5 w-full rounded-md border border-[#2A3242] bg-[#080A0F] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#4B5563] focus:border-[#E59A2E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="track-distributor"
                    className="block text-xs font-medium text-[#CBD5E1]"
                  >
                    Target Distributor / Publishing
                  </label>
                  <input
                    id="track-distributor"
                    type="text"
                    value={metadata.distributor}
                    onChange={(e) =>
                      onChangeMetadata({ ...metadata, distributor: e.target.value })
                    }
                    placeholder="Spotify, Apple Music, Believe, Tunecore"
                    className="mt-1.5 w-full rounded-md border border-[#2A3242] bg-[#080A0F] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#4B5563] focus:border-[#E59A2E] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-isrc"
                    className="block text-xs font-medium text-[#CBD5E1]"
                  >
                    Kode ISRC (Opsional)
                  </label>
                  <input
                    id="track-isrc"
                    type="text"
                    value={metadata.isrc}
                    onChange={(e) =>
                      onChangeMetadata({ ...metadata, isrc: e.target.value })
                    }
                    placeholder="ID-BK1-26-00001"
                    className="mt-1.5 w-full rounded-md border border-[#2A3242] bg-[#080A0F] px-3.5 py-2 font-mono text-sm text-[#F8FAFC] placeholder-[#4B5563] focus:border-[#E59A2E] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[#242B38] pt-4 flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Nomor Registrasi Audit</span>
            <span className="font-mono font-semibold text-[#FDE68A]">
              {metadata.certificateId}
            </span>
          </div>
        </motion.div>
      </div>

      {/* 3-Step Workflow Strip */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3 border-t border-[#222936] pt-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#242B38] bg-[#121620] text-[#E59A2E]">
            <AudioWaveform className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
              01. Pemisahan 4 Batang Spektral
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
              Memisahkan Vokal, Drum, Bass, dan Instrumen menggunakan STFT Mid/Side & deteksi transien harmonik-perkusif.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#242B38] bg-[#121620] text-[#E59A2E]">
            <Sliders className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
              02. Penyuntingan Presisi Per Batang
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
              Atur Gain, Pan, High-Pass Filter cleanup, EQ 3-band, Kompresor, dan Lebar Stereo tiap batang secara real-time.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#242B38] bg-[#121620] text-[#E59A2E]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
              03. Audit & Sertifikat Bangkey Lab
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
              Pengukuran asli LUFS, True Peak dBTP, serta korelasi fase sebelum unduh Master WAV & sertifikat resmi.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
