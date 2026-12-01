/**
 * Audio & Runtime Auto-Recovery Utilities for BANGKEY AUDIT.
 * Automatically repairs malformed WAV headers, falls back across decoding engines,
 * sanitizes non-finite PCM samples, and recovers broken AudioContext instances.
 */

export function createSafeAudioBuffer(
  numberOfChannels: number,
  length: number,
  sampleRate: number
): AudioBuffer {
  const safeChannels = Math.max(1, Math.min(2, numberOfChannels));
  const safeLength = Math.max(1, Math.floor(length));
  const safeRate =
    Number.isFinite(sampleRate) && sampleRate >= 8000 && sampleRate <= 192000
      ? sampleRate
      : 44100;

  try {
    return new AudioBuffer({
      length: safeLength,
      numberOfChannels: safeChannels,
      sampleRate: safeRate,
    });
  } catch {
    try {
      const ctx = new OfflineAudioContext(safeChannels, 1, safeRate);
      return ctx.createBuffer(safeChannels, safeLength, safeRate);
    } catch {
      const ctx = new OfflineAudioContext(safeChannels, 1, 44100);
      return ctx.createBuffer(safeChannels, safeLength, 44100);
    }
  }
}

/**
 * Ensures any AudioBuffer is valid stereo, non-empty, and free of NaN/Infinity samples.
 */
export function sanitizeAudioBuffer(decoded: AudioBuffer): AudioBuffer {
  if (!decoded || decoded.length <= 0 || decoded.numberOfChannels <= 0) {
    throw new Error('Buffer audio kosong atau rusak.');
  }

  const length = decoded.length;
  const sampleRate =
    Number.isFinite(decoded.sampleRate) &&
    decoded.sampleRate >= 8000 &&
    decoded.sampleRate <= 192000
      ? decoded.sampleRate
      : 44100;

  const stereo = createSafeAudioBuffer(2, length, sampleRate);
  const srcL = decoded.getChannelData(0);
  const srcR = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : srcL;

  const dstL = stereo.getChannelData(0);
  const dstR = stereo.getChannelData(1);

  for (let i = 0; i < length; i++) {
    const l = srcL[i];
    const r = srcR[i];
    dstL[i] = Number.isFinite(l) ? Math.max(-1.5, Math.min(1.5, l)) : 0;
    dstR[i] = Number.isFinite(r) ? Math.max(-1.5, Math.min(1.5, r)) : 0;
  }

  return stereo;
}

/**
 * Repairs common malformed WAV RIFF/data chunk size mismatches in-place on a copy
 * so browser decodeAudioData succeeds on slightly corrupted exports.
 */
function tryRepairWavHeader(raw: ArrayBuffer): ArrayBuffer | null {
  if (raw.byteLength < 44) return null;
  const view = new DataView(raw);
  const riff =
    String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    ) === 'RIFF';
  const wave =
    String.fromCharCode(
      view.getUint8(8),
      view.getUint8(9),
      view.getUint8(10),
      view.getUint8(11)
    ) === 'WAVE';

  if (!riff || !wave) return null;

  const copy = raw.slice(0);
  const copyView = new DataView(copy);
  copyView.setUint32(4, copy.byteLength - 8, true);

  // Locate 'data' chunk and ensure its size does not exceed remaining bytes
  let offset = 12;
  while (offset + 8 <= copy.byteLength) {
    const chunkId = String.fromCharCode(
      copyView.getUint8(offset),
      copyView.getUint8(offset + 1),
      copyView.getUint8(offset + 2),
      copyView.getUint8(offset + 3)
    );
    const chunkSize = copyView.getUint32(offset + 4, true);
    if (chunkId === 'data') {
      const actualDataBytes = copy.byteLength - (offset + 8);
      if (chunkSize !== actualDataBytes) {
        copyView.setUint32(offset + 4, Math.max(0, actualDataBytes), true);
      }
      return copy;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return copy;
}

/**
 * Decodes an uploaded audio File with multi-stage automatic fallback:
 * 1. Standard AudioContext.decodeAudioData (always closes context)
 * 2. OfflineAudioContext.decodeAudioData
 * 3. Repaired WAV header retry (if RIFF/WAVE)
 */
export async function decodeAudioWithAutoRecovery(
  file: File
): Promise<{ buffer: AudioBuffer; repaired: boolean }> {
  const rawBuffer = await file.arrayBuffer();
  if (rawBuffer.byteLength === 0) {
    throw new Error('File audio kosong (0 byte).');
  }

  // Attempt 1: Standard AudioContext
  let primaryCtx: AudioContext | null = null;
  try {
    primaryCtx = new AudioContext();
    const decoded = await primaryCtx.decodeAudioData(rawBuffer.slice(0));
    return { buffer: sanitizeAudioBuffer(decoded), repaired: false };
  } catch {
    // Fall through to automatic recovery
  } finally {
    if (primaryCtx) {
      await primaryCtx.close().catch(() => {});
    }
  }

  // Attempt 2: OfflineAudioContext fallback (avoids hardware output sample-rate locks)
  try {
    const offlineCtx = new OfflineAudioContext(2, 44100, 44100);
    const decoded = await offlineCtx.decodeAudioData(rawBuffer.slice(0));
    return { buffer: sanitizeAudioBuffer(decoded), repaired: true };
  } catch {
    // Fall through to WAV header repair
  }

  // Attempt 3: Attempt automatic RIFF/WAVE header repair for truncated WAV files
  const repairedWav = tryRepairWavHeader(rawBuffer);
  if (repairedWav) {
    let repairCtx: AudioContext | null = null;
    try {
      repairCtx = new AudioContext();
      const decoded = await repairCtx.decodeAudioData(repairedWav);
      return { buffer: sanitizeAudioBuffer(decoded), repaired: true };
    } catch {
      // Ignore and try offline context on repaired WAV
      const offlineCtx = new OfflineAudioContext(2, 44100, 44100);
      const decoded = await offlineCtx.decodeAudioData(repairedWav.slice(0));
      return { buffer: sanitizeAudioBuffer(decoded), repaired: true };
    } finally {
      if (repairCtx) {
        await repairCtx.close().catch(() => {});
      }
    }
  }

  throw new Error(
    'Format file audio tidak dapat didekode. Gunakan WAV, MP3, FLAC, M4A, atau OGG yang valid.'
  );
}

/**
 * Safely creates or recovers an AudioContext, falling back to system default
 * sample rate if the browser rejects the track's native sample rate.
 */
export async function createResilientAudioContext(
  existingCtx: AudioContext | null,
  preferredSampleRate?: number
): Promise<{ ctx: AudioContext; recovered: boolean }> {
  let recovered = false;

  if (existingCtx && existingCtx.state !== 'closed') {
    try {
      if (existingCtx.state === 'suspended') {
        await existingCtx.resume();
      }
      return { ctx: existingCtx, recovered: false };
    } catch {
      recovered = true;
      await existingCtx.close().catch(() => {});
    }
  }

  let ctx: AudioContext;
  if (
    preferredSampleRate &&
    Number.isFinite(preferredSampleRate) &&
    preferredSampleRate >= 8000 &&
    preferredSampleRate <= 192000
  ) {
    try {
      ctx = new AudioContext({ sampleRate: preferredSampleRate });
    } catch {
      recovered = true;
      ctx = new AudioContext();
    }
  } else {
    ctx = new AudioContext();
  }

  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  return { ctx, recovered };
}
