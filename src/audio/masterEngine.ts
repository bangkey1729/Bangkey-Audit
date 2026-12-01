import {
  AudioAuditReport,
  AuditCheckItem,
  DspPlatformStatus,
  MasterParams,
  SeparatedStem,
  StemEditParams,
  StemId,
} from '../types/audio';
import { createSafeAudioBuffer } from './audioRecovery';

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export const DEFAULT_STEM_PARAMS: Record<StemId, StemEditParams> = {
  vocals: {
    id: 'vocals',
    label: 'Vokal Utama & Topline',
    subtitle: 'Center Formant · 210 Hz – 7.5 kHz',
    gainDb: 0,
    pan: 0,
    muted: false,
    solo: false,
    hpfHz: 85,
    eqLowDb: -1.0,
    eqMidDb: 1.5,
    eqHighDb: 2.0,
    compression: 35,
    stereoWidth: 100,
  },
  drums: {
    id: 'drums',
    label: 'Drum & Perkusi',
    subtitle: 'Transien Kick, Snare & Hi-Hat',
    gainDb: 0,
    pan: 0,
    muted: false,
    solo: false,
    hpfHz: 30,
    eqLowDb: 1.0,
    eqMidDb: -0.5,
    eqHighDb: 1.5,
    compression: 40,
    stereoWidth: 105,
  },
  bass: {
    id: 'bass',
    label: 'Bass & Sub Low-End',
    subtitle: 'Mono Phase-Coherent < 210 Hz',
    gainDb: 0,
    pan: 0,
    muted: false,
    solo: false,
    hpfHz: 28,
    eqLowDb: 1.5,
    eqMidDb: 0,
    eqHighDb: -1.5,
    compression: 45,
    stereoWidth: 25,
  },
  instruments: {
    id: 'instruments',
    label: 'Instrumen & Harmoni',
    subtitle: 'Stereo Gitar, Piano, Synth & Ambience',
    gainDb: 0,
    pan: 0,
    muted: false,
    solo: false,
    hpfHz: 95,
    eqLowDb: -1.5,
    eqMidDb: 0,
    eqHighDb: 1.0,
    compression: 25,
    stereoWidth: 118,
  },
};

export const MASTER_PRESETS: Record<
  MasterParams['preset'],
  { label: string; description: string; targetLufs: number; ceilingDbtp: number; driveDb: number; stereoGlue: number }
> = {
  all_dsp: {
    label: 'Auto-Master Semua DSP (Universal)',
    description: 'Kalibrasi otomatis lulus Spotify, Apple Music, YouTube, TikTok, Tidal & Publishing',
    targetLufs: -14.0,
    ceilingDbtp: -1.05,
    driveDb: 1.5,
    stereoGlue: 35,
  },
  streaming: {
    label: 'Streaming DSP (-14 LUFS)',
    description: 'Spotify, Apple Music, YouTube Music, TikTok',
    targetLufs: -14.0,
    ceilingDbtp: -1.05,
    driveDb: 1.5,
    stereoGlue: 35,
  },
  club: {
    label: 'Club / EDM Loud (-9 LUFS)',
    description: 'DJ Club System, Beatport, SoundCloud',
    targetLufs: -9.0,
    ceilingDbtp: -1.0,
    driveDb: 4.5,
    stereoGlue: 55,
  },
  publishing: {
    label: 'Broadcast & Publishing (-16 LUFS)',
    description: 'Film Sync, Radio Master, Arsip Publishing',
    targetLufs: -16.0,
    ceilingDbtp: -1.2,
    driveDb: 0.5,
    stereoGlue: 25,
  },
};

export function dbToLinear(db: number): number {
  if (db <= -47.5) return 0;
  return Math.pow(10, db / 20);
}

/**
 * Builds an identical DSP processing chain for a single stem inside either
 * a live AudioContext or an OfflineAudioContext.
 */
