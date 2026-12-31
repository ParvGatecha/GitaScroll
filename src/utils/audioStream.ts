// src/utils/audioStream.ts
// Pure PCM16 / WAV helpers for streaming Gemini 3.8 TTS audio (24kHz mono 16-bit LE).

export const TTS_SAMPLE_RATE = 24000;
export const TTS_CHANNELS = 1;
export const TTS_BITS_PER_SAMPLE = 16;

/**
 * Converts a raw little-endian 16-bit PCM byte chunk into normalized Float32 samples [-1, 1],
 * carrying over a trailing single byte if the chunk ends on an odd byte boundary.
 */
export function decodePcm16Chunk(
  chunk: Uint8Array,
  carryByte: Uint8Array | null = null,
): { samples: Float32Array; nextCarry: Uint8Array | null } {
  let bytes: Uint8Array;
  if (carryByte && carryByte.length > 0) {
    bytes = new Uint8Array(carryByte.length + chunk.length);
    bytes.set(carryByte, 0);
    bytes.set(chunk, carryByte.length);
  } else {
    bytes = chunk;
  }

  const usableByteLength = bytes.length - (bytes.length % 2);
  const nextCarry = bytes.length % 2 === 1 ? bytes.slice(usableByteLength) : null;
  const sampleCount = usableByteLength / 2;
  const samples = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, usableByteLength);

  for (let i = 0; i < sampleCount; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }

  return { samples, nextCarry };
}

/**
 * Wraps headerless 24kHz mono 16-bit LE PCM bytes in a standard 44-byte RIFF/WAVE header.
 */
export function wrapPcm16AsWav(
  pcmBytes: Uint8Array,
  sampleRate = TTS_SAMPLE_RATE,
  channels = TTS_CHANNELS,
  bitsPerSample = TTS_BITS_PER_SAMPLE,
): Uint8Array {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const wav = new Uint8Array(44 + dataSize);
  const view = new DataView(wav.buffer);

  // "RIFF"
  wav[0] = 0x52;
  wav[1] = 0x49;
  wav[2] = 0x46;
  wav[3] = 0x46;
  view.setUint32(4, 36 + dataSize, true);
  // "WAVE"
  wav[8] = 0x57;
  wav[9] = 0x41;
  wav[10] = 0x56;
  wav[11] = 0x45;
  // "fmt "
  wav[12] = 0x66;
  wav[13] = 0x6d;
  wav[14] = 0x74;
  wav[15] = 0x20;
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // "data"
  wav[36] = 0x64;
  wav[37] = 0x61;
  wav[38] = 0x74;
  wav[39] = 0x61;
  view.setUint32(40, dataSize, true);
  wav.set(pcmBytes, 44);

  return wav;
}

/**
 * Creates a clean silent 16-bit LE PCM buffer of exact duration (always even byte length)
 * for inserting a natural breath pause between chanted shloka and spoken explanation.
 */
export function createSilencePcm16(
  durationMs: number,
  sampleRate = TTS_SAMPLE_RATE,
): Uint8Array {
  const clampedMs = Math.max(0, durationMs);
  const sampleCount = Math.round((sampleRate * clampedMs) / 1000);
  return new Uint8Array(sampleCount * 2);
}

export interface SilenceTrimOptions {
  /** Absolute Int16 amplitude threshold considered silence (default 220 ≈ -43.5 dBFS). */
  threshold?: number;
  /** Quiet cushion kept on each trimmed edge in milliseconds (default 60ms). */
  keepMs?: number;
  sampleRate?: number;
}

/**
 * Trims excessive leading and trailing dead silence from a 16-bit LE mono PCM buffer
 * without altering speech samples or shifting pitch. Always returns an even byte length.
 */
export function trimSilencePcm16(
  pcmBytes: Uint8Array,
  options: SilenceTrimOptions = {},
): Uint8Array {
  const threshold = options.threshold ?? 220;
  const keepMs = Math.max(0, options.keepMs ?? 60);
  const sampleRate = options.sampleRate ?? TTS_SAMPLE_RATE;

  const usableBytes = pcmBytes.byteLength - (pcmBytes.byteLength % 2);
  const sampleCount = usableBytes / 2;
  if (sampleCount === 0) return new Uint8Array(0);

  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, usableBytes);
  let firstActive = -1;
  let lastActive = -1;

  for (let i = 0; i < sampleCount; i++) {
    const sample = view.getInt16(i * 2, true);
    if (Math.abs(sample) > threshold) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }

  if (firstActive === -1) return new Uint8Array(0);

  const keepSamples = Math.round((sampleRate * keepMs) / 1000);
  const startSample = Math.max(0, firstActive - keepSamples);
  const endSample = Math.min(sampleCount, lastActive + 1 + keepSamples);

  return pcmBytes.slice(startSample * 2, endSample * 2);
}

