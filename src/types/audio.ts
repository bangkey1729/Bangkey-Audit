export type StemId = 'vocals' | 'drums' | 'bass' | 'instruments';

export type MasteringPresetId = 'all_dsp' | 'streaming' | 'club' | 'publishing';

export type WorkspaceTab = 'upload' | 'editor' | 'audit' | 'certificate';

export interface StemEditParams {
  id: StemId;
  label: string;
  subtitle: string;
  gainDb: number; // -48 to +12 dB
  pan: number; // -1 (L) to +1 (R)
  muted: boolean;
  solo: boolean;
  hpfHz: number; // 20 to 220 Hz cleanup high-pass filter
  eqLowDb: number; // 100 Hz shelf (-12 to +12 dB)
  eqMidDb: number; // 1.2 kHz peak (-12 to +12 dB)
  eqHighDb: number; // 8 kHz shelf (-12 to +12 dB)
  compression: number; // 0 to 100 %
  stereoWidth: number; // 0 (Mono) to 150 (%)
}

export interface SeparatedStem {
  id: StemId;
  label: string;
  subtitle: string;
  buffer: AudioBuffer;
  peaks: number[]; // Normalized 0..1 waveform peaks for canvas rendering
  rmsDb: number;
  peakDb: number;
}

export interface MasterParams {
  preset: MasteringPresetId;
  driveDb: number; // -18 to +24 dB makeup drive
  ceilingDbtp: number; // -2.0 to -0.1 dBTP
  limiterEnabled: boolean;
  stereoGlue: number; // 0 to 100 % master bus compression
  targetLufs: number;
}

export interface AuditCheckItem {
  id: string;
  label: string;
  measuredText: string;
  targetText: string;
  status: 'pass' | 'warn' | 'fail';
  recommendation: string;
}

export interface DspPlatformStatus {
  id: string;
  name: string;
  targetSpec: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface AudioAuditReport {
  integratedLufs: number;
  truePeakDbtp: number;
  dynamicRangeDb: number;
  phaseCorrelation: number; // -1 to +1
  dcOffset: number;
  clippedSamples: number;
  sampleRate: number;
  durationSec: number;
  overallStatus: 'LULUS' | 'PERLU_PENYESUAIAN';
  checks: AuditCheckItem[];
  dspCompatibility: DspPlatformStatus[];
  auditedAtIso: string;
}

export interface TrackMetadata {
  title: string;
  artist: string;
  producer: string;
  distributor: string;
  isrc: string;
  certificateId: string;
}

export interface SeparationProgress {
  stage: string;
  percent: number;
}
