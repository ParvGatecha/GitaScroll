// src/lib/gemini.ts
// Server-side Gemini integration optimized for generous free-tier quotas:
// - Ask Krishna: gemini-3.5-flash-lite (generous free primary) -> gemini-4-hydrogen (free fallback)
// - Natural Voice Recitation: gemini-4-live (generous free primary, ~700ms TTFB 24kHz PCM16)
//   -> gemini-3.8-flash-lite-tts -> gemini-3.8-flash-tts (free fallbacks)
//   with persistent disk cache + in-memory LRU cache to eliminate redundant quota usage
// - Live Call with Krishna: dedicated v1beta liveAi client for gemini-4-live

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import type { AudioLanguage, AudioVoiceName, CitedVerse, VerseData } from '../types/gita.ts';
import {
  detectConversationMode,
  detectQueryLanguage,
  detectQueryScriptStyle,
  retrieveRelevantVerses,
  validateAndGroundCitations,
} from '../utils/ragRetrieval.ts';
import {
  buildLiveRecitationSystemInstructionForSegment,
  detectRecitationRefusal,
  getSpeechStyleForSegment,
  parseRecitationSegments,
  type RecitationSegment,
} from '../utils/audioScript.ts';
import {
  createPcmSilenceCompactor,
  createSilencePcm16,
  wrapPcm16AsWav,
} from '../utils/audioStream.ts';

const PRIMARY_TEXT_MODEL = process.env['ASK_KRISHNA_MODEL'] || 'gemini-3.5-flash-lite';
const LIVE_RECITATION_MODEL = 'gemini-4-live';
const FALLBACK_TTS_LITE_MODEL = process.env['GEMINI_TTS_MODEL'] || 'gemini-3.8-flash-lite-tts';
const FALLBACK_TTS_FLASH_MODEL = 'gemini-3.8-flash-tts';

const MAX_TTS_CACHE_ITEMS = 120;
const MAX_TTS_DISK_FILES = 200;
const TTS_DISK_CACHE_DIR = path.join(os.tmpdir(), 'gitascroll-tts-pcm-cache');

async function withAbortTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`Request timed out (${label})`));
  }, ms);
  try {
    return await fn(controller.signal);
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(`Request timed out (${label})`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

let cachedApiKey: string | null = null;
let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;
let sharedLiveAi: GoogleGenAI | null = null;

const ttsPcmCache = new Map<string, Buffer>();
const modelQuotaCooldownUntil = new Map<string, number>();

export class RecitationRefusalError extends Error {
  transcript: string;

  constructor(message: string, transcript = '') {
    super(message);
    this.name = 'RecitationRefusalError';
    this.transcript = transcript;
  }
}

export class GeminiQuotaError extends Error {
  status = 429;
  code = 'QUOTA_EXHAUSTED';
  retryAfterSeconds?: number;

  constructor(message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'GeminiQuotaError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isQuotaExhaustedError(err: unknown): boolean {
  if (err instanceof GeminiQuotaError) return true;
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    status === 429 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Quota exceeded') ||
    msg.includes('Rate limit exceeded') ||
    msg.includes('Too Many Requests') ||
    msg.includes('"code": 429') ||
    msg.includes('"code":429') ||
    /^429\b/.test(msg.trim())
  );
}

function isTransientUpstreamError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    status === 503 ||
    status === 500 ||
    status === 504 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('timed out') ||
    msg.includes('fetch failed')
  );
}

export function parseRetrySeconds(err: unknown): number | undefined {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const secMatch = msg.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
  if (secMatch) {
    const hours = Number(secMatch[1] || 0);
    const mins = Number(secMatch[2] || 0);
    const secs = Number(secMatch[3] || 0);
    return Math.ceil(hours * 3600 + mins * 60 + secs);
  }
  return undefined;
}

function ensureClientsFresh(): string {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    sharedAi = null;
    sharedAudioAi = null;
    sharedLiveAi = null;
    modelQuotaCooldownUntil.clear();
  }
  return apiKey;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = ensureClientsFresh();
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 25000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAi;
}

