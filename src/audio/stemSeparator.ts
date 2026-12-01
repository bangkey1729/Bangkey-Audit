import { SeparatedStem, SeparationProgress } from '../types/audio';
import { createSafeAudioBuffer } from './audioRecovery';
import { computeChannelStats, extractWaveformPeaks } from './wavEncoder';

/**
 * In-place Radix-2 Cooley-Tukey FFT.
 * N must be a power of 2.
 */
function fft(re: Float32Array, im: Float32Array, inverse: boolean): void {
  const n = re.length;

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  const sign = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const angleStep = (sign * 2 * Math.PI) / size;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let start = 0; start < n; start += size) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < halfSize; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + halfSize;

        const oddRe = re[oddIdx] * wRe - im[oddIdx] * wIm;
        const oddIm = re[oddIdx] * wIm + im[oddIdx] * wRe;

        re[oddIdx] = re[evenIdx] - oddRe;
        im[oddIdx] = im[evenIdx] - oddIm;
        re[evenIdx] += oddRe;
        im[evenIdx] += oddIm;

        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * Separates a complete stereo/mono AudioBuffer into 4 phase-coherent,
 * editable studio stems (Vokal, Drum, Bass, Instrumen) using STFT spectral
 * Mid/Side decomposition and harmonic-percussive transient masking.
 */