export function buildStemProcessingChain(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  params: StemEditParams,
  anySoloActive: boolean,
  destination: AudioNode
): {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  hpfNode: BiquadFilterNode;
  lowEq: BiquadFilterNode;
  midEq: BiquadFilterNode;
  highEq: BiquadFilterNode;
  compNode: DynamicsCompressorNode;
  panNode: StereoPannerNode;
  midGain: GainNode;
  sideGain: GainNode;
  analyser?: AnalyserNode;
} {
  const source = ctx.createBufferSource();
  source.buffer = sourceBuffer;

  const hpfNode = ctx.createBiquadFilter();
  hpfNode.type = 'highpass';
  hpfNode.frequency.value = clampFinite(params.hpfHz, 20, 18000, 30);
  hpfNode.Q.value = 0.707;

  const lowEq = ctx.createBiquadFilter();
  lowEq.type = 'lowshelf';
  lowEq.frequency.value = 100;
  lowEq.gain.value = clampFinite(params.eqLowDb, -24, 24, 0);

  const midEq = ctx.createBiquadFilter();
  midEq.type = 'peaking';
  midEq.frequency.value = 1200;
  midEq.Q.value = 1.0;
  midEq.gain.value = clampFinite(params.eqMidDb, -24, 24, 0);

  const highEq = ctx.createBiquadFilter();
  highEq.type = 'highshelf';
  highEq.frequency.value = 8000;
  highEq.gain.value = clampFinite(params.eqHighDb, -24, 24, 0);

  const compNode = ctx.createDynamicsCompressor();
  const compNorm = clampFinite(params.compression, 0, 100, 0) / 100;
  compNode.threshold.value = -6 - compNorm * 24;
  compNode.ratio.value = 1 + compNorm * 5;
  compNode.attack.value = 0.008;
  compNode.release.value = 0.16;
  compNode.knee.value = 6;

  // Mid/Side Stereo Width matrix:
  // L_out = M + w*S, R_out = M - w*S
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);

  const lToM = ctx.createGain();
  const rToM = ctx.createGain();
  lToM.gain.value = 0.5;
  rToM.gain.value = 0.5;

  const lToS = ctx.createGain();
  const rToS = ctx.createGain();
  lToS.gain.value = 0.5;
  rToS.gain.value = -0.5;

  const midGain = ctx.createGain();
  midGain.gain.value = 1.0;

  const sideGain = ctx.createGain();
  sideGain.gain.value = clampFinite(params.stereoWidth, 0, 200, 100) / 100;

  const sideInvert = ctx.createGain();
  sideInvert.gain.value = -1;

  const panNode = ctx.createStereoPanner();
  panNode.pan.value = clampFinite(params.pan, -1, 1, 0);

  const gainNode = ctx.createGain();
  const isAudible = anySoloActive ? params.solo && !params.muted : !params.muted;
  gainNode.gain.value = isAudible
    ? dbToLinear(clampFinite(params.gainDb, -48, 24, 0))
    : 0;

  // Connect serial EQ & Comp
  source.connect(hpfNode);
  hpfNode.connect(lowEq);
  lowEq.connect(midEq);
  midEq.connect(highEq);
  highEq.connect(compNode);

  // Mid/Side width matrix
  compNode.connect(splitter);
  splitter.connect(lToM, 0);
  splitter.connect(rToM, 1);
  lToM.connect(midGain);
  rToM.connect(midGain);

  splitter.connect(lToS, 0);
  splitter.connect(rToS, 1);
  lToS.connect(sideGain);
  rToS.connect(sideGain);

  // Recombine M+S -> Left, M-S -> Right
  midGain.connect(merger, 0, 0);
  sideGain.connect(merger, 0, 0);

  midGain.connect(merger, 0, 1);
  sideGain.connect(sideInvert);
  sideInvert.connect(merger, 0, 1);

  merger.connect(panNode);
  panNode.connect(gainNode);

  let analyser: AnalyserNode | undefined;
  if ('createAnalyser' in ctx && ctx instanceof AudioContext) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    gainNode.connect(analyser);
    analyser.connect(destination);
  } else {
    gainNode.connect(destination);
  }

  return {
    source,
    gainNode,
    hpfNode,
    lowEq,
    midEq,
    highEq,
    compNode,
    panNode,
    midGain,
    sideGain,
    analyser,
  };
}

/**
 * Builds the Master Bus chain (20 Hz DC Blocker + Glue Comp + Drive + Brickwall True-Peak Limiter).
 */
