// src/lib/audio.ts
// Low-latency streaming neural audio player powered by Gemini 3.8 TTS (/api/tts/stream)
// with Web Audio API gapless PCM16 scheduling, shared in-flight stream joining,
// and silent background preloading for instant playback & continuous auto-scroll.

import type { AudioLanguage, AudioVoiceName } from '../types/gita.ts';
import type { RecitationSegment } from '../utils/audioScript.ts';
import { decodePcm16Chunk, TTS_SAMPLE_RATE } from '../utils/audioStream.ts';

export interface NaturalAudioOptions {
  text: string;
  segments?: RecitationSegment[];
  audioLanguage: AudioLanguage;
  voiceName: AudioVoiceName;
  verseKey?: string;
  onLoading?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}

export interface PreloadAudioOptions {
  text: string;
  segments?: RecitationSegment[];
  audioLanguage: AudioLanguage;
  voiceName: AudioVoiceName;
  verseKey?: string;
}

type StreamListener = (chunk: Uint8Array | null, error?: string) => void;

interface ActiveStreamEntry {
  chunks: Uint8Array[];
  done: boolean;
  error?: string;
  listeners: Set<StreamListener>;
  abort: AbortController;
}

const MAX_CLIENT_CACHE = 45;
const pcmCache = new Map<string, Uint8Array>();
const activeStreams = new Map<string, ActiveStreamEntry>();

let sharedAudioCtx: AudioContext | null = null;
let activeSources: AudioBufferSourceNode[] = [];
let activeStreamUnsub: (() => void) | null = null;
let activePlayToken = 0;
let quotaCooldownUntil = 0;

function makeCacheKey(opts: PreloadAudioOptions): string {
  return `v5:${opts.verseKey || opts.text.slice(0, 64)}:${opts.audioLanguage}:${opts.voiceName}`;
}

function putClientCache(key: string, fullPcm: Uint8Array): void {
  if (pcmCache.size >= MAX_CLIENT_CACHE) {
    const oldest = pcmCache.keys().next().value;
    if (oldest) pcmCache.delete(oldest);
  }
  pcmCache.set(key, fullPcm);
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function ensureAudioContext(): AudioContext {
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

/**
 * Starts or joins a streaming fetch to /api/tts/stream for a given verse+language+voice.
 * Multiple callers (e.g. background preload + immediate user tap) share the exact same stream.
 */
function ensureStream(opts: PreloadAudioOptions): ActiveStreamEntry {
  const key = makeCacheKey(opts);
  const existing = activeStreams.get(key);
  if (existing) return existing;

  const abort = new AbortController();
  const entry: ActiveStreamEntry = {
    chunks: [],
    done: false,
    listeners: new Set(),
    abort,
  };
  activeStreams.set(key, entry);

  void (async () => {
    try {
      const res = await fetch('/api/tts/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: opts.text,
          segments: opts.segments,
          audioLanguage: opts.audioLanguage,
          voiceName: opts.voiceName,
          verseKey: opts.verseKey,
        }),
        signal: abort.signal,
      });

      if (!res.ok) {
        let errMsg = 'Unable to stream natural audio right now.';
        try {
          const data = await res.json();
          if (typeof data?.error === 'string') errMsg = data.error;
          if (res.status === 429 || data?.code === 'QUOTA_EXHAUSTED') {
            quotaCooldownUntil = Date.now() + 60_000;
          }
        } catch {
          if (res.status === 429) {
            quotaCooldownUntil = Date.now() + 60_000;
          }
        }
        entry.done = true;
        entry.error = errMsg;
        for (const fn of entry.listeners) fn(null, errMsg);
        entry.listeners.clear();
        activeStreams.delete(key);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const buf = new Uint8Array(await res.arrayBuffer());
        if (buf.byteLength > 0) {
          entry.chunks.push(buf);
          for (const fn of entry.listeners) fn(buf);
        }
        entry.done = true;
        if (buf.byteLength > 0) putClientCache(key, buf);
        for (const fn of entry.listeners) fn(null);
        entry.listeners.clear();
        activeStreams.delete(key);
        return;
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          entry.chunks.push(value);
          for (const fn of entry.listeners) fn(value);
        }
      }

      entry.done = true;
      const fullPcm = concatChunks(entry.chunks);
      if (fullPcm.byteLength > 0) {
        putClientCache(key, fullPcm);
      }
      for (const fn of entry.listeners) fn(null);
      entry.listeners.clear();
      activeStreams.delete(key);
    } catch (err) {
      entry.done = true;
      if ((err as Error)?.name !== 'AbortError') {
        const msg = 'Network interruption while streaming audio recitation.';
        entry.error = msg;
        for (const fn of entry.listeners) fn(null, msg);
      }
      entry.listeners.clear();
      activeStreams.delete(key);
    }
  })();

  return entry;
}

