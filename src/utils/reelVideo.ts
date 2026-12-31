// src/utils/reelVideo.ts
// Pure helpers for Instagram Reel & Post MP4 generation (caption, timeline split, WAV duration, FFmpeg args).
import type { VerseData } from '../types/gita.ts';

export type ReelFormat = 'reel' | 'post' | 'square';
export type ReelLangMode = 'sa-en' | 'sa-hi' | 'sa';

export interface ReelFormatMeta {
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  tag: string;
  aspect: string;
}

/**
 * 720p HD dimensions satisfy Instagram Reels/Feed specs while encoding 2.5x faster
 * and staying well inside mobile browser WASM memory limits.
 */
export const REEL_FORMAT_META: Record<ReelFormat, ReelFormatMeta> = {
  reel: {
    label: 'Instagram Reel',
    shortLabel: 'Reel 9:16',
    width: 720,
    height: 1280,
    tag: '720 × 1280 · H.264 MP4',
    aspect: '9:16',
  },
  post: {
    label: 'Instagram Post',
    shortLabel: 'Post 4:5',
    width: 720,
    height: 900,
    tag: '720 × 900 · H.264 MP4',
    aspect: '4:5',
  },
  square: {
    label: 'Square Post',
    shortLabel: 'Square 1:1',
    width: 720,
    height: 720,
    tag: '720 × 720 · H.264 MP4',
    aspect: '1:1',
  },
};

/**
 * Reads exact audio duration (in seconds) from a standard RIFF/WAVE header.
 * Falls back to a safe 12-second estimate if the header is missing or malformed.
 */
export function getWavDurationSeconds(wavBytes: Uint8Array): number {
  if (wavBytes.byteLength < 44) return 12;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  const riff = String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]);
  const wave = String.fromCharCode(wavBytes[8], wavBytes[9], wavBytes[10], wavBytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') return 12;

  const byteRate = view.getUint32(28, true);
  if (!byteRate) return 12;

  // Walk chunks to locate the actual 'data' chunk size accurately
  let offset = 12;
  while (offset + 8 <= wavBytes.byteLength) {
    const id = String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3],
    );
    const size = view.getUint32(offset + 4, true);
    if (id === 'data') {
      const dur = size / byteRate;
      return dur > 0.5 ? Number(dur.toFixed(2)) : 12;
    }
    offset += 8 + size + (size % 2);
  }

  const fallbackBytes = Math.max(0, wavBytes.byteLength - 44);
  const fallbackDur = fallbackBytes / byteRate;
  return fallbackDur > 0.5 ? Number(fallbackDur.toFixed(2)) : 12;
}

/**
 * Splits a verse Reel's timeline between Slide 1 (Sanskrit Shloka) and Slide 2
 * (Translation & Explanation). Bilingual modes allocate ~42% to Sanskrit chanting
 * and ~58% to the spoken translation/explanation; Sanskrit-only shows a single unified slide.
 */
export function splitReelTimeline(
  totalDurationSec: number,
  langMode: ReelLangMode,
): { totalSec: number; slide1Sec: number; slide2Sec: number; fadeSec: number } {
  const safeTotal = Math.max(4, Math.min(89, Number(totalDurationSec.toFixed(2))));
  if (langMode === 'sa' || safeTotal < 8) {
    return {
      totalSec: safeTotal,
      slide1Sec: safeTotal,
      slide2Sec: 0,
      fadeSec: 0,
    };
  }

  const fadeSec = 0.6;
  const rawSlide1 = Math.round(safeTotal * 0.42 * 10) / 10;
  const slide1Sec = Math.max(3.5, Math.min(safeTotal - 3.5, rawSlide1));
  const slide2Sec = Number((safeTotal - slide1Sec + fadeSec).toFixed(2));
  return {
    totalSec: safeTotal,
    slide1Sec: Number(slide1Sec.toFixed(2)),
    slide2Sec,
    fadeSec,
  };
}

/**
 * Builds a clean, Instagram-ready caption containing the Sanskrit shloka, translation,
 * concise explanation, verified verse reference, Sarathi link, and tasteful hashtags.
 */
export function buildInstagramCaption(
  verse: Pick<VerseData, 'chapterNumber' | 'verseNumber' | 'sanskrit' | 'translations' | 'explanations'>,
  langMode: ReelLangMode,
  shareUrl: string,
): string {
  const targetLang = langMode === 'sa-hi' ? 'hi' : 'en';
  const translation =
    verse.translations.find((t) => t.language === targetLang && t.isDefault)?.text ||
    verse.translations.find((t) => t.language === targetLang)?.text ||
    verse.translations[0]?.text ||
    '';
  const explanation = verse.explanations.find((e) => e.language === targetLang)?.meaning?.trim() || '';

  const parts = [
    verse.sanskrit.trim(),
    translation ? `\n"${translation.trim()}"` : '',
    explanation && explanation.toLowerCase() !== translation.trim().toLowerCase()
      ? `\n${explanation}`
      : '',
    `\n— Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}`,
    `Listen & reflect daily on Sarathi: ${shareUrl}`,
    '\n#BhagavadGita #KrishnaWisdom #DailyGita #Sarathi #SanatanaDharma #AncientWisdom #InnerPeace',
  ];

  return parts.filter(Boolean).join('\n');
}

/**
 * Builds deterministic FFmpeg arguments that produce an Instagram-compatible MP4:
 * H.264 (yuv420p), 24 fps, AAC stereo 44.1 kHz 128 kbps, faststart metadata.
 */
export function buildFfmpegReelArgs(opts: {
  slide1Sec: number;
  slide2Sec: number;
  fadeSec: number;
  slide1File?: string;
  slide2File?: string;
  audioFile?: string;
  outputFile?: string;
}): string[] {
  const slide1File = opts.slide1File ?? 'slide1.png';
  const slide2File = opts.slide2File ?? 'slide2.png';
  const audioFile = opts.audioFile ?? 'audio.wav';
  const outputFile = opts.outputFile ?? 'output.mp4';

  const hasTwoSlides = opts.slide2Sec > 0 && opts.fadeSec > 0;
  const commonOutput = [
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-tune',
    'stillimage',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '24',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    '-shortest',
    '-y',
    outputFile,
  ];

  if (!hasTwoSlides) {
    return [
      '-loop',
      '1',
      '-t',
      String(opts.slide1Sec + 0.5),
      '-i',
      slide1File,
      '-i',
      audioFile,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      ...commonOutput,
    ];
  }

  const offset = Math.max(0.5, Number((opts.slide1Sec - opts.fadeSec).toFixed(2)));
  return [
    '-loop',
    '1',
    '-t',
    String(opts.slide1Sec),
    '-i',
    slide1File,
    '-loop',
    '1',
    '-t',
    String(opts.slide2Sec + 0.5),
    '-i',
    slide2File,
    '-i',
    audioFile,
    '-filter_complex',
    `[0:v]format=yuv420p[v0];[1:v]format=yuv420p[v1];[v0][v1]xfade=transition=fade:duration=${opts.fadeSec}:offset=${offset}[v]`,
    '-map',
    '[v]',
    '-map',
    '2:a:0',
    ...commonOutput,
  ];
}
