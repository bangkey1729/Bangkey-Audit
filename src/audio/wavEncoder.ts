/**
 * Encodes a stereo/mono AudioBuffer into a standard PCM WAV Blob.
 * Supports 16-bit and 24-bit integer PCM encoding for distributor delivery.
 */
export function encodeAudioBufferToWav(
  buffer: AudioBuffer,
  bitDepth: 16 | 24 = 24
): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const headerSize = 44;
  const arrayBuffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(arrayBuffer);

  // RIFF chunk descriptor
  writeAsciiString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAsciiString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeAsciiString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM format chunk size
  view.setUint16(20, 1, true); // AudioFormat 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data sub-chunk
  writeAsciiString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  if (bitDepth === 16) {
    for (let i = 0; i < length; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const raw = channels[ch][i];
        const finite = Number.isFinite(raw) ? raw : 0;
        const sample = Math.max(-1, Math.min(1, finite));
        const intVal = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        view.setInt16(offset, Math.round(intVal), true);
        offset += 2;
      }
    }
  } else {
    // 24-bit PCM studio mastering format
    for (let i = 0; i < length; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const raw = channels[ch][i];
        const finite = Number.isFinite(raw) ? raw : 0;
        const sample = Math.max(-1, Math.min(1, finite));
        const intVal = Math.round(
          sample < 0 ? sample * 0x800000 : sample * 0x7fffff
        );
        view.setUint8(offset, intVal & 0xff);
        view.setUint8(offset + 1, (intVal >> 8) & 0xff);
        view.setUint8(offset + 2, (intVal >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeAsciiString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function extractWaveformPeaks(
  buffer: AudioBuffer,
  bucketCount: number = 220
): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const totalSamples = buffer.length;
  const step = Math.max(1, Math.floor(totalSamples / bucketCount));
  const peaks: number[] = new Array(bucketCount).fill(0);

  for (let b = 0; b < bucketCount; b++) {
    const start = b * step;
    const end = Math.min(totalSamples, start + step);
    let maxAmp = 0;
    // Stride inside large buckets to stay ultra-fast
    const stride = Math.max(1, Math.floor((end - start) / 64));
    for (let i = start; i < end; i += stride) {
      const s0 = Number.isFinite(ch0[i]) ? Math.abs(ch0[i]) : 0;
      const s1 = Number.isFinite(ch1[i]) ? Math.abs(ch1[i]) : 0;
      const amp = Math.max(s0, s1);
      if (amp > maxAmp) maxAmp = amp;
    }
    peaks[b] = Math.min(1, maxAmp);
  }

  return peaks;
}

export function computeChannelStats(buffer: AudioBuffer): {
  rmsDb: number;
  peakDb: number;
} {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  let sumSq = 0;
  let peak = 0;
  const n = buffer.length;

  for (let i = 0; i < n; i++) {
    const s0 = Number.isFinite(ch0[i]) ? ch0[i] : 0;
    const s1 = Number.isFinite(ch1[i]) ? ch1[i] : 0;
    sumSq += 0.5 * (s0 * s0 + s1 * s1);
    const absMax = Math.max(Math.abs(s0), Math.abs(s1));
    if (absMax > peak) peak = absMax;
  }

  const rms = Math.sqrt(sumSq / Math.max(1, n));
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96;
  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -96;
  return { rmsDb, peakDb };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
}