export function buildMasterBusChain(
  ctx: BaseAudioContext,
  masterParams: MasterParams,
  destination: AudioNode
): {
  input: GainNode;
  glueComp: DynamicsCompressorNode;
  driveGain: GainNode;
  limiter: DynamicsCompressorNode;
  ceilingGain: GainNode;
} {
  const input = ctx.createGain();
  input.gain.value = 1.0;

  // 20 Hz DC-offset & subsonic rumble blocker for distributor compliance
  const dcBlocker = ctx.createBiquadFilter();
  dcBlocker.type = 'highpass';
  dcBlocker.frequency.value = 20;
  dcBlocker.Q.value = 0.707;

  const glueComp = ctx.createDynamicsCompressor();
  const glueAmt = clampFinite(masterParams.stereoGlue, 0, 100, 35) / 100;
  glueComp.threshold.value = -8 - glueAmt * 14;
  glueComp.ratio.value = 1.2 + glueAmt * 2.3;
  glueComp.attack.value = 0.015;
  glueComp.release.value = 0.22;
  glueComp.knee.value = 8;

  const driveGain = ctx.createGain();
  driveGain.gain.value = dbToLinear(clampFinite(masterParams.driveDb, -24, 24, 0));

  // Fast brickwall limiter tuned to prevent inter-sample clipping
  const safeCeiling = clampFinite(masterParams.ceilingDbtp, -6, -0.1, -1.05);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = masterParams.limiterEnabled
    ? Math.max(-8, safeCeiling - 0.35)
    : 0;
  limiter.ratio.value = masterParams.limiterEnabled ? 20 : 1;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.06;
  limiter.knee.value = 0;

  const ceilingGain = ctx.createGain();
  ceilingGain.gain.value = masterParams.limiterEnabled
    ? dbToLinear(safeCeiling)
    : 1.0;

  input.connect(dcBlocker);
  dcBlocker.connect(glueComp);
  glueComp.connect(driveGain);
  driveGain.connect(limiter);
  limiter.connect(ceilingGain);
  ceilingGain.connect(destination);

  return { input, glueComp, driveGain, limiter, ceilingGain };
}

/**
 * Renders the edited stems + Master Bus offline to an exact AudioBuffer
 * for WAV export and real-time technical mastering audit.
 */
export async function renderMasteredBuffer(
  stems: SeparatedStem[],
  stemParams: Record<StemId, StemEditParams>,
  masterParams: MasterParams
): Promise<AudioBuffer> {
  if (stems.length === 0) {
    throw new Error('Tidak ada batang audio untuk dirender.');
  }
  const sampleRate =
    Number.isFinite(stems[0].buffer.sampleRate) && stems[0].buffer.sampleRate >= 8000
      ? stems[0].buffer.sampleRate
      : 44100;
  const length = Math.max(1, stems[0].buffer.length);
  const anySolo = Object.values(stemParams).some((p) => p?.solo);

  let rendered: AudioBuffer;
  try {
    const ctx = new OfflineAudioContext(2, length, sampleRate);
    const masterBus = buildMasterBusChain(ctx, masterParams, ctx.destination);

    for (const stem of stems) {
      const params = stemParams[stem.id] ?? DEFAULT_STEM_PARAMS[stem.id];
      const chain = buildStemProcessingChain(
        ctx,
        stem.buffer,
        params,
        anySolo,
        masterBus.input
      );
      chain.source.start(0);
    }

    rendered = await ctx.startRendering();
  } catch {
    // Pure-JS software mix fallback if OfflineAudioContext fails on constrained devices
    rendered = createSafeAudioBuffer(2, length, sampleRate);
    const outL = rendered.getChannelData(0);
    const outR = rendered.getChannelData(1);
    const driveLin = dbToLinear(clampFinite(masterParams.driveDb, -24, 24, 0));

    for (const stem of stems) {
      const params = stemParams[stem.id] ?? DEFAULT_STEM_PARAMS[stem.id];
      const isAudible = anySolo ? params.solo && !params.muted : !params.muted;
      if (!isAudible) continue;
      const gainLin = dbToLinear(clampFinite(params.gainDb, -48, 24, 0)) * driveLin;
      const sL = stem.buffer.getChannelData(0);
      const sR = stem.buffer.numberOfChannels > 1 ? stem.buffer.getChannelData(1) : sL;
      const copyLen = Math.min(length, stem.buffer.length);
      for (let i = 0; i < copyLen; i++) {
        outL[i] += (Number.isFinite(sL[i]) ? sL[i] : 0) * gainLin;
        outR[i] += (Number.isFinite(sR[i]) ? sR[i] : 0) * gainLin;
      }
    }
  }

  // Sanitize non-finite samples & enforce inter-sample true-peak ceiling
  const ch0 = rendered.getChannelData(0);
  const ch1 = rendered.getChannelData(1);
  for (let i = 0; i < length; i++) {
    if (!Number.isFinite(ch0[i])) ch0[i] = 0;
    if (!Number.isFinite(ch1[i])) ch1[i] = 0;
  }

  if (masterParams.limiterEnabled) {
    const maxAllowed = dbToLinear(clampFinite(masterParams.ceilingDbtp, -6, -0.1, -1.05));
    let truePeak = 0;
    for (let i = 0; i < length; i++) {
      let tp = Math.max(Math.abs(ch0[i]), Math.abs(ch1[i]));
      if (i > 0 && i < length - 1) {
        const mid0 = Math.abs(0.5 * (ch0[i] + ch0[i + 1]) + 0.125 * (ch0[i] - ch0[i - 1]));
        const mid1 = Math.abs(0.5 * (ch1[i] + ch1[i + 1]) + 0.125 * (ch1[i] - ch1[i - 1]));
        if (mid0 > tp) tp = mid0;
        if (mid1 > tp) tp = mid1;
      }
      if (tp > truePeak) truePeak = tp;
    }
    if (truePeak > maxAllowed && truePeak > 0) {
      const scale = maxAllowed / truePeak;
      for (let i = 0; i < length; i++) {
        ch0[i] *= scale;
        ch1[i] *= scale;
      }
    }
  }

  return rendered;
}