/**
 * Silently preloads the next verse's audio when Auto-Scroll is actively playing,
 * pausing automatically if the server reports a quota cooldown.
 */
export function preloadVerseRecitation(opts: PreloadAudioOptions): void {
  if (!opts.text.trim()) return;
  if (Date.now() < quotaCooldownUntil) return;
  const key = makeCacheKey(opts);
  if (pcmCache.has(key) || activeStreams.has(key)) return;
  ensureStream(opts);
}

export function isVerseAudioCached(opts: PreloadAudioOptions): boolean {
  return pcmCache.has(makeCacheKey(opts));
}

export function stopRecitation(): void {
  activePlayToken++;
  if (activeStreamUnsub) {
    activeStreamUnsub();
    activeStreamUnsub = null;
  }
  for (const src of activeSources) {
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
    } catch {
      // already stopped
    }
  }
  activeSources = [];
}

/**
 * Plays natural neural recitation audio immediately:
 * - 0ms start if already cached or partially preloaded
 * - Progressive first-chunk playback via Web Audio API if streaming fresh
 */
export async function playVerseRecitation(opts: NaturalAudioOptions): Promise<boolean> {
  stopRecitation();
  const playToken = activePlayToken;
  const ctx = ensureAudioContext();

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    if (playToken === activePlayToken) {
      opts.onError?.('Playback was blocked by browser autoplay settings. Tap again to listen.');
    }
    return false;
  }

  if (playToken !== activePlayToken) return false;

  const key = makeCacheKey(opts);
  let carryByte: Uint8Array | null = null;
  let nextPlayTime = ctx.currentTime + 0.025;
  let started = false;
  let streamFinished = false;
  let scheduledCount = 0;
  let endedCount = 0;

  const finishIfDone = () => {
    if (playToken !== activePlayToken) return;
    if (streamFinished && endedCount >= scheduledCount) {
      activeSources = [];
      opts.onEnd?.();
    }
  };

  const scheduleChunk = (rawBytes: Uint8Array) => {
    if (playToken !== activePlayToken || rawBytes.byteLength === 0) return;
    const { samples, nextCarry } = decodePcm16Chunk(rawBytes, carryByte);
    carryByte = nextCarry;
    if (samples.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.015, nextPlayTime);
    source.start(startAt);
    nextPlayTime = startAt + audioBuffer.duration;
    scheduledCount++;
    activeSources.push(source);

    if (!started) {
      started = true;
      opts.onStart?.();
    }

    source.onended = () => {
      endedCount++;
      activeSources = activeSources.filter((s) => s !== source);
      finishIfDone();
    };
  };

  // Fast path 1: Full PCM already in client cache (0ms start)
  const cachedPcm = pcmCache.get(key);
  if (cachedPcm) {
    // Refresh LRU
    pcmCache.delete(key);
    pcmCache.set(key, cachedPcm);
    scheduleChunk(cachedPcm);
    streamFinished = true;
    finishIfDone();
    return true;
  }

  // Fast path 2: Stream live (or join an in-flight background preload immediately!)
  const entry = ensureStream(opts);

  if (entry.chunks.length === 0 && !entry.done) {
    opts.onLoading?.();
  }

  // Immediately schedule any chunks already buffered by background preload
  for (const bufferedChunk of entry.chunks) {
    scheduleChunk(bufferedChunk);
  }

  if (entry.done) {
    if (entry.error) {
      opts.onError?.(entry.error);
      return false;
    }
    streamFinished = true;
    finishIfDone();
    return started;
  }

  // Subscribe to remaining streaming chunks as they arrive from Gemini 3.8 TTS
  return new Promise<boolean>((resolve) => {
    let resolved = false;
    const listener: StreamListener = (chunk, err) => {
      if (playToken !== activePlayToken) {
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
        return;
      }

      if (err) {
        activeStreamUnsub = null;
        if (!started) {
          opts.onError?.(err);
        } else {
          streamFinished = true;
          finishIfDone();
        }
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
        return;
      }

      if (chunk) {
        scheduleChunk(chunk);
        if (!resolved && started) {
          resolved = true;
          resolve(true);
        }
      } else {
        // Stream completed
        activeStreamUnsub = null;
        streamFinished = true;
        if (!started) {
          opts.onError?.('Unable to stream natural audio right now.');
        } else {
          finishIfDone();
        }
        if (!resolved) {
          resolved = true;
          resolve(started);
        }
      }
    };

    entry.listeners.add(listener);
    activeStreamUnsub = () => {
      entry.listeners.delete(listener);
    };
  });
}