export interface SilenceCompactorOptions {
  /** Absolute Int16 amplitude threshold considered silence (default 220 ≈ -43.5 dBFS). */
  threshold?: number;
  /** Maximum quiet cushion kept before the first spoken syllable (default 50ms). */
  leadingKeepMs?: number;
  /** Maximum consecutive silence kept inside/after speech (default 320ms). */
  maxSilenceMs?: number;
  sampleRate?: number;
}

/**
 * Zero-latency streaming PCM16 silence compactor.
 * - Drops excessive leading dead silence before the first spoken syllable.
 * - Clamps long internal/trailing dead pauses without cutting natural breaths or shifting pitch.
 * - Safely preserves odd-byte chunk boundaries and tracks trailing silence duration so callers
 *   never stack redundant inter-segment breath pauses on top of existing trailing silence.
 */
export function createPcmSilenceCompactor(options: SilenceCompactorOptions = {}) {
  const threshold = options.threshold ?? 220;
  const leadingKeepMs = Math.max(0, options.leadingKeepMs ?? 50);
  const maxSilenceMs = Math.max(0, options.maxSilenceMs ?? 320);
  const sampleRate = options.sampleRate ?? TTS_SAMPLE_RATE;

  const leadingKeepSamples = Math.round((sampleRate * leadingKeepMs) / 1000);
  const maxSilenceSamples = Math.round((sampleRate * maxSilenceMs) / 1000);

  let carryByte: number | null = null;
  let seenSpeech = false;
  let silenceRunSamples = 0;
  let emittedTrailingSilenceSamples = 0;

  return {
    push(chunk: Uint8Array): Uint8Array {
      if (chunk.byteLength === 0) return new Uint8Array(0);

      let input: Uint8Array;
      if (carryByte !== null) {
        input = new Uint8Array(chunk.byteLength + 1);
        input[0] = carryByte;
        input.set(chunk, 1);
        carryByte = null;
      } else {
        input = chunk;
      }

      const usableBytes = input.byteLength - (input.byteLength % 2);
      if (input.byteLength % 2 === 1) {
        carryByte = input[usableBytes];
      }

      const sampleCount = usableBytes / 2;
      if (sampleCount === 0) return new Uint8Array(0);

      const inView = new DataView(input.buffer, input.byteOffset, usableBytes);
      const out = new Uint8Array(usableBytes);
      const outView = new DataView(out.buffer);
      let outSamples = 0;

      for (let i = 0; i < sampleCount; i++) {
        const sample = inView.getInt16(i * 2, true);
        if (Math.abs(sample) > threshold) {
          seenSpeech = true;
          silenceRunSamples = 0;
          emittedTrailingSilenceSamples = 0;
          outView.setInt16(outSamples * 2, sample, true);
          outSamples++;
          continue;
        }

        silenceRunSamples++;
        const limit = seenSpeech ? maxSilenceSamples : leadingKeepSamples;
        if (silenceRunSamples <= limit) {
          outView.setInt16(outSamples * 2, sample, true);
          outSamples++;
          emittedTrailingSilenceSamples++;
        }
      }

      return outSamples === sampleCount ? out : out.slice(0, outSamples * 2);
    },

    getTrailingSilenceMs(): number {
      return Math.round((emittedTrailingSilenceSamples * 1000) / sampleRate);
    },
  };
}

/**
 * Pure decision helper for auto-scroll continuous audio playback.
 */
export function getNextAutoScrollIndex(
  currentIndex: number,
  totalVerses: number,
  autoScrollEnabled: boolean,
): number | null {
  if (!autoScrollEnabled) return null;
  if (currentIndex < 0 || currentIndex >= totalVerses - 1) return null;
  return currentIndex + 1;
}
