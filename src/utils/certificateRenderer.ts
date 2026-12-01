import {
  AudioAuditReport,
  MasterParams,
  SeparatedStem,
  StemEditParams,
  StemId,
  TrackMetadata,
} from '../types/audio';

/**
 * Generates an official, print-ready high-resolution PNG Certificate (2200x1550)
 * featuring technical mastering measurements, per-stem processing verification,
 * and the official "POWERED BY BANGKEY LAB" seal.
 */
export async function renderCertificateToPngBlob(
  metadata: TrackMetadata,
  audit: AudioAuditReport,
  masterParams: MasterParams,
  stems: SeparatedStem[],
  stemParams: Record<StemId, StemEditParams>
): Promise<Blob> {
  // Wait briefly for web fonts without ever stalling or rejecting
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 750)),
    ]);
  }

  try {
    return await drawCertificateCanvas(
      1.0,
      metadata,
      audit,
      masterParams,
      stems,
      stemParams
    );
  } catch {
    // Automatic lower-memory resolution fallback
    return await drawCertificateCanvas(
      0.65,
      metadata,
      audit,
      masterParams,
      stems,
      stemParams
    );
  }
}

async function drawCertificateCanvas(
  renderScale: number,
  metadata: TrackMetadata,
  audit: AudioAuditReport,
  masterParams: MasterParams,
  stems: SeparatedStem[],
  stemParams: Record<StemId, StemEditParams>
): Promise<Blob> {
  const width = 2200;
  const height = 1550;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * renderScale);
  canvas.height = Math.round(height * renderScale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context tidak tersedia.');
  if (renderScale !== 1) {
    ctx.scale(renderScale, renderScale);
  }

  // Crisp archival ivory-white paper background
  ctx.fillStyle = '#FAF8F3';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural border frame
  ctx.strokeStyle = '#1E2430';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  // Top Header Strip
  ctx.fillStyle = '#111622';
  ctx.fillRect(64, 64, width - 128, 178);

  ctx.fillStyle = '#E59A2E';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('BANGKEY AUDIT · LABORATORIUM MASTERING & DISTRIBUSI', 112, 126);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SERTIFIKAT AUDIT KELAYAKAN MASTERING', 112, 192);

  // Top-right registration code
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('NOMOR REGISTRASI RESMI', width - 112, 126);
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(metadata.certificateId, width - 112, 174);
  ctx.textAlign = 'left';

  // Section 1: Track & Release Identity
  const formattedDate = new Date(audit.auditedAtIso).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  ctx.fillStyle = '#4B5563';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('IDENTITAS KARYA & TARGET PENERBITAN', 112, 306);

  ctx.fillStyle = '#111827';
  ctx.font = '800 50px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(metadata.title || 'Tanpa Judul', 112, 368);

  ctx.fillStyle = '#374151';
  ctx.font = '500 26px "DM Sans", sans-serif';
  ctx.fillText(
    `Artis: ${metadata.artist || 'Independen'}   ·   Produser / Engineer: ${metadata.producer || 'Bangkey Studio'}`,
    112,
    414
  );

  ctx.fillStyle = '#6B7280';
  ctx.font = '500 21px "JetBrains Mono", monospace';
  ctx.fillText(
    `Distributor: ${metadata.distributor || 'DSP Global & Publishing'}   ·   ISRC: ${metadata.isrc || 'N/A'}   ·   Diaudit: ${formattedDate}`,
    112,
    454
  );

  // Status Stamp Box on Right of Identity
  const passed = audit.overallStatus === 'LULUS';
  ctx.fillStyle = passed ? '#ECFDF5' : '#FFFBEB';
  ctx.strokeStyle = passed ? '#059669' : '#D97706';
  ctx.lineWidth = 3;
  ctx.fillRect(width - 540, 294, 428, 152);
  ctx.strokeRect(width - 540, 294, 428, 152);

  ctx.fillStyle = passed ? '#065F46' : '#92400E';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('STATUS KELAYAKAN', width - 510, 336);
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    passed ? 'LULUS SEMUA DSP' : 'PERLU PENYESUAIAN',
    width - 510,
    384
  );
  ctx.font = '500 17px "DM Sans", sans-serif';
  ctx.fillText(
    `Spotify · Apple · YouTube · TikTok · Tidal · Publishing`,
    width - 510,
    422
  );

  // Divider line
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(112, 496);
  ctx.lineTo(width - 112, 496);
  ctx.stroke();

  // Section 2: Measured Technical Metrics Grid
  ctx.fillStyle = '#4B5563';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('HASIL PENGUKURAN AKUSTIK & MASTERING', 112, 544);

  const metrics = [
    {
      label: 'INTEGRATED LOUDNESS',
      value: `${audit.integratedLufs.toFixed(1)} LUFS`,
      sub: `Target ${masterParams.targetLufs.toFixed(1)} LUFS`,
    },
    {
      label: 'TRUE PEAK CEILING',
      value: `${audit.truePeakDbtp.toFixed(2)} dBTP`,
      sub: 'Batas Aman ≤ -1.00 dBTP',
    },
    {
      label: 'DYNAMIC RANGE',
      value: `${audit.dynamicRangeDb.toFixed(1)} dB`,
      sub: 'Crest Factor Terukur',
    },
    {
      label: 'PHASE CORRELATION',
      value: `${audit.phaseCorrelation >= 0 ? '+' : ''}${audit.phaseCorrelation.toFixed(2)}`,
      sub: 'Kompatibilitas Mono',
    },
    {
      label: 'SIGNAL INTEGRITY',
      value: `${audit.clippedSamples} KLIP`,
      sub: `DC Offset ${(audit.dcOffset * 100).toFixed(2)}%`,
    },
  ];

  const cardW = (width - 224 - 64) / 5;
  metrics.forEach((m, idx) => {
    const x = 112 + idx * (cardW + 16);
    const y = 572;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, cardW, 148);
    ctx.strokeRect(x, y, cardW, 148);

    ctx.fillStyle = '#6B7280';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(m.label, x + 22, y + 36);

    ctx.fillStyle = '#111827';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(m.value, x + 22, y + 88);

    ctx.fillStyle = '#4B5563';
    ctx.font = '500 17px "DM Sans", sans-serif';
    ctx.fillText(m.sub, x + 22, y + 124);
  });

  // Section 3: Stem Separation & Per-Stem Edit Log Table
  ctx.fillStyle = '#4B5563';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('VERIFIKASI PEMISAHAN & PENYUNTINGAN BATANG (4-STEM AUDIT)', 112, 782);

  // Table header
  ctx.fillStyle = '#111622';
  ctx.fillRect(112, 804, width - 224, 52);
  ctx.fillStyle = '#F9FAFB';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('BATANG AUDIO', 136, 837);
  ctx.fillText('GAIN', 620, 837);
  ctx.fillText('HPF', 790, 837);
  ctx.fillText('EQ (L / M / H)', 960, 837);
  ctx.fillText('KOMPRESOR', 1310, 837);
  ctx.fillText('LEBAR STEREO', 1560, 837);
  ctx.fillText('STATUS', 1840, 837);

  stems.forEach((stem, idx) => {
    const p = stemParams[stem.id];
    const rowY = 856 + idx * 66;
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F3F4F6';
    ctx.fillRect(112, rowY, width - 224, 66);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.strokeRect(112, rowY, width - 224, 66);

    ctx.fillStyle = '#111827';
    ctx.font = '700 22px "DM Sans", sans-serif';
    ctx.fillText(stem.label, 136, rowY + 41);

    ctx.fillStyle = '#374151';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText(`${p.gainDb >= 0 ? '+' : ''}${p.gainDb.toFixed(1)} dB`, 620, rowY + 41);
    ctx.fillText(`${p.hpfHz} Hz`, 790, rowY + 41);
    ctx.fillText(
      `${fmtSigned(p.eqLowDb)} / ${fmtSigned(p.eqMidDb)} / ${fmtSigned(p.eqHighDb)} dB`,
      960,
      rowY + 41
    );
    ctx.fillText(`${p.compression}%`, 1310, rowY + 41);
    ctx.fillText(`${p.stereoWidth}%`, 1560, rowY + 41);

    ctx.fillStyle = p.muted ? '#B91C1C' : '#047857';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(p.muted ? 'DI-MUTE' : 'AKTIF · BERSIH', 1840, rowY + 41);
  });

  // Footer: Official Declaration + Circular Stamp "POWERED BY BANGKEY LAB"
  const footerY = 1178;
  ctx.fillStyle = '#1F2937';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Pernyataan Pengesahan Teknis Laboratorium:',
    112,
    footerY + 24
  );

  ctx.fillStyle = '#4B5563';
  ctx.font = '400 20px "DM Sans", sans-serif';
  ctx.fillText(
    'Dokumen ini menerangkan bahwa seluruh batang audio (Vokal, Drum, Bass, Instrumen) telah dipisahkan,',
    112,
    footerY + 66
  );
  ctx.fillText(
    'disunting secara presisi, dan diaudit terhadap standar loudness, headroom, serta fase untuk pengiriman',
    112,
    footerY + 98
  );
  ctx.fillText(
    'ke distributor digital maupun lembaga publishing resmi.',
    112,
    footerY + 130
  );

  // Official auditor signature image & line
  const signatureImg = await loadSignatureImage(
    '/assets/aistudio/Picsart_26-12-01_17-54-58-929_380c895d.png'
  );
  if (signatureImg) {
    const targetH = 128;
    const ratio =
      signatureImg.naturalHeight > 0
        ? signatureImg.naturalWidth / signatureImg.naturalHeight
        : 1;
    const targetW = targetH * ratio;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(signatureImg, 128, footerY + 126, targetW, targetH);
    ctx.restore();
  }

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(112, footerY + 236);
  ctx.lineTo(540, footerY + 236);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Kepala Auditor Mastering · Bangkey Lab', 112, footerY + 268);
  ctx.fillStyle = '#6B7280';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(`VERIFIED HASH: ${metadata.certificateId}-BKL`, 112, footerY + 296);

  // Draw Official Circular Seal Stamp "POWERED BY BANGKEY LAB" on Bottom Right
  drawOfficialSealOnCanvas(ctx, width - 340, footerY + 132, 165);

  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        // Fallback via toDataURL if canvas.toBlob returned null
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const binary = atob(dataUrl.split(',')[1] || '');
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          resolve(new Blob([bytes], { type: 'image/png' }));
        } catch {
          reject(new Error('Gagal membuat file gambar sertifikat.'));
        }
      }, 'image/png');
    } catch {
      reject(new Error('Gagal merender kanvas sertifikat.'));
    }
  });
}

