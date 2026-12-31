// src/lib/reelGenerator.ts
// Client-side HD MP4 Reel / Post generator for Sarathi (zero server compute cost).
// Renders 2 Celestial Blue Canvas slides (Sanskrit Shloka + Translation/Explanation),
// fetches recitation audio from /api/tts, and muxes into an Instagram-compatible H.264/AAC MP4
// using single-threaded @ffmpeg/core loaded lazily on demand (no COOP/COEP headers required).

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import type { AudioVoiceName, VerseData } from '../types/gita.ts';
import { buildRecitationScript, buildRecitationSegments } from '../utils/audioScript.ts';
import {
  buildFfmpegReelArgs,
  getWavDurationSeconds,
  REEL_FORMAT_META,
  splitReelTimeline,
  type ReelFormat,
  type ReelLangMode,
} from '../utils/reelVideo.ts';

export type VideoTemplateId =
  | 'minimal-ivory'
  | 'divine-gold'
  | 'nature'
  | 'modern-editorial'
  | 'dark-premium'
  | 'traditional';

export interface GenerateVerseReelOptions {
  verse: VerseData;
  template: VideoTemplateId;
  format: ReelFormat;
  langMode: ReelLangMode;
  voiceName: AudioVoiceName;
  onStatus?: (message: string) => void;
}

export interface GeneratedVerseReel {
  blob: Blob;
  url: string;
  fileName: string;
  durationSec: number;
  width: number;
  height: number;
}

const FFMPEG_CORE_CDN = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';

let sharedFfmpegPromise: Promise<FFmpeg> | null = null;

async function getLoadedFfmpeg(onStatus?: (message: string) => void): Promise<FFmpeg> {
  if (!sharedFfmpegPromise) {
    sharedFfmpegPromise = (async () => {
      onStatus?.('Loading video engine (first time only)…');
      const ffmpeg = new FFmpeg();
      const [coreURL, wasmURL] = await Promise.all([
        toBlobURL(`${FFMPEG_CORE_CDN}/ffmpeg-core.js`, 'text/javascript'),
        toBlobURL(`${FFMPEG_CORE_CDN}/ffmpeg-core.wasm`, 'application/wasm'),
      ]);
      await ffmpeg.load({ coreURL, wasmURL });
      return ffmpeg;
    })().catch((err) => {
      sharedFfmpegPromise = null;
      throw err;
    });
  }
  return sharedFfmpegPromise;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawTemplateBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  template: VideoTemplateId,
) {
  const isDark = template === 'dark-premium' || template === 'nature' || template === 'traditional';
  let accent = '#9E7324';
  let primary = '#0D1E38';
  let secondary = '#2F496E';
  let muted = '#567096';

  if (template === 'minimal-ivory') {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#F0F6FE');
    g.addColorStop(1, '#DCE9FB');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    accent = '#13315C';
  } else if (template === 'divine-gold') {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#ECF3FD');
    g.addColorStop(0.55, '#D7E6FB');
    g.addColorStop(1, '#C5D9F7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    accent = '#9B6F1E';
    primary = '#0D1E38';
    secondary = '#27436A';
    muted = '#4B678F';
  } else if (template === 'nature') {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, '#0B1D3B');
    g.addColorStop(0.5, '#17427A');
    g.addColorStop(1, '#0A1930');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(96, 165, 250, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.84);
    ctx.quadraticCurveTo(width * 0.3, height * 0.72, width * 0.65, height * 0.82);
    ctx.quadraticCurveTo(width * 0.85, height * 0.86, width, height * 0.78);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    accent = '#DFBA74';
    primary = '#F1F5FC';
    secondary = 'rgba(241, 245, 252, 0.90)';
    muted = 'rgba(191, 219, 254, 0.76)';
  } else if (template === 'modern-editorial') {
    ctx.fillStyle = '#F7FAFF';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, 14, height);
    accent = '#1D4ED8';
    primary = '#0D1E38';
    secondary = '#2F496E';
  } else if (template === 'traditional') {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, '#132450');
    g.addColorStop(0.5, '#1D336B');
    g.addColorStop(1, '#0E1C40');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    accent = '#E6C27A';
    primary = '#F5F7FC';
    secondary = 'rgba(229, 236, 252, 0.90)';
    muted = 'rgba(180, 200, 240, 0.78)';
  } else {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#071124');
    g.addColorStop(0.5, '#10254A');
    g.addColorStop(1, '#08152C');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    const orb = ctx.createRadialGradient(
      width * 0.78,
      height * 0.2,
      20,
      width * 0.78,
      height * 0.2,
      width * 0.75,
    );
    orb.addColorStop(0, 'rgba(59, 130, 246, 0.32)');
    orb.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, width, height);
    accent = '#DFBA74';
    primary = '#F1F5FC';
    secondary = 'rgba(226, 236, 252, 0.90)';
    muted = 'rgba(147, 197, 253, 0.76)';
  }

  const inset = template === 'modern-editorial' ? 44 : 36;
  ctx.strokeStyle = isDark ? 'rgba(214, 173, 105, 0.40)' : 'rgba(154, 111, 38, 0.32)';
  ctx.lineWidth = template === 'divine-gold' || template === 'traditional' ? 2 : 1;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  return { accent, primary, secondary, muted, isDark };
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  accent: string,
  muted: string,
) {
  const footerY = height - (height >= 1100 ? 96 : 68);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '600 20px "Playfair Display", Georgia, serif';
  ctx.fillText('Sarathi', width / 2, footerY);
  ctx.fillStyle = muted;
  ctx.font = '400 14px Inter, sans-serif';
  ctx.fillText('gitascroll.amplify.app  ·  Living by the Gita', width / 2, footerY + 24);
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not render video slide.');
  return new Uint8Array(await blob.arrayBuffer());
}