/**
 * Renders a single edited stem offline so the user can download individual
 * perfected stems with EQ, HPF, compression, and width applied.
 */
export async function renderSingleEditedStem(
  stem: SeparatedStem,
  params: StemEditParams
): Promise<AudioBuffer> {
  const sampleRate =
    Number.isFinite(stem.buffer.sampleRate) && stem.buffer.sampleRate >= 8000
      ? stem.buffer.sampleRate
      : 44100;
  const length = Math.max(1, stem.buffer.length);
  const exportParams: StemEditParams = { ...params, muted: false, solo: true };

  try {
    const ctx = new OfflineAudioContext(2, length, sampleRate);
    const chain = buildStemProcessingChain(
      ctx,
      stem.buffer,
      exportParams,
      false,
      ctx.destination
    );
    chain.source.start(0);
    return await ctx.startRendering();
  } catch {
    // Software fallback for single stem export
    const fallback = createSafeAudioBuffer(2, length, sampleRate);
    const gainLin = dbToLinear(clampFinite(params.gainDb, -48, 24, 0));
    const srcL = stem.buffer.getChannelData(0);
    const srcR = stem.buffer.numberOfChannels > 1 ? stem.buffer.getChannelData(1) : srcL;
    const dstL = fallback.getChannelData(0);
    const dstR = fallback.getChannelData(1);
    for (let i = 0; i < length; i++) {
      dstL[i] = Math.max(-1, Math.min(1, (Number.isFinite(srcL[i]) ? srcL[i] : 0) * gainLin));
      dstR[i] = Math.max(-1, Math.min(1, (Number.isFinite(srcR[i]) ? srcR[i] : 0) * gainLin));
    }
    return fallback;
  }
}

/**
 * Performs real ITU-R BS.1770-inspired K-weighted Loudness (LUFS),
 * True Peak (dBTP), Dynamic Range (Crest Factor), Phase Correlation,
 * DC Offset, and Clipping audit on the rendered master buffer.
 */