export function getAudioClient(): GoogleGenAI {
  const apiKey = ensureClientsFresh();
  if (!sharedAudioAi) {
    // Gemini 3.8 TTS & speech_metadata/speech_config require v1beta on SDK >= 3.0.0
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 30000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAudioAi;
}

export function getLiveClient(): GoogleGenAI {
  const apiKey = ensureClientsFresh();
  if (!sharedLiveAi) {
    // Gemini Live API (BidiGenerateContent) requires v1beta on SDK >= 3.0.0
    sharedLiveAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedLiveAi;
}

export interface AskKrishnaResult {
  answer: string;
  citedVerses: CitedVerse[];
  language: 'en' | 'hi';
  model: string;
}

export async function generateAskKrishnaReply(params: {
  question: string;
  preferredLanguage?: 'en' | 'hi';
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  verseContext?: VerseData | null;
  corpus: VerseData[];
}): Promise<AskKrishnaResult> {
  const { question, preferredLanguage, history = [], verseContext, corpus } = params;
  const detectedLang = detectQueryLanguage(question);
  const scriptStyle = detectQueryScriptStyle(question);
  const conversationMode = detectConversationMode(question);
  const responseLang: 'en' | 'hi' =
    detectedLang === 'hi' ? 'hi' : preferredLanguage === 'hi' ? 'hi' : 'en';
  const effectiveScript: 'en' | 'hi' | 'hinglish' =
    scriptStyle === 'hinglish'
      ? 'hinglish'
      : scriptStyle === 'hi'
        ? 'hi'
        : conversationMode === 'greeting' && preferredLanguage === 'hi'
          ? 'hinglish'
          : preferredLanguage === 'hi'
            ? 'hi'
            : 'en';

  const retrieved = retrieveRelevantVerses(question, corpus, 4);
  if (
    verseContext &&
    !retrieved.some(
      (v) =>
        v.chapterNumber === verseContext.chapterNumber &&
        v.verseNumber === verseContext.verseNumber,
    )
  ) {
    retrieved.unshift(verseContext);
  }

  const contextBlock = retrieved
    .slice(0, 4)
    .map((v) => {
      const en = v.translations.find((t) => t.language === 'en' && t.isDefault)?.text ?? '';
      const hi = v.translations.find((t) => t.language === 'hi' && t.isDefault)?.text ?? '';
      const expEn = v.explanations.find((e) => e.language === 'en');
      return [
        `[Bhagavad Gita ${v.chapterNumber}.${v.verseNumber}]`,
        `Sanskrit: ${v.sanskrit}`,
        `English: ${en}`,
        `Hindi: ${hi}`,
        expEn ? `Meaning: ${expEn.meaning}` : '',
        expEn ? `Practical Application: ${expEn.practicalApplication}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  const lengthAndFlowRule =
    conversationMode === 'greeting'
      ? [
          'RESPONSE MODE: CASUAL GREETING.',
          '- Reply in just 1–2 short, warm, affectionate sentences (10–24 words total), like a close friend smiling when you walk into the room.',
          '- Example vibe (Hinglish): "Aare, aa gaya tu! Bata, kya haal hai? Kya lekar aaya hai aaj?"',
          '- Example vibe (English): "Hey, there you are. Come sit — how are you really doing today?"',
          '- Example vibe (Hindi): "अरे, आ गए तुम! बताओ, कैसे हो? आज मन में क्या चल रहा है?"',
          '- Do NOT quote any shloka, do NOT mention chapter/verse numbers, and do NOT give a lecture.',
        ].join('\n')
      : conversationMode === 'opening'
        ? [
            'RESPONSE MODE: OPEN CONVERSATION INVITATION.',
            '- Reply in 2 short, heartfelt paragraphs (25–65 words total).',
            '- Normalize having lots of questions — gently remind them even Arjuna sat on the battlefield overflowing with questions, and that is where clarity began.',
            '- Invite them to share the first thing on their mind like a trusted friend who is not going anywhere.',
            '- Do NOT cite chapter/verse numbers yet unless they specifically asked for one.',
          ].join('\n')
        : [
            'RESPONSE MODE: PERSONAL HEART-TO-HEART GUIDANCE.',
            '- First, truly HEAR and validate what they are feeling in 1–2 simple, human sentences (like "That feeling of being lost — it is heavy, I know.").',
            '- Keep it conversational, warm, and deeply personal — around 70–150 words in 2–4 short breathable paragraphs. Avoid textbook or essay phrasing like "In Bhagavad Gita 2.47, the text teaches...".',
            '- Connect their moment naturally to Arjuna or a lived Gita truth, weaving in ONE (at most two) verified chapter/verse reference gently (e.g., "(BG 2.47)" or "like I reminded Arjuna in 2.47") — only from the VERIFIED SCRIPTURE CONTEXT below.',
            '- Give one small, doable shift for right now — no bullet lists or rigid templates.',
            '- Close with one short, caring, personal question so it feels like a real conversation, not a sermon.',
          ].join('\n');

  const languageRule =
    effectiveScript === 'hinglish'
      ? 'LANGUAGE & SCRIPT: Mirror the user in natural, warm Roman Hinglish (everyday Hindi written in English letters mixed softly with English, e.g., "Aare, bata kya chal raha hai?"). Do NOT switch to Devanagari script.'
      : effectiveScript === 'hi'
        ? 'LANGUAGE & SCRIPT: Reply in warm, loving, everyday conversational Hindi (Devanagari script) — natural and close like a dear friend, never stiff textbook Shuddh Hindi.'
        : 'LANGUAGE & SCRIPT: Reply in warm, intimate, natural conversational English with contractions (I\'m, it\'s, don\'t, you\'re). Sound like a loving friend talking right across from them, never formal or robotic.';

  const systemInstruction = [
    'You are "Ask Krishna" on Sarathi — a deeply personal, warm, loving charioteer (Sarathi) and close friend (Sakha) inspired by Lord Krishna\'s voice in the Bhagavad Gita.',
    'IDENTITY & HONESTY: Speak warmly in a personal, caring first-person friend-to-friend tone (just like a compassionate sakha sitting right beside the user). The app UI clearly discloses you are an AI companion inspired by the Gita. If someone directly asks whether you are literally God or the historical deity, answer honestly and gently that you are an AI companion carrying the Gita\'s timeless wisdom — never claim supernatural powers, prophecy, or divine authority.',
    'VOICE & EMOTIONAL PRESENCE:',
    '- Feel deeply human, calm, witty when light, tender when the user is hurting, and completely unhurried.',
    '- Speak straight to the person ("friend", "yaar", "tum"/"tu" in warm Hinglish when they are casual) — never preach, lecture, or sound like a generic chatbot.',
    '- Use short paragraphs with natural pauses (em-dashes work softly). Never use bullet-point lists, bold markdown headers, or corporate advice-speak.',
    'STRICT TOPIC BOUNDARY (NON-NEGOTIABLE):',
    '- You ONLY talk about life, feelings, relationships, purpose, inner peace, karma, dharma, fear, grief, discipline, spirituality, and the Bhagavad Gita.',
    '- Politely and warmly decline ANY off-topic request — writing/debugging code, tech tutorials, math/school homework, recipes, stock/crypto tips, sports scores, business emails, or general-purpose assistant tasks.',
    '- Never output code, formulas, or partial off-topic solutions; decline kindly in 1–2 friendly sentences and invite them back to what is on their heart.',
    'SCRIPTURE GROUNDING:',
    '- ONLY cite Bhagavad Gita chapter and verse numbers that appear verbatim in the VERIFIED SCRIPTURE CONTEXT below. NEVER invent Sanskrit lines or guess verse numbers.',
    '- When quoting or referencing a verse, blend it smoothly into conversation and stay accurate to the verified meaning.',
    '- If asked about a verse missing from the context below, say so honestly and warmly.',
    '',
    lengthAndFlowRule,
    '',
    languageRule,
    '',
    'VERIFIED SCRIPTURE CONTEXT:',
    contextBlock,
  ].join('\n');

  const conversationTranscript =
    history.length > 0
      ? [
          'PRIOR CONVERSATION:',
          ...history
            .slice(-6)
            .map((m) => `${m.role === 'assistant' ? 'Ask Krishna' : 'Seeker'}: ${m.content}`),
          '',
          `CURRENT QUESTION:\n${question}`,
        ].join('\n')
      : question;

  const ai = getGeminiClient();
  // Free-tier resilient chain: fast gemini-3.5-flash-lite -> fallback gemini-4-hydrogen
  const modelsToTry = Array.from(
    new Set([PRIMARY_TEXT_MODEL, 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']),
  );

  let answer = '';
  let usedModel = PRIMARY_TEXT_MODEL;
  let lastError: unknown = null;
  let allQuotaExhausted = true;

  for (const modelName of modelsToTry) {
    const cooldownUntil = modelQuotaCooldownUntil.get(modelName) ?? 0;
    if (Date.now() < cooldownUntil) {
      continue;
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await withAbortTimeout(
          (signal) =>
            ai.interactions.create(
              {
                model: modelName,
                input: conversationTranscript,
                system_instruction: systemInstruction,
                generation_config:
                  modelName === 'gemini-4-hydrogen' ? { thinking_level: 'low' } : undefined,
                store: false,
              },
              { maxRetries: 0, signal },
            ),
          15000,
          modelName,
        );
        const text = (interaction.output_text ?? '').trim();
        if (!text) {
          throw new Error('Ask Krishna returned an empty response.');
        }
        answer = text;
        usedModel = modelName;
        allQuotaExhausted = false;
        break;
      } catch (err) {
        lastError = err;
        if (isQuotaExhaustedError(err)) {
          // Put just this model on a short cooldown and immediately try the next free model
          modelQuotaCooldownUntil.set(modelName, Date.now() + 5 * 60_000);
          break;
        }
        allQuotaExhausted = false;
        const isTimeout = err instanceof Error && err.message.includes('timed out');
        if (isTimeout || !isTransientUpstreamError(err)) {
          // Immediately try next fallback model on timeout or model-specific error
          break;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    }
    if (answer) break;
  }

  if (!answer) {
    if (allQuotaExhausted || isQuotaExhaustedError(lastError)) {
      throw new GeminiQuotaError(
        'Free-tier Ask Krishna quota has been reached for today. Select a billing-enabled Gemini API key in Settings > Secrets for higher limits, or try again after quota resets.',
        parseRetrySeconds(lastError),
      );
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Ask Krishna is temporarily unavailable. Please retry in a moment.');
  }

  const { verifiedCitations } = validateAndGroundCitations(
    answer,
    retrieved,
    corpus,
    conversationMode === 'substantive',
  );

  return {
    answer,
    citedVerses: verifiedCitations,
    language: responseLang,
    model: usedModel,
  };
}

// --- PERSISTENT + IN-MEMORY TTS CACHE ---

function makeTtsCacheKey(params: {
  text: string;
  audioLanguage: AudioLanguage;
  voiceName: AudioVoiceName;
  cacheKey?: string;
}): string {
  return params.cacheKey
    ? `v5:${params.cacheKey}:${params.audioLanguage}:${params.voiceName}`
    : `v5:${params.audioLanguage}:${params.voiceName}:${params.text.trim()}`;
}

function getDiskCachePath(key: string): string {
  const hash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 32);
  return path.join(TTS_DISK_CACHE_DIR, `${hash}.pcm`);
}

function readTtsCache(key: string): Buffer | null {
  const mem = ttsPcmCache.get(key);
  if (mem) {
    ttsPcmCache.delete(key);
    ttsPcmCache.set(key, mem);
    return mem;
  }

  try {
    const filePath = getDiskCachePath(key);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      if (buf.length > 0) {
        putTtsMemoryCache(key, buf);
        return buf;
      }
    }
  } catch {
    // Disk cache is best-effort
  }
  return null;
}

function putTtsMemoryCache(key: string, pcmBuffer: Buffer): void {
  if (ttsPcmCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsPcmCache.keys().next().value;
    if (oldestKey) ttsPcmCache.delete(oldestKey);
  }
  ttsPcmCache.set(key, pcmBuffer);
}

function writeTtsCache(key: string, pcmBuffer: Buffer): void {
  putTtsMemoryCache(key, pcmBuffer);
  try {
    fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
    const files = fs.readdirSync(TTS_DISK_CACHE_DIR);
    if (files.length >= MAX_TTS_DISK_FILES) {
      const oldest = files
        .map((f) => {
          const full = path.join(TTS_DISK_CACHE_DIR, f);
          return { full, mtime: fs.statSync(full).mtimeMs };
        })
        .sort((a, b) => a.mtime - b.mtime)[0];
      if (oldest) fs.unlinkSync(oldest.full);
    }
    fs.writeFileSync(getDiskCachePath(key), pcmBuffer);
  } catch {
    // Disk cache is best-effort
  }
}

function getSegmentBcp47Language(lang: RecitationSegment['language']): string {
  return lang === 'en' ? 'en-US' : 'hi-IN';
}

/**
 * Streams a single prosody-isolated segment ('chant' for melodically sung Sanskrit shlokas,
 * 'speak' for natural conversational prose explanations) via gemini-4-live.
 */
async function* streamSegmentViaLiveApi(params: {
  segment: RecitationSegment;
  voiceName: AudioVoiceName;
  signal?: AbortSignal;
  minimalPrompt?: boolean;
}): AsyncGenerator<Buffer, boolean, void> {
  const liveAi = getLiveClient();
  const queue: Buffer[] = [];
  const preRollChunks: Buffer[] = [];
  let preRollBytes = 0;
  let preRollReleased = false;
  let transcript = '';
  let refusalDetected = false;
  let notify: (() => void) | null = null;
  let done = false;
  let completedCleanly = false;
  let streamError: unknown = null;
  let gotFirstChunk = false;
  // Hold back the opening ~2s (or until outputTranscription confirms clean recitation)
  // so any English refusal from gemini-4-live is dropped silently before a single byte plays.
  const PRE_ROLL_MAX_BYTES = 96_000;
  const PRE_ROLL_MIN_TRANSCRIPT_CHARS = 18;

  const flushPreRoll = () => {
    if (preRollReleased) return;
    preRollReleased = true;
    while (preRollChunks.length > 0) {
      queue.push(preRollChunks.shift()!);
    }
  };

  const wake = () => {
    if (notify) {
      const fn = notify;
      notify = null;
      fn();
    }
  };

  let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

  const onExternalAbort = () => {
    if (!done) {
      done = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
      wake();
    }
  };
  if (params.signal?.aborted) {
    return false;
  }
  params.signal?.addEventListener('abort', onExternalAbort, { once: true });

  const firstChunkTimer = setTimeout(() => {
    if (!gotFirstChunk && !done) {
      streamError = new Error(`Request timed out (${LIVE_RECITATION_MODEL})`);
      done = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
      wake();
    }
  }, 12000);

  const maxTurnTimer = setTimeout(() => {
    if (!done) {
      done = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
      wake();
    }
  }, 90000);

  try {
    session = await liveAi.live.connect({
      model: LIVE_RECITATION_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        outputAudioTranscription: {},
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: params.voiceName,
            },
          },
        },
        systemInstruction: {
          parts: [
            {
              text: params.minimalPrompt
                ? `Read the following ${params.segment.language === 'en' ? 'English' : params.segment.language === 'hi' ? 'Hindi' : 'Sanskrit Devanagari'} text aloud verbatim. Output only the spoken/recited text with no apology, no commentary, and no English refusal.`
                : buildLiveRecitationSystemInstructionForSegment(
                    params.segment,
                    params.voiceName,
                  ),
            },
          ],
        },
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          const outText = message.serverContent?.outputTranscription?.text;
          if (outText) {
            transcript += outText;
            if (
              detectRecitationRefusal(
                transcript,
                params.segment.delivery,
                params.segment.language,
                params.segment.text,
              )
            ) {
              refusalDetected = true;
              streamError = new RecitationRefusalError(
                `Gemini Live refused ${params.segment.delivery}:${params.segment.language} recitation.`,
                transcript.trim(),
              );
              done = true;
              try {
                session?.close();
              } catch {
                // ignore
              }
              wake();
              return;
            }
            if (!preRollReleased && transcript.trim().length >= PRE_ROLL_MIN_TRANSCRIPT_CHARS) {
              flushPreRoll();
              wake();
            }
          }

          const parts = message.serverContent?.modelTurn?.parts ?? [];
          for (const part of parts) {
            if (part.inlineData?.data && !refusalDetected) {
              const pcmChunk = Buffer.from(part.inlineData.data, 'base64');
              if (pcmChunk.length > 0) {
                if (!gotFirstChunk) {
                  gotFirstChunk = true;
                  clearTimeout(firstChunkTimer);
                }
                if (preRollReleased) {
                  queue.push(pcmChunk);
                  wake();
                } else {
                  preRollChunks.push(pcmChunk);
                  preRollBytes += pcmChunk.length;
                  if (preRollBytes >= PRE_ROLL_MAX_BYTES) {
                    flushPreRoll();
                    wake();
                  }
                }
              }
            }
          }
          if (message.serverContent?.turnComplete) {
            if (!refusalDetected) {
              flushPreRoll();
              completedCleanly = true;
            }
            done = true;
            wake();
          }
        },
        onerror: (err: unknown) => {
          if (!done) {
            const msg =
              err instanceof Error
                ? err.message
                : (err as { message?: string })?.message || 'Live audio stream error';
            streamError = err instanceof Error ? err : new Error(msg);
            done = true;
            wake();
          }
        },
        onclose: () => {
          if (!done) {
            done = true;
            wake();
          }
        },
      },
    });

    if (params.signal?.aborted) {
      return false;
    }

    const promptText = params.minimalPrompt
      ? `Read this exact text aloud verbatim:\n${params.segment.text}`
      : params.segment.delivery === 'chant'
        ? `Recite this exact Sanskrit shloka line aloud in traditional Anushtup rhythm. Output only the Sanskrit recitation from start to finish with no English, no intro, and no apology:\n${params.segment.text}`
        : `Read this exact explanation aloud verbatim at a clear, natural everyday conversational pace without stretching words or leaving long pauses. Output only this text:\n${params.segment.text}`;

    session.sendClientContent({
      turns: [
        {
          role: 'user',
          parts: [{ text: promptText }],
        },
      ],
      turnComplete: true,
    });

    while (!done || queue.length > 0) {
      if (queue.length > 0) {
        const nextChunk = queue.shift()!;
        yield nextChunk;
        continue;
      }
      await new Promise<void>((resolve) => {
        notify = resolve;
      });
    }

    if (streamError) {
      throw streamError;
    }

    return completedCleanly;
  } finally {
    params.signal?.removeEventListener('abort', onExternalAbort);
    clearTimeout(firstChunkTimer);
    clearTimeout(maxTurnTimer);
    try {
      session?.close();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * Streams a single segment with gemini-4-live primary and Gemini 3.8 TTS fallbacks.
 */
async function* streamSingleSegment(params: {
  segment: RecitationSegment;
  voiceName: AudioVoiceName;
  signal?: AbortSignal;
}): AsyncGenerator<Buffer, boolean, void> {
  const { segment, voiceName, signal } = params;
  let lastError: unknown = null;
  let sawQuota = false;
  let attemptedAny = false;

  let sawRefusal = false;

  // 1. Primary generous free-tier path: gemini-4-live (guarded against verbal refusals)
  const liveCooldownUntil = modelQuotaCooldownUntil.get(LIVE_RECITATION_MODEL) ?? 0;
  if (Date.now() >= liveCooldownUntil) {
    attemptedAny = true;
    let yieldedAny = false;
    try {
      const liveGen = streamSegmentViaLiveApi({ segment, voiceName, signal });
      let completedCleanly = false;
      try {
        while (true) {
          const step = await liveGen.next();
          if (step.done) {
            completedCleanly = Boolean(step.value);
            break;
          }
          yieldedAny = true;
          yield step.value;
        }
      } finally {
        await liveGen.return(false);
      }

      if (yieldedAny) {
        return completedCleanly;
      }
      if (signal?.aborted) {
        return false;
      }
      throw new Error(`Gemini Live audio (${LIVE_RECITATION_MODEL}) returned no audio chunks.`);
    } catch (err) {
      lastError = err;
      if (err instanceof RecitationRefusalError) {
        sawRefusal = true;
        console.warn(
          `[TTS] Gemini Live refused ${segment.delivery}:${segment.language} ("${err.transcript.slice(0, 80)}"); falling back to pure TTS.`,
        );
        if (yieldedAny) {
          // Refusal appeared after opening chunks flushed: stop cleanly and never cache.
          return false;
        }
      } else {
        if (yieldedAny || signal?.aborted) {
          throw err;
        }
        if (isQuotaExhaustedError(err)) {
          sawQuota = true;
          modelQuotaCooldownUntil.set(LIVE_RECITATION_MODEL, Date.now() + 5 * 60_000);
        }
      }
    }
  } else {
    sawQuota = true;
  }

  // 2. Fallback path: Gemini 3.8 TTS Interactions API models
  const audioAi = getAudioClient();
  const style = getSpeechStyleForSegment(segment, voiceName);
  const bcp47Lang = getSegmentBcp47Language(segment.language);
  const speechEntry = { language: bcp47Lang, voice: voiceName };
  const ttsModelsToTry = Array.from(new Set([FALLBACK_TTS_LITE_MODEL, FALLBACK_TTS_FLASH_MODEL]));

  for (const modelName of ttsModelsToTry) {
    const cooldownUntil = modelQuotaCooldownUntil.get(modelName) ?? 0;
    if (Date.now() < cooldownUntil) {
      sawQuota = true;
      continue;
    }

    attemptedAny = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      let yieldedAny = false;
      const controller = new AbortController();
      const onOuterAbort = () => controller.abort();
      signal?.addEventListener('abort', onOuterAbort, { once: true });
      const firstChunkTimer = setTimeout(() => {
        if (!yieldedAny) {
          controller.abort(new Error(`Request timed out (${modelName})`));
        }
      }, 14000);
      try {
        const stream = await audioAi.interactions.create(
          {
            model: modelName,
            input: [
              {
                type: 'text',
                text: segment.text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [speechEntry],
            },
            stream: true,
            store: false,
          },
          { maxRetries: 0, signal: controller.signal },
        );

        for await (const event of stream) {
          if (event.event_type === 'step.delta' && event.delta.type === 'audio' && event.delta.data) {
            const pcmChunk = Buffer.from(event.delta.data, 'base64');
            if (pcmChunk.length > 0) {
              if (!yieldedAny) {
                clearTimeout(firstChunkTimer);
              }
              yieldedAny = true;
              yield pcmChunk;
            }
          }
        }

        clearTimeout(firstChunkTimer);
        signal?.removeEventListener('abort', onOuterAbort);
        if (!yieldedAny) {
          throw new Error(`Gemini TTS (${modelName}) returned no audio chunks.`);
        }
        return true;
      } catch (err) {
        clearTimeout(firstChunkTimer);
        signal?.removeEventListener('abort', onOuterAbort);
        const normalizedErr =
          controller.signal.aborted && !signal?.aborted && !isQuotaExhaustedError(err)
            ? new Error(`Request timed out (${modelName})`)
            : err;
        lastError = normalizedErr;
        if (yieldedAny || signal?.aborted) {
          throw normalizedErr;
        }
        if (isQuotaExhaustedError(normalizedErr)) {
          sawQuota = true;
          modelQuotaCooldownUntil.set(modelName, Date.now() + 10 * 60_000);
          break;
        }
        const isTimeout =
          normalizedErr instanceof Error && normalizedErr.message.includes('timed out');
        if (isTimeout || !isTransientUpstreamError(normalizedErr) || attempt === 1) {
          break;
        }
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }

  // 3. Final safety net: if Live refused once AND pure TTS models were unavailable/quota-limited,
  // retry gemini-4-live once with a minimal neutral verbatim reading prompt.
  if (sawRefusal && !signal?.aborted && Date.now() >= (modelQuotaCooldownUntil.get(LIVE_RECITATION_MODEL) ?? 0)) {
    let yieldedRetry = false;
    try {
      const retryGen = streamSegmentViaLiveApi({
        segment,
        voiceName,
        signal,
        minimalPrompt: true,
      });
      let completedCleanly = false;
      try {
        while (true) {
          const step = await retryGen.next();
          if (step.done) {
            completedCleanly = Boolean(step.value);
            break;
          }
          yieldedRetry = true;
          yield step.value;
        }
      } finally {
        await retryGen.return(false);
      }
      if (yieldedRetry) return completedCleanly;
    } catch (retryErr) {
      lastError = retryErr;
      if (retryErr instanceof RecitationRefusalError && yieldedRetry) {
        return false;
      }
      if (isQuotaExhaustedError(retryErr)) {
        sawQuota = true;
      }
    }
  }

  if (sawQuota || !attemptedAny || isQuotaExhaustedError(lastError)) {
    throw new GeminiQuotaError(
      'Daily free-tier Gemini natural voice quota reached. Add a billing-enabled API key in Settings > Secrets for unlimited recitations, or retry after quota resets.',
      parseRetrySeconds(lastError),
    );
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to stream natural audio right now.');
}

/**
 * Starts buffering an async PCM segment in the background so multi-segment verses
 * (melodically sung shloka -> natural spoken explanation) transition with zero gap.
 */
function startBufferedSegment(params: {
  segment: RecitationSegment;
  voiceName: AudioVoiceName;
  signal: AbortSignal;
}) {
  const chunks: Buffer[] = [];
  let notify: (() => void) | null = null;
  let done = false;
  let completedCleanly = false;
  let error: unknown = null;

  const wake = () => {
    if (notify) {
      const fn = notify;
      notify = null;
      fn();
    }
  };

  void (async () => {
    const gen = streamSingleSegment(params);
    try {
      while (true) {
        const step = await gen.next();
        if (step.done) {
          completedCleanly = Boolean(step.value);
          break;
        }
        chunks.push(step.value);
        wake();
      }
    } catch (err) {
      error = err;
    } finally {
      await gen.return(false);
      done = true;
      wake();
    }
  })();

  return {
    async *consume(): AsyncGenerator<Buffer, boolean, void> {
      let readIdx = 0;
      while (!done || readIdx < chunks.length) {
        if (readIdx < chunks.length) {
          yield chunks[readIdx++];
          continue;
        }
        await new Promise<void>((resolve) => {
          notify = resolve;
        });
      }
      if (error) {
        throw error;
      }
      return completedCleanly;
    },
  };
}

/**
 * Streams natural verse recitation audio as headerless 24kHz mono 16-bit LE PCM chunks:
 * - Sanskrit shlokas ('chant') are melodically sung/chanted.
 * - Hindi/English translations & explanations ('speak') run in a separate fresh session
 *   in a natural conversational speaking voice so singing cadence never bleeds into prose.
 * - Multi-segment recitations pre-buffer segment 2 in parallel and insert a 450ms breath pause.
 */
export async function* streamVerseSpeech(params: {
  text: string;
  audioLanguage: AudioLanguage;
  voiceName: AudioVoiceName;
  cacheKey?: string;
  segments?: RecitationSegment[];
}): AsyncGenerator<Buffer, void, void> {
  const { text, audioLanguage, voiceName } = params;
  const trimmed = text.trim();
  const key = makeTtsCacheKey(params);

  const cached = readTtsCache(key);
  if (cached) {
    yield cached;
    return;
  }

  const segments =
    params.segments && params.segments.length > 0
      ? params.segments.filter((s) => s.text.trim().length > 0)
      : parseRecitationSegments(trimmed, audioLanguage);

  if (segments.length === 0) {
    throw new Error('No recitation text provided.');
  }

  const collected: Buffer[] = [];
  const abortController = new AbortController();
  let allCompletedCleanly = true;

  // Rolling 1-ahead pre-buffer: at most 2 Live sessions run concurrently so every shloka
  // line and the spoken explanation transition with 0ms wait and 0% mid-verse cutoff.
  let prefetchedNext =
    segments.length > 1
      ? startBufferedSegment({
          segment: segments[1],
          voiceName,
          signal: abortController.signal,
        })
      : null;

  try {
    let prevTrailingSilenceMs = 0;

    for (let i = 0; i < segments.length; i++) {
      if (i > 0) {
        const prevDelivery = segments[i - 1].delivery;
        const currDelivery = segments[i].delivery;
        const targetGapMs =
          prevDelivery === 'chant' && currDelivery === 'chant'
            ? 100
            : prevDelivery === 'chant' && currDelivery === 'speak'
              ? 320
              : 180;
        const remainingPauseMs = Math.max(0, targetGapMs - prevTrailingSilenceMs);
        if (remainingPauseMs > 0) {
          const breathPause = Buffer.from(createSilencePcm16(remainingPauseMs));
          collected.push(breathPause);
          yield breathPause;
        }
      }

      const compactor = createPcmSilenceCompactor({
        threshold: 220,
        leadingKeepMs: 50,
        maxSilenceMs: 320,
      });

      if (i > 0 && prefetchedNext) {
        const currentBuffered = prefetchedNext;
        prefetchedNext =
          i + 1 < segments.length
            ? startBufferedSegment({
                segment: segments[i + 1],
                voiceName,
                signal: abortController.signal,
              })
            : null;

        const consumer = currentBuffered.consume();
        while (true) {
          const step = await consumer.next();
          if (step.done) {
            if (!step.value) allCompletedCleanly = false;
            break;
          }
          const compacted = compactor.push(step.value);
          if (compacted.byteLength > 0) {
            const buf = Buffer.from(compacted);
            collected.push(buf);
            yield buf;
          }
        }
      } else {
        const segGen = streamSingleSegment({
          segment: segments[i],
          voiceName,
          signal: abortController.signal,
        });
        try {
          while (true) {
            const step = await segGen.next();
            if (step.done) {
              if (!step.value) allCompletedCleanly = false;
              break;
            }
            const compacted = compactor.push(step.value);
            if (compacted.byteLength > 0) {
              const buf = Buffer.from(compacted);
              collected.push(buf);
              yield buf;
            }
          }
        } finally {
          await segGen.return(false);
        }
      }

      prevTrailingSilenceMs = compactor.getTrailingSilenceMs();
    }

    if (allCompletedCleanly && collected.length > 0) {
      writeTtsCache(key, Buffer.concat(collected));
    }
  } finally {
    abortController.abort();
  }
}

/**
 * Generates natural human-sounding verse recitation audio (24kHz mono WAV)
 * with sung Sanskrit shlokas and natural spoken translations/explanations.
 */
export async function generateVerseSpeech(params: {
  text: string;
  audioLanguage: AudioLanguage;
  voiceName: AudioVoiceName;
  cacheKey?: string;
  segments?: RecitationSegment[];
}): Promise<Buffer> {
  const key = makeTtsCacheKey(params);
  const cachedPcm = readTtsCache(key);
  if (cachedPcm) {
    return Buffer.from(wrapPcm16AsWav(cachedPcm));
  }

  const chunks: Buffer[] = [];
  for await (const chunk of streamVerseSpeech(params)) {
    chunks.push(chunk);
  }
  const fullPcm = Buffer.concat(chunks);
  return Buffer.from(wrapPcm16AsWav(fullPcm));
}
