import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createResilientAudioContext,
  decodeAudioWithAutoRecovery,
  sanitizeAudioBuffer,
} from './audio/audioRecovery';
import {
  analyzeMasterAudioAudit,
  autoMasterForAllDsp,
  buildMasterBusChain,
  buildStemProcessingChain,
  dbToLinear,
  DEFAULT_STEM_PARAMS,
  MASTER_PRESETS,
  renderMasteredBuffer,
  renderSingleEditedStem,
} from './audio/masterEngine';
import { generateStudioDemoAudioBuffer } from './audio/demoTrack';
import { separateAudioIntoStems } from './audio/stemSeparator';
import {
  encodeAudioBufferToWav,
  extractWaveformPeaks,
  triggerBlobDownload,
} from './audio/wavEncoder';
import { CertificateView } from './components/CertificateView';
import { Header } from './components/Header';
import { MasteringAuditPanel } from './components/MasteringAuditPanel';
import { PoweredByBangkeyLab } from './components/PoweredByBangkeyLab';
import { StemChannelEditor } from './components/StemChannelEditor';
import { UploadStage } from './components/UploadStage';
import { WaveformTimeline } from './components/WaveformTimeline';
import {
  AudioAuditReport,
  MasterParams,
  SeparatedStem,
  SeparationProgress,
  StemEditParams,
  StemId,
  TrackMetadata,
  WorkspaceTab,
} from './types/audio';
import { renderCertificateToPngBlob } from './utils/certificateRenderer';