export async function separateAudioIntoStems(
  sourceBuffer: AudioBuffer,
  onProgress?: (progress: SeparationProgress) => void
): Promise<SeparatedStem[]> {
  const sampleRate = sourceBuffer.sampleRate;
  const length = sourceBuffer.length;
  const inL = sourceBuffer.getChannelData(0);
  const inR =
    sourceBuffer.numberOfChannels > 1 ? sourceBuffer.getChannelData(1) : inL;

  const fftSize = 2048;
  const hopSize = 512; // 75% overlap -> exact COLA with squared Hann window / 1.5
  const halfBins = fftSize / 2 + 1;

  // Precompute Hann window
  const win = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / fftSize));
  }
  const colaNorm = 1 / 1.5;

  // Allocate output stereo channels for 4 stems
  const outVocalsL = new Float32Array(length);
  const outVocalsR = new Float32Array(length);
  const outDrumsL = new Float32Array(length);
  const outDrumsR = new Float32Array(length);
  const outBassL = new Float32Array(length);
  const outBassR = new Float32Array(length);
  const outInstL = new Float32Array(length);
  const outInstR = new Float32Array(length);

  // Reusable FFT buffers
  const reL = new Float32Array(fftSize);
  const imL = new Float32Array(fftSize);
  const reR = new Float32Array(fftSize);
  const imR = new Float32Array(fftSize);

  const sRe = new Float32Array(fftSize);
  const sIm = new Float32Array(fftSize);

  // Running harmonic envelope per frequency bin for transient/percussive detection
  const harmonicFloor = new Float32Array(halfBins);
  const prevMag = new Float32Array(halfBins);

  // Precompute frequency-dependent vocal and bass priors
  const binFreq = new Float32Array(halfBins);
  const bassWeight = new Float32Array(halfBins);
  const vocalBandWeight = new Float32Array(halfBins);

  for (let k = 0; k < halfBins; k++) {
    const f = (k * sampleRate) / fftSize;
    binFreq[k] = f;

    // Bass smooth crossover centered around ~195 Hz
    bassWeight[k] = f < 24 ? 0.85 : 1 / (1 + Math.pow(f / 195, 4));

    // Vocal core formant prior (200 Hz - 7500 Hz)
    const lowCut = 1 / (1 + Math.pow(210 / Math.max(20, f), 4));
    const highCut = 1 / (1 + Math.pow(f / 7200, 4));
    vocalBandWeight[k] = lowCut * highCut;
  }

  const totalFrames = Math.ceil((length + fftSize) / hopSize);
  const maskV = new Float32Array(halfBins);
  const maskD = new Float32Array(halfBins);
  const maskB = new Float32Array(halfBins);
  const maskI = new Float32Array(halfBins);

  onProgress?.({ stage: 'Menganalisis spektrum & Mid/Side...', percent: 8 });

  let frameIndex = 0;
  for (let pos = -fftSize / 2; pos < length; pos += hopSize) {
    // Windowed input frame
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      const w = win[i];
      if (idx >= 0 && idx < length) {
        const l = inL[idx];
        const r = inR[idx];
        reL[i] = (Number.isFinite(l) ? l : 0) * w;
        reR[i] = (Number.isFinite(r) ? r : 0) * w;
      } else {
        reL[i] = 0;
        reR[i] = 0;
      }
      imL[i] = 0;
      imR[i] = 0;
    }

    fft(reL, imL, false);
    fft(reR, imR, false);

    // Compute per-bin Wiener masks
    for (let k = 0; k < halfBins; k++) {
      const lR = reL[k];
      const lI = imL[k];
      const rR = reR[k];
      const rI = imR[k];

      // Mid = (L+R)/2, Side = (L-R)/2
      const midR = 0.5 * (lR + rR);
      const midI = 0.5 * (lI + rI);
      const sideR = 0.5 * (lR - rR);
      const sideI = 0.5 * (lI - rI);

      const midPow = midR * midR + midI * midI;
      const sidePow = sideR * sideR + sideI * sideI;
      const totalPow = midPow + sidePow + 1e-12;
      const mag = Math.sqrt(totalPow);

      // Update slow harmonic floor & detect positive percussive flux
      harmonicFloor[k] = harmonicFloor[k] * 0.86 + mag * 0.14;
      const flux = Math.max(0, mag - prevMag[k]);
      prevMag[k] = mag;

      const transientRatio =
        (mag - harmonicFloor[k] * 0.92 + flux * 0.65) /
        (mag + harmonicFloor[k] + 1e-7);

      const f = binFreq[k];

      // Center dominance ratio (1 = pure center/mono, 0 = pure stereo side)
      const centerDom = midPow / (midPow + 1.55 * sidePow + 1e-12);

      // 1. Bass score (low frequency mono dominance)
      const bassScore = bassWeight[k] * (0.45 + 0.55 * centerDom);

      // 2. Drum/Percussion score (transient peaks + sub-kick punch + hi-hat air)
      const isKickZone = f >= 42 && f <= 140 ? 1.15 : 1.0;
      const isHatZone = f >= 5800 ? 1.35 : 1.0;
      const rawPerc = Math.max(0, transientRatio * 2.35) * isKickZone * isHatZone;
      const drumScore = Math.min(0.95, rawPerc) * (1 - bassWeight[k] * 0.55);

      // 3. Vocal score (center-panned harmonic energy in vocal band)
      const harmonicSteadiness = 1 - Math.min(0.85, drumScore * 1.1);
      const vocalScore =
        vocalBandWeight[k] *
        Math.pow(centerDom, 1.35) *
        harmonicSteadiness *
        0.92;

      // 4. Instruments/Harmony score (stereo side + remaining harmonic bed)
      const sideBias = sidePow / totalPow;
      const instScore = Math.max(
        0.08,
        sideBias * 1.25 + (1 - centerDom) * 0.45 + (1 - vocalScore - drumScore - bassScore) * 0.35
      );

      const sumScore = bassScore + drumScore + vocalScore + instScore + 1e-9;
      maskB[k] = bassScore / sumScore;
      maskD[k] = drumScore / sumScore;
      maskV[k] = vocalScore / sumScore;
      maskI[k] = instScore / sumScore;
    }

    // Reconstruct each stem from masked spectrum
    synthesizeMaskedStem(reL, imL, maskV, sRe, sIm, win, outVocalsL, pos, length, colaNorm);
    synthesizeMaskedStem(reR, imR, maskV, sRe, sIm, win, outVocalsR, pos, length, colaNorm);

    synthesizeMaskedStem(reL, imL, maskD, sRe, sIm, win, outDrumsL, pos, length, colaNorm);
    synthesizeMaskedStem(reR, imR, maskD, sRe, sIm, win, outDrumsR, pos, length, colaNorm);

    synthesizeMaskedStem(reL, imL, maskB, sRe, sIm, win, outBassL, pos, length, colaNorm);
    synthesizeMaskedStem(reR, imR, maskB, sRe, sIm, win, outBassR, pos, length, colaNorm);

    synthesizeMaskedStem(reL, imL, maskI, sRe, sIm, win, outInstL, pos, length, colaNorm);
    synthesizeMaskedStem(reR, imR, maskI, sRe, sIm, win, outInstR, pos, length, colaNorm);

    frameIndex++;
    if (frameIndex % 320 === 0) {
      const pct = Math.min(94, 10 + Math.round((frameIndex / totalFrames) * 84));
      const stage =
        pct < 40
          ? 'Memisahkan Vokal & Center Formant...'
          : pct < 70
            ? 'Mengisolasi Drum Transien & Sub Bass...'
            : 'Merekonstruksi Harmoni & Instrumen Stereo...';
      onProgress?.({ stage, percent: pct });
      // Yield to browser UI thread for smooth progress rendering
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress?.({ stage: 'Finalisasi 4 Batang Audio Studio...', percent: 97 });

  const specs: Array<{
    id: SeparatedStem['id'];
    label: string;
    subtitle: string;
    chL: Float32Array;
    chR: Float32Array;
  }> = [
    {
      id: 'vocals',
      label: 'Vokal Utama & Topline',
      subtitle: 'Center Formant · 210 Hz – 7.5 kHz',
      chL: outVocalsL,
      chR: outVocalsR,
    },
    {
      id: 'drums',
      label: 'Drum & Perkusi',
      subtitle: 'Transien Kick, Snare & Hi-Hat',
      chL: outDrumsL,
      chR: outDrumsR,
    },
    {
      id: 'bass',
      label: 'Bass & Sub Low-End',
      subtitle: 'Mono Phase-Coherent < 210 Hz',
      chL: outBassL,
      chR: outBassR,
    },
    {
      id: 'instruments',
      label: 'Instrumen & Harmoni',
      subtitle: 'Stereo Gitar, Piano, Synth & Ambience',
      chL: outInstL,
      chR: outInstR,
    },
  ];

  const stems: SeparatedStem[] = specs.map((spec) => {
    const buf = createSafeAudioBuffer(2, length, sampleRate);
    buf.getChannelData(0).set(spec.chL);
    buf.getChannelData(1).set(spec.chR);
    const stats = computeChannelStats(buf);
    const peaks = extractWaveformPeaks(buf, 180);

    return {
      id: spec.id,
      label: spec.label,
      subtitle: spec.subtitle,
      buffer: buf,
      peaks,
      rmsDb: stats.rmsDb,
      peakDb: stats.peakDb,
    };
  });

  onProgress?.({ stage: 'Selesai', percent: 100 });
  return stems;
}

function synthesizeMaskedStem(
  specRe: Float32Array,
  specIm: Float32Array,
  mask: Float32Array,
  workRe: Float32Array,
  workIm: Float32Array,
  win: Float32Array,
  outBuffer: Float32Array,
  pos: number,
  totalLength: number,
  colaNorm: number
): void {
  const n = specRe.length;
  const half = n >> 1;

  workRe[0] = specRe[0] * mask[0];
  workIm[0] = specIm[0] * mask[0];
  workRe[half] = specRe[half] * mask[half];
  workIm[half] = specIm[half] * mask[half];

  for (let k = 1; k < half; k++) {
    const m = mask[k];
    const r = specRe[k] * m;
    const im = specIm[k] * m;
    workRe[k] = r;
    workIm[k] = im;
    // Conjugate symmetry for real IFFT
    workRe[n - k] = r;
    workIm[n - k] = -im;
  }

  fft(workRe, workIm, true);

  for (let i = 0; i < n; i++) {
    const idx = pos + i;
    if (idx >= 0 && idx < totalLength) {
      outBuffer[idx] += workRe[i] * win[i] * colaNorm;
    }
  }
}
