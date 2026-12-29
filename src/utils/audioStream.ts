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
