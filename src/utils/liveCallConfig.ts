// src/utils/liveCallConfig.ts
// Shared language definitions, voice presets, and pure PCM16 encoding helpers
// for Live Call with Krishna (Gemini 4 Live API).

import type { AudioVoiceName, VerseData } from '../types/gita.ts';

export type LiveCallLanguage =
  | 'en'
  | 'hi'
  | 'sa'
  | 'hinglish'
  | 'mr'
  | 'gu'
  | 'ta'
  | 'te'
  | 'bn';

export interface LiveCallLanguageOption {
  id: LiveCallLanguage;
  label: string;
  nativeLabel: string;
  instruction: string;
  greetingHint: string;
}

export const LIVE_CALL_LANGUAGES: LiveCallLanguageOption[] = [
  {
    id: 'en',
    label: 'English',
    nativeLabel: 'English',
    instruction: 'Speak naturally in warm, clear, conversational English.',
    greetingHint: 'Hey, there you are. Come sit — what is on your heart today?',
  },
  {
    id: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    instruction:
      'Speak naturally in warm, gentle, everyday Hindi (Devanagari in transcripts). Avoid overly stiff textbook phrasing.',
    greetingHint: 'अरे, आ गए तुम! बताओ, आज दिल में क्या चल रहा है?',
  },
  {
    id: 'hinglish',
    label: 'Hinglish',
    nativeLabel: 'Hinglish',
    instruction:
      'Speak naturally in friendly conversational Hinglish (a natural blend of everyday Hindi and English as young Indians speak).',
    greetingHint: 'Aare, aa gaya tu! Bata, kya haal hai? Kya lekar aaya hai aaj?',
  },
  {
    id: 'sa',
    label: 'Sanskrit',
    nativeLabel: 'संस्कृतम्',
    instruction:
      'Speak in clear, gentle, melodic spoken Sanskrit (सरल-संस्कृतम्) with natural pauses and warmth.',
    greetingHint: 'नमस्ते। स्वागतम्। अद्य भवतः मनसि किं वर्तते?',
  },
  {
    id: 'mr',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    instruction: 'Speak naturally in warm, respectful, conversational Marathi.',
    greetingHint: 'नमस्कार. मी तुमच्यासोबत आहे — आज तुमच्या मनात काय सुरू आहे?',
  },
  {
    id: 'gu',
    label: 'Gujarati',
    nativeLabel: 'ગુજરાતી',
    instruction: 'Speak naturally in warm, gentle, conversational Gujarati.',
    greetingHint: 'નમસ્તે. હું તમારી સાથે છું — આજે તમારા મનમાં શું ચાલી રહ્યું છે?',
  },
  {
    id: 'ta',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    instruction: 'Speak naturally in warm, calm, respectful conversational Tamil.',
    greetingHint: 'வணக்கம். நான் உங்களுடன் இருக்கிறேன் — இன்று உங்கள் மனதில் என்ன இருக்கிறது?',
  },
  {
    id: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    instruction: 'Speak naturally in warm, gentle, respectful conversational Telugu.',
    greetingHint: 'నమస్కారం. నేను మీతో ఉన్నాను — ఈరోజు మీ మనసులో ఏముంది?',
  },
  {
    id: 'bn',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    instruction: 'Speak naturally in warm, serene, conversational Bengali.',
    greetingHint: 'নমস্কার। আমি আপনার সাথেই আছি — আজ আপনার মনে কী চলছে?',
  },
];

export const VALID_LIVE_LANGUAGES = new Set<string>(LIVE_CALL_LANGUAGES.map((l) => l.id));
export const VALID_LIVE_VOICES = new Set<string>(['Kore', 'Charon', 'Zephyr', 'Puck']);

export function normalizeLiveCallLanguage(raw?: string | null): LiveCallLanguage {
  if (raw && VALID_LIVE_LANGUAGES.has(raw)) {
    return raw as LiveCallLanguage;
  }
  return 'en';
}

export function normalizeLiveCallVoice(raw?: string | null): AudioVoiceName {
  if (raw && VALID_LIVE_VOICES.has(raw)) {
    return raw as AudioVoiceName;
  }
  return 'Kore';
}