function generateCertificateId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BKA-${y}${m}${d}-${rand}`;
}

interface LiveStemNodes {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  hpfNode: BiquadFilterNode;
  lowEq: BiquadFilterNode;
  midEq: BiquadFilterNode;
  highEq: BiquadFilterNode;
  compNode: DynamicsCompressorNode;
  panNode: StereoPannerNode;
  sideGain: GainNode;
  analyser?: AnalyserNode;
}

interface LiveMasterNodes {
  input: GainNode;
  glueComp: DynamicsCompressorNode;
  driveGain: GainNode;
  limiter: DynamicsCompressorNode;
  ceilingGain: GainNode;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('upload');
  const [metadata, setMetadata] = useState<TrackMetadata>(() => ({
    title: '',
    artist: '',
    producer: 'Bangkey Studio',
    distributor: 'Spotify, Apple Music & Publishing',
    isrc: '',
    certificateId: generateCertificateId(),
  }));

  const [originalBuffer, setOriginalBuffer] = useState<AudioBuffer | null>(null);
  const [originalPeaks, setOriginalPeaks] = useState<number[]>([]);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);

  const [stems, setStems] = useState<SeparatedStem[]>([]);
  const [stemParams, setStemParams] = useState<Record<StemId, StemEditParams>>(
    () => ({
      vocals: { ...DEFAULT_STEM_PARAMS.vocals },
      drums: { ...DEFAULT_STEM_PARAMS.drums },
      bass: { ...DEFAULT_STEM_PARAMS.bass },
      instruments: { ...DEFAULT_STEM_PARAMS.instruments },
    })
  );
  const [selectedStemId, setSelectedStemId] = useState<StemId>('vocals');

  const [masterParams, setMasterParams] = useState<MasterParams>(() => ({
    preset: 'all_dsp',
    driveDb: MASTER_PRESETS.all_dsp.driveDb,
    ceilingDbtp: MASTER_PRESETS.all_dsp.ceilingDbtp,
    limiterEnabled: true,
    stereoGlue: MASTER_PRESETS.all_dsp.stereoGlue,
    targetLufs: MASTER_PRESETS.all_dsp.targetLufs,
  }));
  const [autoMasterEnabled, setAutoMasterEnabled] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<SeparationProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const [auditReport, setAuditReport] = useState<AudioAuditReport | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportingStemId, setExportingStemId] = useState<StemId | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [stemLevels, setStemLevels] = useState<Record<StemId, number>>({
    vocals: 0,
    drums: 0,
    bass: 0,
    instruments: 0,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playStartCtxTimeRef = useRef<number>(0);
  const playOffsetRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const liveStemsRef = useRef<Partial<Record<StemId, LiveStemNodes>>>({});
  const liveOriginalSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const liveMasterRef = useRef<LiveMasterNodes | null>(null);

  const duration = originalBuffer?.duration || 0;

  const stopPlaybackNodes = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    (Object.keys(liveStemsRef.current) as StemId[]).forEach((id) => {
      const node = liveStemsRef.current[id];
      if (node) {
        try {
          node.source.stop();
          node.source.disconnect();
        } catch {
          // Ignore already stopped sources
        }
      }
    });
    liveStemsRef.current = {};

    if (liveOriginalSourceRef.current) {
      try {
        liveOriginalSourceRef.current.stop();
        liveOriginalSourceRef.current.disconnect();
      } catch {
        // Ignore already stopped
      }
      liveOriginalSourceRef.current = null;
    }
    liveMasterRef.current = null;

    setStemLevels({ vocals: 0, drums: 0, bass: 0, instruments: 0 });
  }, []);

  const runTechnicalAudit = useCallback(
    async (
      targetStems: SeparatedStem[],
      targetStemParams: Record<StemId, StemEditParams>,
      targetMasterParams: MasterParams
    ) => {
      if (targetStems.length === 0) return;
      setIsAuditing(true);
      try {
        const rendered = await renderMasteredBuffer(
          targetStems,
          targetStemParams,
          targetMasterParams
        );
        const report = await analyzeMasterAudioAudit(rendered, targetMasterParams);
        setAuditReport(report);
      } catch (err) {
        console.error('Audit error:', err);
      } finally {
        setIsAuditing(false);
      }
    },
    []
  );

  const runAutoMasterCalibration = useCallback(
    async (
      targetStems: SeparatedStem[],
      targetStemParams: Record<StemId, StemEditParams>,
      targetMasterParams: MasterParams
    ) => {
      if (targetStems.length === 0) return;
      setIsAuditing(true);
      try {
        const result = await autoMasterForAllDsp(
          targetStems,
          targetStemParams,
          targetMasterParams
        );
        setStemParams(result.calibratedStemParams);
        setMasterParams(result.calibratedMasterParams);
        setAuditReport(result.auditReport);
        setAutoMasterEnabled(true);
      } catch (err) {
        console.error('Auto-master calibration error:', err);
      } finally {
        setIsAuditing(false);
      }
    },
    []
  );

  const showRecoveryBanner = useCallback((msg: string) => {
    setRecoveryNotice(msg);
  }, []);

  useEffect(() => {
    if (!recoveryNotice) return;
    const timer = window.setTimeout(() => setRecoveryNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [recoveryNotice]);

  // Global error & unhandled rejection auto-recovery
  useEffect(() => {
    const handleGlobalFailure = (event: ErrorEvent | PromiseRejectionEvent) => {
      // Unblock any stuck processing/export states automatically
      setIsProcessing(false);
      setIsAuditing(false);
      setIsExporting(false);
      setExportingStemId(null);

      const reason =
        'reason' in event ? event.reason : event.error || event.message;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason instanceof Error
            ? reason.message
            : '';

      if (
        msg.toLowerCase().includes('audiocontext') ||
        msg.toLowerCase().includes('audio') ||
        msg.toLowerCase().includes('decode')
      ) {
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
        stopPlaybackNodes();
        setIsPlaying(false);
        showRecoveryBanner('Sistem audio dipulihkan otomatis setelah gangguan runtime.');
      }
    };

    window.addEventListener('error', handleGlobalFailure);
    window.addEventListener('unhandledrejection', handleGlobalFailure);
    return () => {
      window.removeEventListener('error', handleGlobalFailure);
      window.removeEventListener('unhandledrejection', handleGlobalFailure);
    };
  }, [stopPlaybackNodes, showRecoveryBanner]);

  const startPlaybackAt = useCallback(
    async (offsetSec: number, useOriginal: boolean) => {
      if (!originalBuffer || stems.length === 0) return;
      stopPlaybackNodes();

      const attemptStart = async (forceFreshDefaultCtx: boolean) => {
        if (forceFreshDefaultCtx && audioCtxRef.current) {
          await audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }

        const { ctx, recovered } = await createResilientAudioContext(
          audioCtxRef.current,
          forceFreshDefaultCtx ? undefined : originalBuffer.sampleRate
        );
        audioCtxRef.current = ctx;
        if (recovered) {
          showRecoveryBanner('AudioContext disesuaikan otomatis dengan perangkat Anda.');
        }

        const clampedOffset = Math.max(
          0,
          Math.min(Math.max(0, originalBuffer.duration - 0.05), offsetSec)
        );
        playOffsetRef.current = clampedOffset;
        playStartCtxTimeRef.current = ctx.currentTime;

        if (useOriginal) {
          const src = ctx.createBufferSource();
          src.buffer = originalBuffer;
          src.connect(ctx.destination);
          src.start(0, clampedOffset);
          liveOriginalSourceRef.current = src;
        } else {
          const masterBus = buildMasterBusChain(ctx, masterParams, ctx.destination);
          liveMasterRef.current = masterBus;

          const anySolo = Object.values(stemParams).some((p) => p.solo);
          stems.forEach((stem) => {
            const chain = buildStemProcessingChain(
              ctx,
              stem.buffer,
              stemParams[stem.id] ?? DEFAULT_STEM_PARAMS[stem.id],
              anySolo,
              masterBus.input
            );
            chain.source.start(0, clampedOffset);
            liveStemsRef.current[stem.id] = chain;
          });
        }
      };

      try {
        await attemptStart(false);
      } catch {
        // Automatic single retry with fresh system-default AudioContext
        try {
          stopPlaybackNodes();
          await attemptStart(true);
          showRecoveryBanner('Pemutaran audio dipulihkan otomatis.');
        } catch {
          setIsPlaying(false);
          setErrorMessage(
            'Perangkat audio browser sedang terkunci. Klik Putar lagi untuk mencoba ulang.'
          );
          return;
        }
      }

      setErrorMessage(null);
      setIsPlaying(true);

      const timeData = new Float32Array(256);
      const tick = () => {
        if (!audioCtxRef.current) return;
        const elapsed =
          audioCtxRef.current.currentTime - playStartCtxTimeRef.current;
        const pos = playOffsetRef.current + elapsed;

        if (pos >= originalBuffer.duration) {
          stopPlaybackNodes();
          setIsPlaying(false);
          setCurrentTime(0);
          playOffsetRef.current = 0;
          return;
        }

        setCurrentTime(pos);

        if (!useOriginal) {
          const nextLevels: Record<StemId, number> = {
            vocals: 0,
            drums: 0,
            bass: 0,
            instruments: 0,
          };
          (Object.keys(liveStemsRef.current) as StemId[]).forEach((id) => {
            const analyser = liveStemsRef.current[id]?.analyser;
            if (analyser) {
              try {
                analyser.getFloatTimeDomainData(timeData);
                let sum = 0;
                for (let i = 0; i < timeData.length; i++) {
                  const s = Number.isFinite(timeData[i]) ? timeData[i] : 0;
                  sum += s * s;
                }
                const rms = Math.sqrt(sum / timeData.length);
                nextLevels[id] = Math.min(1, rms * 3.4);
              } catch {
                nextLevels[id] = 0;
              }
            }
          });
          setStemLevels(nextLevels);
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [
      originalBuffer,
      stems,
      stemParams,
      masterParams,
      stopPlaybackNodes,
      showRecoveryBanner,
    ]
  );

  // Sync live stem DSP parameters without interrupting playback
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state === 'closed' || !isPlaying || compareOriginal) return;
    const now = ctx.currentTime;
    const anySolo = Object.values(stemParams).some((p) => p.solo);

    (Object.keys(liveStemsRef.current) as StemId[]).forEach((id) => {
      const node = liveStemsRef.current[id];
      const p = stemParams[id];
      if (!node || !p) return;

      try {
        const isAudible = anySolo ? p.solo && !p.muted : !p.muted;
        const gainVal = isAudible && Number.isFinite(p.gainDb) ? dbToLinear(p.gainDb) : 0;
        node.gainNode.gain.setTargetAtTime(gainVal, now, 0.015);
        node.hpfNode.frequency.setTargetAtTime(
          Math.max(20, Math.min(18000, Number.isFinite(p.hpfHz) ? p.hpfHz : 30)),
          now,
          0.015
        );
        node.lowEq.gain.setTargetAtTime(
          Number.isFinite(p.eqLowDb) ? p.eqLowDb : 0,
          now,
          0.015
        );
        node.midEq.gain.setTargetAtTime(
          Number.isFinite(p.eqMidDb) ? p.eqMidDb : 0,
          now,
          0.015
        );
        node.highEq.gain.setTargetAtTime(
          Number.isFinite(p.eqHighDb) ? p.eqHighDb : 0,
          now,
          0.015
        );

        const compNorm = Math.max(0, Math.min(100, Number.isFinite(p.compression) ? p.compression : 0)) / 100;
        node.compNode.threshold.setTargetAtTime(-6 - compNorm * 24, now, 0.02);
        node.compNode.ratio.setTargetAtTime(1 + compNorm * 5, now, 0.02);

        node.panNode.pan.setTargetAtTime(
          Math.max(-1, Math.min(1, Number.isFinite(p.pan) ? p.pan : 0)),
          now,
          0.015
        );
        node.sideGain.gain.setTargetAtTime(
          Math.max(0, Math.min(200, Number.isFinite(p.stereoWidth) ? p.stereoWidth : 100)) / 100,
          now,
          0.015
        );
      } catch {
        // Ignore transient parameter update issues
      }
    });
  }, [stemParams, isPlaying, compareOriginal]);

  // Sync live Master Bus parameters without interrupting playback
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const m = liveMasterRef.current;
    if (!ctx || ctx.state === 'closed' || !m || !isPlaying || compareOriginal) return;
    const now = ctx.currentTime;

    try {
      const glueAmt = Math.max(0, Math.min(100, Number.isFinite(masterParams.stereoGlue) ? masterParams.stereoGlue : 35)) / 100;
      m.glueComp.threshold.setTargetAtTime(-8 - glueAmt * 14, now, 0.02);
      m.glueComp.ratio.setTargetAtTime(1.2 + glueAmt * 2.3, now, 0.02);
      m.driveGain.gain.setTargetAtTime(
        dbToLinear(Number.isFinite(masterParams.driveDb) ? masterParams.driveDb : 0),
        now,
        0.015
      );
      const safeCeiling = Number.isFinite(masterParams.ceilingDbtp)
        ? Math.max(-6, Math.min(-0.1, masterParams.ceilingDbtp))
        : -1.05;
      m.limiter.threshold.setTargetAtTime(
        masterParams.limiterEnabled ? Math.max(-8, safeCeiling - 0.35) : 0,
        now,
        0.015
      );
      m.limiter.ratio.setTargetAtTime(
        masterParams.limiterEnabled ? 20 : 1,
        now,
        0.015
      );
      m.ceilingGain.gain.setTargetAtTime(
        masterParams.limiterEnabled ? dbToLinear(safeCeiling) : 1.0,
        now,
        0.015
      );
    } catch {
      // Ignore transient master bus parameter errors
    }
  }, [masterParams, isPlaying, compareOriginal]);

  // Clean up audio context on unmount
  useEffect(() => {
    return () => {
      stopPlaybackNodes();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopPlaybackNodes]);

  const processDecodedBuffer = useCallback(
    async (decoded: AudioBuffer, displayName: string, suggestedTitle: string) => {
      stopPlaybackNodes();
      setIsPlaying(false);
      setCurrentTime(0);
      playOffsetRef.current = 0;

      setIsProcessing(true);
      setErrorMessage(null);
      setProgress({ stage: 'Menyiapkan & memvalidasi buffer audio...', percent: 3 });

      try {
        const stereoBuffer = sanitizeAudioBuffer(decoded);

        const freshStemParams: Record<StemId, StemEditParams> = {
          vocals: { ...DEFAULT_STEM_PARAMS.vocals },
          drums: { ...DEFAULT_STEM_PARAMS.drums },
          bass: { ...DEFAULT_STEM_PARAMS.bass },
          instruments: { ...DEFAULT_STEM_PARAMS.instruments },
        };

        const separated = await separateAudioIntoStems(stereoBuffer, setProgress);
        const origPeaks = extractWaveformPeaks(stereoBuffer, 220);

        setProgress({
          stage: 'Auto-Mastering otomatis untuk semua platform DSP...',
          percent: 98,
        });

        // Automatically calibrate stems & master chain to pass ALL DSPs
        const baseMaster: MasterParams = {
          preset: 'all_dsp',
          driveDb: MASTER_PRESETS.all_dsp.driveDb,
          ceilingDbtp: MASTER_PRESETS.all_dsp.ceilingDbtp,
          limiterEnabled: true,
          stereoGlue: MASTER_PRESETS.all_dsp.stereoGlue,
          targetLufs: MASTER_PRESETS.all_dsp.targetLufs,
        };

        let finalStemsParams = freshStemParams;
        let finalMasterParams = baseMaster;
        let finalAuditReport: AudioAuditReport | null = null;

        try {
          const autoResult = await autoMasterForAllDsp(
            separated,
            freshStemParams,
            baseMaster
          );
          finalStemsParams = autoResult.calibratedStemParams;
          finalMasterParams = autoResult.calibratedMasterParams;
          finalAuditReport = autoResult.auditReport;
        } catch {
          // Graceful fallback if full calibration encounters a transient hiccup
          const rendered = await renderMasteredBuffer(
            separated,
            freshStemParams,
            baseMaster
          );
          finalAuditReport = await analyzeMasterAudioAudit(rendered, baseMaster);
          showRecoveryBanner('Kalibrasi mastering dipulihkan ke mode aman secara otomatis.');
        }

        setOriginalBuffer(stereoBuffer);
        setOriginalPeaks(origPeaks);
        setLoadedFileName(displayName);
        setStems(separated);
        setStemParams(finalStemsParams);
        setMasterParams(finalMasterParams);
        setAuditReport(finalAuditReport);
        setAutoMasterEnabled(true);
        setMetadata((prev) => ({
          ...prev,
          title: prev.title.trim() ? prev.title : suggestedTitle,
          certificateId: generateCertificateId(),
        }));

        setActiveTab('editor');
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Gagal memproses pemisahan batang audio.'
        );
      } finally {
        setIsProcessing(false);
      }
    },
    [stopPlaybackNodes, showRecoveryBanner]
  );

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setIsProcessing(true);
    setProgress({ stage: `Membaca & memvalidasi file ${file.name}...`, percent: 2 });

    try {
      const { buffer: decoded, repaired } = await decodeAudioWithAutoRecovery(file);
      if (repaired) {
        showRecoveryBanner(
          'Struktur audio/header file diperbaiki otomatis sebelum pemisahan batang.'
        );
      }

      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      await processDecodedBuffer(decoded, file.name, cleanTitle);
    } catch (err) {
      setIsProcessing(false);
      setProgress(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Format file audio tidak dapat didekode. Gunakan WAV, MP3, FLAC, M4A, atau OGG yang valid.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLoadDemoTrack = async () => {
    setErrorMessage(null);
    setIsProcessing(true);
    setProgress({ stage: 'Membangun lagu studio demo 118 BPM...', percent: 2 });
    try {
      const demoBuf = await generateStudioDemoAudioBuffer(44100);
      await processDecodedBuffer(
        demoBuf,
        'Bangkey_Studio_Demo_118BPM.wav',
        'Cakrawala Malam (Demo Mix)'
      );
      setMetadata((prev) => ({
        ...prev,
        artist: prev.artist || 'Bangkey Session Ensemble',
      }));
    } catch {
      setIsProcessing(false);
      setErrorMessage('Gagal membuat lagu studio demo.');
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      if (audioCtxRef.current) {
        playOffsetRef.current +=
          audioCtxRef.current.currentTime - playStartCtxTimeRef.current;
      }
      stopPlaybackNodes();
      setIsPlaying(false);
    } else {
      startPlaybackAt(currentTime, compareOriginal);
    }
  };

  const handleSeek = (timeSec: number) => {
    setCurrentTime(timeSec);
    playOffsetRef.current = timeSec;
    if (isPlaying) {
      startPlaybackAt(timeSec, compareOriginal);
    }
  };

  const handleRestart = () => {
    setCurrentTime(0);
    playOffsetRef.current = 0;
    if (isPlaying) {
      startPlaybackAt(0, compareOriginal);
    }
  };

  const handleToggleCompareOriginal = (useOrig: boolean) => {
    setCompareOriginal(useOrig);
    if (isPlaying) {
      startPlaybackAt(currentTime, useOrig);
    }
  };

  const handleUpdateStemParam = (
    id: StemId,
    patch: Partial<StemEditParams>
  ) => {
    setStemParams((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleResetStem = (id: StemId) => {
    setStemParams((prev) => ({
      ...prev,
      [id]: { ...DEFAULT_STEM_PARAMS[id] },
    }));
  };

  const handleExportStemWav = async (id: StemId) => {
    const stem = stems.find((s) => s.id === id);
    if (!stem) return;
    setExportingStemId(id);
    setErrorMessage(null);
    try {
      const rendered = await renderSingleEditedStem(
        stem,
        stemParams[id] ?? DEFAULT_STEM_PARAMS[id]
      );
      const safeTitle = (metadata.title || 'Bangkey_Track')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Bangkey_Track';

      try {
        const wavBlob = encodeAudioBufferToWav(rendered, 24);
        triggerBlobDownload(wavBlob, `${safeTitle}_STEM_${id.toUpperCase()}.wav`);
      } catch {
        // Automatic 16-bit fallback if 24-bit allocation exceeds browser memory
        const wav16 = encodeAudioBufferToWav(rendered, 16);
        triggerBlobDownload(wav16, `${safeTitle}_STEM_${id.toUpperCase()}_16bit.wav`);
        showRecoveryBanner(
          'Memori penuh untuk 24-bit; batang diekspor otomatis ke 16-bit WAV.'
        );
      }
    } catch {
      setErrorMessage('Gagal mengekspor batang audio. Silakan coba ulang.');
    } finally {
      setExportingStemId(null);
    }
  };

  const handleExportMasterWav = async (bitDepth: 16 | 24 = 24) => {
    if (stems.length === 0) return;
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const rendered = await renderMasteredBuffer(stems, stemParams, masterParams);
      const report = await analyzeMasterAudioAudit(rendered, masterParams);
      setAuditReport(report);

      const safeTitle = (metadata.title || 'Bangkey_Master')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Bangkey_Master';

      try {
        const wavBlob = encodeAudioBufferToWav(rendered, bitDepth);
        triggerBlobDownload(
          wavBlob,
          `${safeTitle}_MASTER_${bitDepth}bit_BANGKEY_AUDIT.wav`
        );
      } catch {
        // Automatic 16-bit fallback if 24-bit WAV fails on very long audio
        const fallbackBlob = encodeAudioBufferToWav(rendered, 16);
        triggerBlobDownload(
          fallbackBlob,
          `${safeTitle}_MASTER_16bit_BANGKEY_AUDIT.wav`
        );
        showRecoveryBanner(
          'Ekspor dialihkan otomatis ke 16-bit WAV agar unduhan tetap berhasil.'
        );
      }
    } catch {
      setErrorMessage('Gagal merender file Master WAV. Silakan coba ulang.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCertificatePng = async () => {
    if (stems.length === 0) return;
    setErrorMessage(null);
    try {
      let activeAudit = auditReport;
      if (!activeAudit) {
        const rendered = await renderMasteredBuffer(stems, stemParams, masterParams);
        activeAudit = await analyzeMasterAudioAudit(rendered, masterParams);
        setAuditReport(activeAudit);
      }
      const pngBlob = await renderCertificateToPngBlob(
        metadata,
        activeAudit,
        masterParams,
        stems,
        stemParams
      );
      const safeTitle = (metadata.title || 'Bangkey_Track')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Bangkey_Track';
      triggerBlobDownload(
        pngBlob,
        `${safeTitle}_SERTIFIKAT_${metadata.certificateId}.png`
      );
    } catch {
      setErrorMessage('Gagal membuat gambar sertifikat PNG. Gunakan Cetak / PDF sebagai alternatif.');
    }
  };

  const handleDownloadBundle = async () => {
    await handleExportMasterWav(24);
    await handleDownloadCertificatePng();
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if ((tab === 'audit' || tab === 'certificate') && stems.length > 0) {
      if (autoMasterEnabled) {
        runAutoMasterCalibration(stems, stemParams, masterParams);
      } else {
        runTechnicalAudit(stems, stemParams, masterParams);
      }
    }
  };

  const handleManualMasterChange = (next: MasterParams) => {
    setMasterParams(next);
    if (next.preset === 'all_dsp' && next.preset !== masterParams.preset) {
      setAutoMasterEnabled(true);
      runAutoMasterCalibration(stems, stemParams, next);
    } else {
      setAutoMasterEnabled(false);
    }
  };

  const handleHeaderPrimaryAction = () => {
    if (stems.length > 0) {
      handleExportMasterWav(24);
    } else {
      setActiveTab('upload');
      fileInputRef.current?.click();
    }
  };

  const hasStems = stems.length > 0;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#080A0F] studio-rack-bg text-[#E6E9EF]">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        hasStems={hasStems}
        onPrimaryAction={handleHeaderPrimaryAction}
        isExporting={isExporting}
      />

      <main className="flex-1">
        {(recoveryNotice || (errorMessage && activeTab !== 'upload')) && (
          <div className="mx-auto max-w-[1440px] px-6 pt-4">
            {recoveryNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-4 rounded-lg border border-[#16A34A]/40 bg-[#16A34A]/10 px-4 py-2.5 text-xs font-medium text-[#86EFAC]"
              >
                <span>{recoveryNotice}</span>
                <button
                  type="button"
                  onClick={() => setRecoveryNotice(null)}
                  className="font-mono text-[11px] text-[#4ADE80] hover:underline whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              </div>
            )}
            {errorMessage && activeTab !== 'upload' && (
              <div
                role="alert"
                className="mt-2 flex items-center justify-between gap-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs font-medium text-[#FCA5A5]"
              >
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="font-mono text-[11px] text-[#F87171] hover:underline whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'upload' && (
          <UploadStage
            metadata={metadata}
            onChangeMetadata={setMetadata}
            onFileSelected={handleFileSelected}
            onLoadDemoTrack={handleLoadDemoTrack}
            isProcessing={isProcessing}
            progress={progress}
            errorMessage={errorMessage}
            fileInputRef={fileInputRef}
            loadedFileName={loadedFileName}
          />
        )}

        {activeTab !== 'upload' && hasStems && (
          <div className="mx-auto max-w-[1440px] px-6 py-6 space-y-6">
            {/* Persistent Transport & Waveform Bar across Editor, Audit & Certificate */}
            <WaveformTimeline
              stems={stems}
              stemParams={stemParams}
              originalPeaks={originalPeaks}
              duration={duration}
              currentTime={currentTime}
              isPlaying={isPlaying}
              compareOriginal={compareOriginal}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onRestart={handleRestart}
              onToggleCompareOriginal={handleToggleCompareOriginal}
              onAutoMaster={() =>
                runAutoMasterCalibration(stems, stemParams, masterParams)
              }
              isAutoMastering={isAuditing}
              isDspPassed={auditReport?.overallStatus === 'LULUS'}
            />

            {activeTab === 'editor' && (
              <StemChannelEditor
                stems={stems}
                stemParams={stemParams}
                selectedStemId={selectedStemId}
                stemLevels={stemLevels}
                onSelectStem={setSelectedStemId}
                onUpdateStemParam={handleUpdateStemParam}
                onResetStem={handleResetStem}
                onExportStemWav={handleExportStemWav}
                exportingStemId={exportingStemId}
              />
            )}

            {activeTab === 'audit' && (
              <MasteringAuditPanel
                masterParams={masterParams}
                onChangeMasterParams={handleManualMasterChange}
                autoMasterEnabled={autoMasterEnabled}
                onRunAutoMasterAllDsp={() =>
                  runAutoMasterCalibration(stems, stemParams, masterParams)
                }
                auditReport={auditReport}
                isAuditing={isAuditing}
                onRunAudit={() =>
                  runTechnicalAudit(stems, stemParams, masterParams)
                }
                onExportMasterWav={handleExportMasterWav}
                onOpenCertificate={() => handleSelectTab('certificate')}
                isExporting={isExporting}
              />
            )}

            {activeTab === 'certificate' && (
              <CertificateView
                metadata={metadata}
                onChangeMetadata={setMetadata}
                auditReport={auditReport}
                masterParams={masterParams}
                stems={stems}
                stemParams={stemParams}
                onDownloadCertificatePng={handleDownloadCertificatePng}
                onDownloadMasterWav={handleExportMasterWav}
                onDownloadBundle={handleDownloadBundle}
                isExporting={isExporting}
              />
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-[#222936] bg-[#080A0F]/90 py-5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#6B7280]">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-[#9CA3AF]">BANGKEY AUDIT</span>
            <span aria-hidden="true">·</span>
            <PoweredByBangkeyLab size="sm" tone="dark" />
          </div>
          <span>
            Pemisahan Batang Spektral · Mastering 24-bit WAV · Sertifikat Audit Resmi
          </span>
        </div>
      </footer>
    </div>
  );
}