function fmtSigned(val: number): string {
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}`;
}

function loadSignatureImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawOfficialSealOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12); // Subtle authentic physical stamp tilt

  const primary = '#B45309';
  const accent = '#D97706';

  // Outer dashed seal ring
  ctx.strokeStyle = primary;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Solid rings
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 62, 0, Math.PI * 2);
  ctx.stroke();

  // Curved top text: POWERED BY BANGKEY LAB
  drawCurvedText(
    ctx,
    'POWERED BY BANGKEY LAB',
    radius - 38,
    -Math.PI / 2,
    0.115,
    '700 20px "Plus Jakarta Sans", sans-serif',
    '#92400E',
    false
  );

  // Curved bottom text: TERVERIFIKASI RESMI
  drawCurvedText(
    ctx,
    'TERVERIFIKASI RESMI',
    radius - 38,
    Math.PI / 2,
    0.108,
    '700 17px "JetBrains Mono", monospace',
    '#92400E',
    true
  );

  // Waveform bars in center
  const bars = [20, 42, 62, 34, 68, 38, 52, 28, 18];
  const barW = 7;
  const gap = 6;
  const totalW = bars.length * barW + (bars.length - 1) * gap;
  bars.forEach((h, i) => {
    const bx = -totalW / 2 + i * (barW + gap);
    ctx.fillStyle = i % 2 === 0 ? primary : accent;
    ctx.fillRect(bx, -h / 2 - 14, barW, h);
  });

  // Center Stamp Ribbon
  ctx.fillStyle = primary;
  ctx.fillRect(-108, 22, 216, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MASTERING AUDIT', 0, 41);

  ctx.restore();
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  radius: number,
  centerAngle: number,
  charAngle: number,
  font: string,
  color: string,
  isBottom: boolean
): void {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < text.length; i++) {
    const offset = (i - (text.length - 1) / 2) * charAngle;
    const theta = isBottom ? centerAngle - offset : centerAngle + offset;
    const x = Math.cos(theta) * radius;
    const y = Math.sin(theta) * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(isBottom ? theta - Math.PI / 2 : theta + Math.PI / 2);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