async function renderVerseSlidePng(params: {
  verse: VerseData;
  template: VideoTemplateId;
  width: number;
  height: number;
  mode: 'shloka' | 'explanation' | 'unified';
  langMode: ReelLangMode;
}): Promise<Uint8Array> {
  const { verse, template, width, height, mode, langMode } = params;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const { accent, primary, secondary, muted } = drawTemplateBackground(ctx, width, height, template);
  const padX = template === 'modern-editorial' ? 76 : 68;
  const contentW = width - padX * 2;
  const alignLeft = template === 'modern-editorial';
  const anchorX = alignLeft ? padX : width / 2;
  ctx.textAlign = alignLeft ? 'left' : 'center';

  const topY = height >= 1100 ? 140 : 96;
  ctx.fillStyle = accent;
  ctx.font = `600 ${Math.round(width * 0.024)}px Inter, sans-serif`;
  ctx.fillText(
    `BHAGAVAD GITA  ·  CH ${verse.chapterNumber}  ·  VERSE ${verse.verseNumber}`,
    anchorX,
    topY,
  );
  ctx.fillRect(alignLeft ? anchorX : width / 2 - 28, topY + 18, 56, 2);

  const availTop = topY + (height >= 1100 ? 80 : 54);
  const availBottom = height - (height >= 1100 ? 160 : 120);
  const maxH = availBottom - availTop;

  const targetLang = langMode === 'sa-hi' ? 'hi' : 'en';
  const translation =
    verse.translations.find((t) => t.language === targetLang && t.isDefault)?.text ||
    verse.translations.find((t) => t.language === targetLang)?.text ||
    verse.translations[0]?.text ||
    '';
  const rawMeaning =
    verse.explanations.find((e) => e.language === targetLang)?.meaning?.trim() || '';
  const meaning =
    rawMeaning && rawMeaning.toLowerCase() !== translation.trim().toLowerCase()
      ? rawMeaning.slice(0, 260)
      : '';

  if (mode === 'shloka' || mode === 'unified') {
    let sSize = height >= 1100 ? 38 : 30;
    let tSize = height >= 1100 ? 22 : 18;
    let sLines: string[] = [];
    let tLines: string[] = [];
    let totalH = 0;

    for (let i = 0; i < 8; i++) {
      ctx.font = `600 ${sSize}px "Noto Serif Devanagari", Georgia, serif`;
      sLines = wrapText(ctx, verse.sanskrit, contentW);
      if (mode === 'unified' && translation) {
        ctx.font =
          targetLang === 'hi'
            ? `400 ${tSize}px "Noto Sans Devanagari", sans-serif`
            : `400 ${tSize}px "Playfair Display", Georgia, serif`;
        tLines = wrapText(ctx, translation, contentW);
      }
      totalH = sLines.length * sSize * 1.65 + (tLines.length ? 44 + tLines.length * tSize * 1.5 : 0);
      if (totalH <= maxH || sSize <= 18) break;
      sSize = Math.max(18, Math.round(sSize * 0.88));
      tSize = Math.max(14, Math.round(tSize * 0.88));
    }

    let y = availTop + Math.max(0, (maxH - totalH) / 2) + sSize * 0.8;
    ctx.fillStyle = primary;
    ctx.font = `600 ${sSize}px "Noto Serif Devanagari", Georgia, serif`;
    for (const line of sLines) {
      ctx.fillText(line, anchorX, y);
      y += sSize * 1.65;
    }

    if (tLines.length > 0) {
      y += 22;
      ctx.fillStyle = accent;
      ctx.fillRect(alignLeft ? anchorX : width / 2 - 22, y - 10, 44, 1.5);
      y += 24;
      ctx.fillStyle = secondary;
      ctx.font =
        targetLang === 'hi'
          ? `400 ${tSize}px "Noto Sans Devanagari", sans-serif`
          : `400 ${tSize}px "Playfair Display", Georgia, serif`;
      for (const line of tLines) {
        ctx.fillText(line, anchorX, y);
        y += tSize * 1.5;
      }
    } else if (verse.transliteration) {
      y += 24;
      ctx.fillStyle = muted;
      ctx.font = `400 ${height >= 1100 ? 17 : 14}px Inter, sans-serif`;
      const trLines = wrapText(ctx, verse.transliteration, contentW).slice(0, 3);
      for (const line of trLines) {
        ctx.fillText(line, anchorX, y);
        y += (height >= 1100 ? 17 : 14) * 1.5;
      }
    }
  } else {
    // Slide 2: Translation + Explanation card
    let tSize = height >= 1100 ? 27 : 22;
    let mSize = height >= 1100 ? 20 : 16;
    let tLines: string[] = [];
    let mLines: string[] = [];
    let totalH = 0;

    for (let i = 0; i < 8; i++) {
      ctx.font =
        targetLang === 'hi'
          ? `600 ${tSize}px "Noto Sans Devanagari", sans-serif`
          : `600 ${tSize}px "Playfair Display", Georgia, serif`;
      tLines = wrapText(ctx, translation, contentW);
      if (meaning) {
        ctx.font =
          targetLang === 'hi'
            ? `400 ${mSize}px "Noto Sans Devanagari", sans-serif`
            : `400 ${mSize}px Inter, sans-serif`;
        mLines = wrapText(ctx, meaning, contentW);
      }
      totalH =
        28 +
        tLines.length * tSize * 1.52 +
        (mLines.length ? 46 + mLines.length * mSize * 1.55 : 0);
      if (totalH <= maxH || tSize <= 16) break;
      tSize = Math.max(16, Math.round(tSize * 0.88));
      mSize = Math.max(13, Math.round(mSize * 0.88));
    }

    let y = availTop + Math.max(0, (maxH - totalH) / 2) + 20;
    ctx.fillStyle = accent;
    ctx.font = `600 ${height >= 1100 ? 14 : 12}px Inter, sans-serif`;
    ctx.fillText(targetLang === 'hi' ? 'अर्थ' : 'MEANING', anchorX, y);
    y += 30;

    ctx.fillStyle = primary;
    ctx.font =
      targetLang === 'hi'
        ? `600 ${tSize}px "Noto Sans Devanagari", sans-serif`
        : `600 ${tSize}px "Playfair Display", Georgia, serif`;
    for (const line of tLines) {
      ctx.fillText(line, anchorX, y);
      y += tSize * 1.52;
    }

    if (mLines.length > 0) {
      y += 20;
      ctx.fillStyle = accent;
      ctx.fillRect(alignLeft ? anchorX : width / 2 - 22, y - 10, 44, 1.5);
      y += 24;
      ctx.fillStyle = secondary;
      ctx.font =
        targetLang === 'hi'
          ? `400 ${mSize}px "Noto Sans Devanagari", sans-serif`
          : `400 ${mSize}px Inter, sans-serif`;
      for (const line of mLines) {
        ctx.fillText(line, anchorX, y);
        y += mSize * 1.55;
      }
    }
  }

  drawFooter(ctx, width, height, accent, muted);
  return canvasToPngBytes(canvas);
}