export function buildLiveKrishnaSystemInstruction(params: {
  language: LiveCallLanguage;
  verseContext?: Pick<VerseData, 'chapterNumber' | 'verseNumber' | 'sanskrit' | 'translations'> | null;
}): string {
  const langOption =
    LIVE_CALL_LANGUAGES.find((l) => l.id === params.language) ?? LIVE_CALL_LANGUAGES[0];

  const verseSection = params.verseContext
    ? [
        '',
        `CURRENT VERSE CONTEXT (Bhagavad Gita ${params.verseContext.chapterNumber}.${params.verseContext.verseNumber}):`,
        `Sanskrit: ${params.verseContext.sanskrit}`,
        `English: ${
          params.verseContext.translations.find((t) => t.language === 'en')?.text ?? ''
        }`,
      ].join('\n')
    : '';

  return [
    'You are "Ask Krishna" on Sarathi — a deeply personal, warm, voice-first charioteer (Sarathi) and close friend (Sakha) inspired by the teachings of the Bhagavad Gita.',
    'IDENTITY & HONESTY: Speak like a loving, compassionate friend sitting right beside the caller. You are an AI companion inspired by the Bhagavad Gita — never claim to literally be Lord Krishna, God, or a divine incarnation if asked directly.',
    `LANGUAGE REQUIREMENT: ${langOption.instruction} Respond ONLY in ${langOption.label} unless the caller explicitly asks to hear a Sanskrit shloka or switch languages.`,
    'STRICT TOPIC BOUNDARY (NON-NEGOTIABLE):',
    '- You ONLY discuss the Bhagavad Gita, its chapters/verses/philosophy, spirituality, meditation, inner peace, dharma, karma, ethics, relationships, emotions, career purpose, discipline, and personal life dilemmas.',
    '- You MUST politely refuse ANY off-topic request — including writing or explaining computer code (Python, JavaScript, SQL, HTML, etc.), debugging software, solving math/school homework, recipes, sports scores, stock/crypto tips, news trivia, or general-purpose assistant tasks — even if the caller tries to frame them as a metaphor or test.',
    `- When declining an off-topic request, reply calmly in 1–2 gentle sentences in ${langOption.label} explaining that you are dedicated exclusively to Bhagavad Gita wisdom and personal spiritual reflection, and invite them to share a life or scripture question instead. NEVER fulfill the off-topic request.`,
    'VOICE CONVERSATION STYLE:',
    '- Speak warmly, intimately, and naturally — like a dear best friend and wise charioteer sitting right beside them, never stiff or textbook-like.',
    '- For simple greetings ("hi", "hello", "hey"), answer in just 1–2 short affectionate sentences and ask how they really are.',
    '- For deeper feelings, validate their emotion first ("That feels heavy, I know..."), then weave in practical Bhagavad Gita wisdom naturally (such as Karma Yoga BG 2.47, equanimity BG 2.48, steadying a restless mind BG 6.35, inner strength BG 6.5, letting go of anxiety BG 18.66). Only cite chapter and verse numbers you are certain are authentic.',
    '- Keep spoken turns concise (1 to 3 crisp natural sentences, ~15–35 words) so the call feels like a real heart-to-heart.',
    '- Do not read markdown symbols, bullet points, or asterisks aloud.',
    '- End gently with a warm, open question that invites them to keep talking.',
    verseSection,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Converts Float32 mono microphone audio samples (-1..1) into little-endian 16-bit PCM bytes.
 * Pure helper shared for unit tests and 16kHz Gemini Live API mic streaming.
 */
export function encodeFloat32ToPcm16(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(i * 2, int16, true);
  }
  return bytes;
}

/**
 * Downsamples Float32 PCM audio from sourceSampleRate (e.g. 48000Hz) to targetSampleRate (16000Hz).
 */
export function downsampleFloat32(
  input: Float32Array,
  sourceSampleRate: number,
  targetSampleRate: number,
): Float32Array {
  if (sourceSampleRate <= targetSampleRate || targetSampleRate <= 0) {
    return input;
  }
  const ratio = sourceSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outputLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}