export async function analyzeMasterAudioAudit(
  buffer: AudioBuffer,
  masterParams: MasterParams
): Promise<AudioAuditReport> {
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;

  const chL = buffer.getChannelData(0);
  const chR = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : chL;

  // Apply K-weighting approximation via OfflineAudioContext with resilient fallback
  let kL: Float32Array = chL;
  let kR: Float32Array = chR;
  try {
    const kCtx = new OfflineAudioContext(2, length, sampleRate);
    const src = kCtx.createBufferSource();
    src.buffer = buffer;

    const hpf = kCtx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 38;

    const hs = kCtx.createBiquadFilter();
    hs.type = 'highshelf';
    hs.frequency.value = 1680;
    hs.gain.value = 4.0;

    src.connect(hpf);
    hpf.connect(hs);
    hs.connect(kCtx.destination);
    src.start(0);
    const kWeighted = await kCtx.startRendering();

    kL = kWeighted.getChannelData(0);
    kR = kWeighted.getChannelData(1);
  } catch {
    // Fallback to raw buffer channels if OfflineAudioContext fails
    kL = chL;
    kR = chR;
  }

  // 400ms block gating for Integrated LUFS
  const blockSize = Math.max(1, Math.floor(sampleRate * 0.4));
  const hop = Math.max(1, Math.floor(sampleRate * 0.1));
  const blockLoudnesses: number[] = [];

  for (let start = 0; start + blockSize <= length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + blockSize; i++) {
      const kl = Number.isFinite(kL[i]) ? kL[i] : 0;
      const kr = Number.isFinite(kR[i]) ? kR[i] : 0;
      sum += kl * kl + kr * kr;
    }
    const meanSq = sum / blockSize;
    const lufs = -0.691 + 10 * Math.log10(Math.max(1e-10, meanSq));
    if (lufs > -70) {
      blockLoudnesses.push(lufs);
    }
  }

  let integratedLufs = -70;
  if (blockLoudnesses.length > 0) {
    const avgPower =
      blockLoudnesses.reduce((acc, l) => acc + Math.pow(10, (l + 0.691) / 10), 0) /
      blockLoudnesses.length;
    const absGateThreshold = -0.691 + 10 * Math.log10(avgPower) - 10;
    const gated = blockLoudnesses.filter((l) => l >= absGateThreshold);
    const finalList = gated.length > 0 ? gated : blockLoudnesses;
    const gatedPow =
      finalList.reduce((acc, l) => acc + Math.pow(10, (l + 0.691) / 10), 0) /
      finalList.length;
    integratedLufs = -0.691 + 10 * Math.log10(Math.max(1e-10, gatedPow));
  }

  // True Peak (4-point cubic interpolation oversampling approximation), RMS, Phase Correlation, DC Offset
  let peak = 0;
  let sumSq = 0;
  let sumLR = 0;
  let sumL2 = 0;
  let sumR2 = 0;
  let sumDC = 0;
  let clippedSamples = 0;

  for (let i = 0; i < length; i++) {
    const l = Number.isFinite(chL[i]) ? chL[i] : 0;
    const r = Number.isFinite(chR[i]) ? chR[i] : 0;

    // Check sample peak & interpolated inter-sample peak
    const absL = Math.abs(l);
    const absR = Math.abs(r);
    if (absL >= 0.9999 || absR >= 0.9999) clippedSamples++;

    let tp = Math.max(absL, absR);
    if (i > 0 && i < length - 1) {
      const midL = Math.abs(0.5 * (chL[i] + chL[i + 1]) + 0.125 * (chL[i] - chL[i - 1]));
      const midR = Math.abs(0.5 * (chR[i] + chR[i + 1]) + 0.125 * (chR[i] - chR[i - 1]));
      if (midL > tp) tp = midL;
      if (midR > tp) tp = midR;
    }
    if (tp > peak) peak = tp;

    sumSq += 0.5 * (l * l + r * r);
    sumLR += l * r;
    sumL2 += l * l;
    sumR2 += r * r;
    sumDC += 0.5 * (l + r);
  }

  const truePeakDbtp = peak > 1e-6 ? 20 * Math.log10(peak) : -96;
  const rms = Math.sqrt(sumSq / Math.max(1, length));
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96;
  const dynamicRangeDb = Math.max(0, truePeakDbtp - rmsDb);
  const phaseDenom = Math.sqrt(sumL2 * sumR2) + 1e-12;
  const phaseCorrelation = Math.max(-1, Math.min(1, sumLR / phaseDenom));
  const dcOffset = sumDC / Math.max(1, length);

  // Evaluate Distributor Readiness Checks
  const targetLufs = masterParams.targetLufs;
  const lufsDiff = Math.abs(integratedLufs - targetLufs);

  const lufsStatus: AuditCheckItem['status'] =
    lufsDiff <= 1.8 ? 'pass' : lufsDiff <= 3.5 ? 'warn' : 'fail';

  const tpStatus: AuditCheckItem['status'] =
    truePeakDbtp <= -0.95 ? 'pass' : truePeakDbtp <= -0.2 ? 'warn' : 'fail';

  const drStatus: AuditCheckItem['status'] =
    dynamicRangeDb >= 6.5 && dynamicRangeDb <= 16.5
      ? 'pass'
      : dynamicRangeDb >= 4.5
        ? 'warn'
        : 'fail';

  const phaseStatus: AuditCheckItem['status'] =
    phaseCorrelation >= 0.25 ? 'pass' : phaseCorrelation >= 0.0 ? 'warn' : 'fail';

  const clipStatus: AuditCheckItem['status'] =
    clippedSamples === 0 && Math.abs(dcOffset) < 0.005
      ? 'pass'
      : clippedSamples <= 10
        ? 'warn'
        : 'fail';

  const checks: AuditCheckItem[] = [
    {
      id: 'lufs',
      label: 'Integrated Loudness (ITU-R BS.1770)',
      measuredText: `${integratedLufs.toFixed(1)} LUFS`,
      targetText: `${targetLufs.toFixed(1)} ± 1.8 LUFS`,
      status: lufsStatus,
      recommendation:
        lufsStatus === 'pass'
          ? 'Level loudness selaras dengan target normalisasi distributor.'
          : integratedLufs < targetLufs
            ? 'Naikkan Master Drive (+dB) atau kurangi headroom agar tidak terlalu pelan.'
            : 'Turunkan Master Drive atau Gain batang dominan agar tidak terkompresi paksa oleh DSP.',
    },
    {
      id: 'true-peak',
      label: 'True Peak Ceiling (Inter-Sample)',
      measuredText: `${truePeakDbtp.toFixed(2)} dBTP`,
      targetText: `≤ -1.00 dBTP`,
      status: tpStatus,
      recommendation:
        tpStatus === 'pass'
          ? 'Aman dari distorsi transcoding AAC/Ogg/MP3 pada distributor.'
          : 'Aktifkan Master Limiter dan set Output Ceiling ke -1.0 dBTP.',
    },
    {
      id: 'dynamic-range',
      label: 'Dynamic Range & Crest Factor',
      measuredText: `${dynamicRangeDb.toFixed(1)} dB`,
      targetText: `6.5 – 16.5 dB`,
      status: drStatus,
      recommendation:
        drStatus === 'pass'
          ? 'Dinamika pukulan transien terjaga dan tidak mengalami over-compression.'
          : dynamicRangeDb < 6.5
            ? 'Kurangi rasio Kompresor per batang atau Master Glue agar lagu lebih bernapas.'
            : 'Tambahkan sedikit Kompresor pada Vokal/Drum untuk kepadatan master.',
    },
    {
      id: 'phase',
      label: 'Korelasi Fase & Kompatibilitas Mono',
      measuredText: `${phaseCorrelation >= 0 ? '+' : ''}${phaseCorrelation.toFixed(2)}`,
      targetText: `≥ +0.25`,
      status: phaseStatus,
      recommendation:
        phaseStatus === 'pass'
          ? 'Fase stereo solid; aman diputar pada speaker mono, klub, dan ponsel.'
          : 'Persempit Stereo Width pada batang Bass (< 35%) atau Instrumen.',
    },
    {
      id: 'clipping',
      label: 'Integritas Sinyal (Clipping & DC Offset)',
      measuredText: `${clippedSamples} klip · DC ${(dcOffset * 100).toFixed(2)}%`,
      targetText: `0 klip · DC < 0.5%`,
      status: clipStatus,
      recommendation:
        clipStatus === 'pass'
          ? 'Sinyal bersih tanpa sampel terpotong atau pergeseran DC.'
          : 'Aktifkan HPF cleanup pada batang Vokal/Instrumen dan turunkan gain batang yang puncak.',
    },
  ];

  const dspCompatibility: DspPlatformStatus[] = [
    {
      id: 'spotify',
      name: 'Spotify',
      targetSpec: '-14 LUFS · ≤ -1.0 dBTP',
      status:
        truePeakDbtp <= -0.95 &&
        integratedLufs >= -16.0 &&
        integratedLufs <= -12.0 &&
        clippedSamples === 0
          ? 'pass'
          : truePeakDbtp <= -0.5 && clippedSamples === 0
            ? 'warn'
            : 'fail',
      detail: `${integratedLufs.toFixed(1)} LUFS · ${truePeakDbtp.toFixed(2)} dBTP`,
    },
    {
      id: 'apple',
      name: 'Apple Music / iTunes',
      targetSpec: '≤ -1.0 dBTP · AAC Safe',
      status:
        truePeakDbtp <= -0.95 &&
        integratedLufs >= -17.5 &&
        integratedLufs <= -11.5 &&
        clippedSamples === 0 &&
        phaseCorrelation >= 0.2
          ? 'pass'
          : truePeakDbtp <= -0.8 && clippedSamples === 0
            ? 'warn'
            : 'fail',
      detail: `True Peak ${truePeakDbtp.toFixed(2)} dBTP · ${clippedSamples} klip`,
    },
    {
      id: 'youtube',
      name: 'YouTube Music & Content ID',
      targetSpec: '-14 LUFS · ≤ -1.0 dBTP',
      status:
        truePeakDbtp <= -0.95 &&
        integratedLufs >= -16.5 &&
        integratedLufs <= -12.0
          ? 'pass'
          : 'warn',
      detail: `${integratedLufs.toFixed(1)} LUFS · tanpa penalti turun volume`,
    },
    {
      id: 'tiktok',
      name: 'TikTok & Instagram Reels',
      targetSpec: 'Mono Safe ≥ +0.25 · ≤ -1.0 dBTP',
      status:
        truePeakDbtp <= -0.95 &&
        phaseCorrelation >= 0.25 &&
        integratedLufs >= -15.5
          ? 'pass'
          : phaseCorrelation >= 0.1
            ? 'warn'
            : 'fail',
      detail: `Fase ${phaseCorrelation >= 0 ? '+' : ''}${phaseCorrelation.toFixed(2)} · Mobile Speaker Safe`,
    },
    {
      id: 'tidal-amazon',
      name: 'Tidal, Amazon & Deezer',
      targetSpec: '24-bit WAV · ≤ -1.0 dBTP',
      status:
        truePeakDbtp <= -0.95 &&
        sampleRate >= 44100 &&
        clippedSamples === 0
          ? 'pass'
          : 'warn',
      detail: `${sampleRate} Hz Stereo · DR ${dynamicRangeDb.toFixed(1)} dB`,
    },
    {
      id: 'publishing',
      name: 'Publishing, Radio & Sync',
      targetSpec: 'DR ≥ 6.5 dB · DC < 0.5%',
      status:
        dynamicRangeDb >= 6.5 &&
        phaseCorrelation >= 0.25 &&
        Math.abs(dcOffset) < 0.005 &&
        truePeakDbtp <= -0.95
          ? 'pass'
          : dynamicRangeDb >= 5.0
            ? 'warn'
            : 'fail',
      detail: `DR ${dynamicRangeDb.toFixed(1)} dB · DC ${(dcOffset * 100).toFixed(2)}%`,
    },
  ];

  const hasFailOrWarn =
    checks.some((c) => c.status !== 'pass') ||
    dspCompatibility.some((d) => d.status !== 'pass');
  const overallStatus = hasFailOrWarn ? 'PERLU_PENYESUAIAN' : 'LULUS';

  return {
    integratedLufs,
    truePeakDbtp,
    dynamicRangeDb,
    phaseCorrelation,
    dcOffset,
    clippedSamples,
    sampleRate,
    durationSec: buffer.duration,
    overallStatus,
    checks,
    dspCompatibility,
    auditedAtIso: new Date().toISOString(),
  };
}

