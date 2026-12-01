/**
 * Generates a rich 16-second studio arrangement (118 BPM) using OfflineAudioContext
 * containing distinct bassline, punchy drums, stereo synth chords, and center lead vocal-range melody
 * so users can test stem separation, mixing, mastering, and certification immediately.
 */
export async function generateStudioDemoAudioBuffer(
  sampleRate: number = 44100
): Promise<AudioBuffer> {
  const bpm = 118;
  const beatDur = 60 / bpm;
  const totalBeats = 32; // 8 bars of 4/4 (~16.27s)
  const duration = totalBeats * beatDur + 0.4;
  const length = Math.ceil(duration * sampleRate);

  const ctx = new OfflineAudioContext(2, length, sampleRate);

  // Master gentle bus glue
  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.72;
  masterGain.connect(ctx.destination);

  // 1. DRUMS (Kick, Snare, Hi-Hat) - Transient & percussive
  const noiseBuffer = ctx.createBuffer(1, Math.floor(sampleRate * 0.3), sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  for (let beat = 0; beat < totalBeats; beat++) {
    const t = beat * beatDur;

    // Four-on-the-floor kick with syncopation
    if (beat % 1 === 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(46, t + 0.085);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }

    // Snare on beats 2 & 4 (1, 3 in 0-indexed)
    if (beat % 2 === 1) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 0.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(210, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(125, t + 0.07);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.36, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      noise.connect(bp);
      bp.connect(ng);
      ng.connect(masterGain);
      bodyOsc.connect(bg);
      bg.connect(masterGain);

      noise.start(t);
      noise.stop(t + 0.18);
      bodyOsc.start(t);
      bodyOsc.stop(t + 0.13);
    }

    // 8th-note crisp hi-hats
    for (let sub = 0; sub < 2; sub++) {
      const ht = t + sub * (beatDur / 2);
      const hat = ctx.createBufferSource();
      hat.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const hg = ctx.createGain();
      const accent = sub === 1 ? 0.18 : 0.09;
      hg.gain.setValueAtTime(accent, ht);
      hg.gain.exponentialRampToValueAtTime(0.001, ht + 0.055);
      hat.connect(hp);
      hp.connect(hg);
      hg.connect(masterGain);
      hat.start(ht);
      hat.stop(ht + 0.065);
    }
  }

  // 2. BASS (Mono sub-bass progression: Am - F - C - G)
  const bassNotes = [55.0, 43.65, 65.41, 49.0]; // A1, F1, C2, G1
  for (let bar = 0; bar < 8; bar++) {
    const rootFreq = bassNotes[bar % 4];
    const barStart = bar * 4 * beatDur;
    const steps = [0, 0.75, 1.5, 2.0, 2.75, 3.5];
    steps.forEach((stepBeat, idx) => {
      const st = barStart + stepBeat * beatDur;
      const freq = idx === 4 ? rootFreq * 1.5 : rootFreq;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, st);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, st);
      lp.frequency.exponentialRampToValueAtTime(140, st + 0.22);
      lp.Q.value = 2.2;

      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, st);
      bg.gain.linearRampToValueAtTime(0.42, st + 0.015);
      bg.gain.exponentialRampToValueAtTime(0.001, st + 0.28);

      osc.connect(lp);
      lp.connect(bg);
      bg.connect(masterGain);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  // 3. INSTRUMENTS (Wide Stereo Rhodes-style Chords)
  const chordVoicings = [
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ];

  for (let bar = 0; bar < 8; bar++) {
    const chord = chordVoicings[bar % 4];
    const barStart = bar * 4 * beatDur;
    const chordDur = 4 * beatDur;

    chord.forEach((freq, voiceIdx) => {
      const osc = ctx.createOscillator();
      osc.type = voiceIdx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, barStart);

      const panner = ctx.createStereoPanner();
      panner.pan.value = voiceIdx % 2 === 0 ? -0.68 : 0.68;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;

      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, barStart);
      cg.gain.linearRampToValueAtTime(0.11, barStart + 0.06);
      cg.gain.setValueAtTime(0.09, barStart + chordDur - 0.2);
      cg.gain.exponentialRampToValueAtTime(0.001, barStart + chordDur - 0.02);

      osc.connect(lp);
      lp.connect(cg);
      cg.connect(panner);
      panner.connect(masterGain);
      osc.start(barStart);
      osc.stop(barStart + chordDur);
    });
  }

  // 4. VOCAL-RANGE CENTER MELODY (Expressive vibrato formant-filtered lead in Center)
  const melodyPhrase: Array<[number, number, number]> = [
    [0.0, 440.0, 0.75], // A4
    [1.0, 523.25, 0.75], // C5
    [2.0, 659.25, 1.25], // E5
    [3.5, 587.33, 0.5], // D5
    [4.0, 523.25, 1.5], // C5
    [6.0, 440.0, 1.25], // A4
    [7.5, 392.0, 0.5], // G4
    [8.0, 523.25, 0.75], // C5
    [9.0, 587.33, 0.75], // D5
    [10.0, 659.25, 1.5], // E5
    [12.0, 783.99, 1.0], // G5
    [13.25, 659.25, 0.75], // E5
    [14.25, 587.33, 1.5], // D5
  ];

  for (let half = 0; half < 2; half++) {
    const offsetBeats = half * 16;
    melodyPhrase.forEach(([beatPos, freq, durBeats]) => {
      const start = (offsetBeats + beatPos) * beatDur;
      const dur = durBeats * beatDur;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);

      // Gentle vibrato
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.4;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = freq * 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Vocal formant bandpass
      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.value = 1150;
      formant1.Q.value = 1.6;

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'peaking';
      formant2.frequency.value = 2600;
      formant2.gain.value = 5.5;
      formant2.Q.value = 1.2;

      const vg = ctx.createGain();
      vg.gain.setValueAtTime(0.001, start);
      vg.gain.linearRampToValueAtTime(0.28, start + 0.04);
      vg.gain.setValueAtTime(0.24, start + dur * 0.75);
      vg.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(formant1);
      formant1.connect(formant2);
      formant2.connect(vg);
      vg.connect(masterGain);

      lfo.start(start);
      osc.start(start);
      lfo.stop(start + dur + 0.05);
      osc.stop(start + dur + 0.05);
    });
  }

  return await ctx.startRendering();
}