/**
 * Generates an Instagram-ready H.264/AAC MP4 Reel or Feed Post video combining
 * Sarathi's recitation audio with synced Sanskrit & Explanation slides.
 */
export async function generateVerseReelMp4(
  opts: GenerateVerseReelOptions,
): Promise<GeneratedVerseReel> {
  const { verse, template, format, langMode, voiceName, onStatus } = opts;
  const { width, height } = REEL_FORMAT_META[format];

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  onStatus?.('Generating recitation audio…');
  const script = buildRecitationScript(verse, langMode);
  const segments = buildRecitationSegments(verse, langMode);
  const ttsRes = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: script,
      segments,
      audioLanguage: langMode,
      voiceName,
      verseKey: `${verse.chapterNumber}:${verse.verseNumber}`,
    }),
  });

  if (!ttsRes.ok) {
    let errMsg = 'Unable to prepare recitation audio right now.';
    try {
      const data = (await ttsRes.json()) as { error?: string };
      if (data.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const wavBytes = new Uint8Array(await ttsRes.arrayBuffer());
  const durationSec = getWavDurationSeconds(wavBytes);
  const timeline = splitReelTimeline(durationSec, langMode);

  onStatus?.('Rendering verse & explanation slides…');
  const slide1Bytes = await renderVerseSlidePng({
    verse,
    template,
    width,
    height,
    mode: timeline.slide2Sec > 0 ? 'shloka' : 'unified',
    langMode,
  });

  const slide2Bytes =
    timeline.slide2Sec > 0
      ? await renderVerseSlidePng({
          verse,
          template,
          width,
          height,
          mode: 'explanation',
          langMode,
        })
      : null;

  const ffmpeg = await getLoadedFfmpeg(onStatus);
  onStatus?.('Creating HD Instagram MP4…');

  const slide1File = 'slide1.png';
  const slide2File = 'slide2.png';
  const audioFile = 'audio.wav';
  const outputFile = 'output.mp4';

  try {
    await ffmpeg.writeFile(slide1File, slide1Bytes);
    await ffmpeg.writeFile(audioFile, wavBytes);
    if (slide2Bytes) {
      await ffmpeg.writeFile(slide2File, slide2Bytes);
    }

    const args = buildFfmpegReelArgs({
      slide1Sec: timeline.slide1Sec,
      slide2Sec: timeline.slide2Sec,
      fadeSec: timeline.fadeSec,
      slide1File,
      slide2File,
      audioFile,
      outputFile,
    });

    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error('Video encoding did not complete. Please try again.');
    }

    const mp4Data = await ffmpeg.readFile(outputFile);
    const mp4Bytes =
      typeof mp4Data === 'string'
        ? new TextEncoder().encode(mp4Data)
        : new Uint8Array(mp4Data);
    const blob = new Blob([mp4Bytes], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);

    return {
      blob,
      url,
      fileName: `Sarathi-${verse.chapterNumber}.${verse.verseNumber}-${format}.mp4`,
      durationSec,
      width,
      height,
    };
  } finally {
    await Promise.allSettled([
      ffmpeg.deleteFile(slide1File),
      ffmpeg.deleteFile(slide2File),
      ffmpeg.deleteFile(audioFile),
      ffmpeg.deleteFile(outputFile),
    ]);
  }
}