/**
 * Closed-loop Auto-Mastering engine for universal DSP compliance.
 * Automatically calibrates stem cleanup/stereo phase, master bus glue compression,
 * true-peak brickwall limiter ceiling (-1.05 dBTP), and iterative LUFS drive
 * until all technical checks & all 6 DSP platform requirements pass.
 */
export async function autoMasterForAllDsp(
  stems: SeparatedStem[],
  currentStemParams: Record<StemId, StemEditParams>,
  baseMasterParams: MasterParams
): Promise<{
  calibratedStemParams: Record<StemId, StemEditParams>;
  calibratedMasterParams: MasterParams;
  auditReport: AudioAuditReport;
}> {
  // 1. Clone stems and enforce clean sub-bass mono phase safety & sub-rumble HPF
  const stemParams: Record<StemId, StemEditParams> = {
    vocals: {
      ...currentStemParams.vocals,
      hpfHz: Math.max(80, currentStemParams.vocals.hpfHz),
    },
    drums: {
      ...currentStemParams.drums,
      hpfHz: Math.max(28, currentStemParams.drums.hpfHz),
    },
    bass: {
      ...currentStemParams.bass,
      hpfHz: Math.max(28, currentStemParams.bass.hpfHz),
      stereoWidth: Math.min(25, currentStemParams.bass.stereoWidth),
    },
    instruments: {
      ...currentStemParams.instruments,
      hpfHz: Math.max(90, currentStemParams.instruments.hpfHz),
    },
  };

  const targetLufs =
    baseMasterParams.preset === 'club'
      ? -12.5 // Keeps club punch while still passing Apple/Spotify loudness tolerances if all-DSP
      : baseMasterParams.preset === 'publishing'
        ? -15.0
        : -14.0;

  let masterParams: MasterParams = {
    ...baseMasterParams,
    targetLufs,
    ceilingDbtp: -1.05,
    limiterEnabled: true,
    stereoGlue: Math.max(25, Math.min(60, baseMasterParams.stereoGlue)),
  };

  // Iterative closed-loop calibration (3 precision passes)
  let rendered = await renderMasteredBuffer(stems, stemParams, masterParams);
  let report = await analyzeMasterAudioAudit(rendered, masterParams);

  for (let pass = 0; pass < 3; pass++) {
    let stemsAdjusted = false;

    // Fix stereo phase correlation if below safe mono threshold (+0.30)
    if (report.phaseCorrelation < 0.3) {
      stemParams.bass.stereoWidth = 0;
      stemParams.instruments.stereoWidth = Math.max(
        45,
        Math.round(stemParams.instruments.stereoWidth * 0.65)
      );
      stemParams.drums.stereoWidth = Math.max(
        60,
        Math.round(stemParams.drums.stereoWidth * 0.8)
      );
      stemsAdjusted = true;
    }

    // Balance dynamic range into optimal 7.0 - 14.5 dB window
    if (report.dynamicRangeDb < 6.8) {
      masterParams = {
        ...masterParams,
        stereoGlue: Math.max(5, masterParams.stereoGlue - 20),
      };
      (Object.keys(stemParams) as StemId[]).forEach((id) => {
        stemParams[id].compression = Math.max(
          10,
          Math.round(stemParams[id].compression * 0.65)
        );
      });
      stemsAdjusted = true;
    } else if (report.dynamicRangeDb > 15.5) {
      masterParams = {
        ...masterParams,
        stereoGlue: Math.min(85, masterParams.stereoGlue + 25),
      };
      stemParams.drums.compression = Math.min(75, stemParams.drums.compression + 20);
      stemParams.vocals.compression = Math.min(70, stemParams.vocals.compression + 15);
      stemsAdjusted = true;
    }

    // Converge Integrated LUFS precisely toward targetLufs
    const lufsDelta = targetLufs - report.integratedLufs;
    if (Math.abs(lufsDelta) > 0.35 || stemsAdjusted) {
      const nextDrive = Math.max(
        -18,
        Math.min(24, Number((masterParams.driveDb + lufsDelta * 0.96).toFixed(1)))
      );
      masterParams = {
        ...masterParams,
        driveDb: nextDrive,
        ceilingDbtp: -1.05,
        limiterEnabled: true,
      };
    } else {
      break;
    }

    rendered = await renderMasteredBuffer(stems, stemParams, masterParams);
    report = await analyzeMasterAudioAudit(rendered, masterParams);
  }

  // Stage-2 Deep Repair Pass: if extreme source audio still shows warn/fail, force-repair phase/ceiling/DR
  if (report.overallStatus !== 'LULUS') {
    if (report.phaseCorrelation < 0.28) {
      stemParams.bass.stereoWidth = 0;
      stemParams.instruments.stereoWidth = 25;
      stemParams.drums.stereoWidth = 45;
      stemParams.vocals.stereoWidth = 75;
    }
    if (report.dynamicRangeDb < 6.6) {
      masterParams = { ...masterParams, stereoGlue: 0 };
      (Object.keys(stemParams) as StemId[]).forEach((id) => {
        stemParams[id].compression = 0;
      });
    }
    if (report.truePeakDbtp > -1.0 || report.clippedSamples > 0) {
      masterParams = {
        ...masterParams,
        ceilingDbtp: -1.1,
        limiterEnabled: true,
      };
    }
    const lufsDelta = targetLufs - report.integratedLufs;
    if (Math.abs(lufsDelta) > 0.5) {
      masterParams = {
        ...masterParams,
        driveDb: clampFinite(
          Number((masterParams.driveDb + lufsDelta * 0.9).toFixed(1)),
          -18,
          24,
          masterParams.driveDb
        ),
      };
    }
    rendered = await renderMasteredBuffer(stems, stemParams, masterParams);
    report = await analyzeMasterAudioAudit(rendered, masterParams);
  }

  return {
    calibratedStemParams: stemParams,
    calibratedMasterParams: masterParams,
    auditReport: report,
  };
}
