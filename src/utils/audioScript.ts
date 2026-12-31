// src/utils/audioScript.ts
// Pure helpers for building separated sung-shloka (chant) and natural spoken-explanation
// recitation segments so Sanskrit verses are melodically chanted while translations and
// explanations are always delivered in a natural conversational speaking voice.

import type { AudioLanguage, AudioVoiceName, VerseData } from '../types/gita.ts';

export type RecitationDelivery = 'chant' | 'speak';

export interface RecitationSegment {
  text: string;
  delivery: RecitationDelivery;
  language: 'sa' | 'hi' | 'en';
}

export const AUDIO_LANGUAGE_OPTIONS: Array<{
  id: AudioLanguage;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { id: 'sa', label: 'Sanskrit', shortLabel: 'संस्कृत', description: 'Melodic Sanskrit shloka chanting' },
  { id: 'hi', label: 'Hindi', shortLabel: 'हिंदी', description: 'Natural spoken Hindi translation & meaning' },
  { id: 'en', label: 'English', shortLabel: 'English', description: 'Natural spoken English translation & meaning' },
  {
    id: 'sa-en',
    label: 'Sanskrit + English',
    shortLabel: 'सं + EN',
    description: 'Sung Sanskrit shloka followed by spoken English',
  },
  {
    id: 'sa-hi',
    label: 'Sanskrit + Hindi',
    shortLabel: 'सं + हिं',
    description: 'Sung Sanskrit shloka followed by spoken Hindi',
  },
];

export const AUDIO_VOICE_OPTIONS: Array<{
  id: AudioVoiceName;
  label: string;
  tone: string;
}> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & Serene' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Meditative' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Gentle & Calm' },
  { id: 'Puck', label: 'Puck', tone: 'Clear & Expressive' },
];

function buildSpokenExplanation(translation: string, meaning: string): string {
  const cleanTrans = translation.replace(/\s+/g, ' ').trim();
  const cleanMeaning = meaning.replace(/\s+/g, ' ').trim();
  if (!cleanTrans) return cleanMeaning;
  if (!cleanMeaning || cleanTrans.toLowerCase() === cleanMeaning.toLowerCase()) {
    return cleanTrans;
  }
  const combined = `${cleanTrans} ${cleanMeaning}`;
  return combined.length <= 380 ? combined : cleanTrans;
}

/**
 * Splits a Sanskrit shloka into natural chantable lines (speaker intro, purvardha, uttarardha)
 * with proper Devanagari danda punctuation (। / ॥) so each line chants completely in 5–14s
 * without ever hitting Gemini Live's ~30-second single-turn audio output ceiling.
 */
export function splitSanskritChantLines(rawSanskrit: string): string[] {
  const rawLines = rawSanskrit
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (rawLines.length === 0) return [];

  // If flat single-line Sanskrit contains internal dandas (।), split cleanly on them
  const normalizedLines: string[] = [];
  for (const line of rawLines) {
    if (rawLines.length === 1 && line.includes('।')) {
      const parts = line
        .split(/।+/)
        .map((p) => p.replace(/[।॥]+$/g, '').trim())
        .filter(Boolean);
      normalizedLines.push(...parts);
    } else {
      const cleaned = line.replace(/[।॥]+$/g, '').trim();
      if (cleaned) normalizedLines.push(cleaned);
    }
  }

  return normalizedLines.map((line, idx) =>
    idx === normalizedLines.length - 1 ? `${line}॥` : `${line}।`,
  );
}

/**
 * Splits a verse into explicit sung-shloka ('chant', one per Sanskrit line for 100% completion)
 * and natural spoken-explanation ('speak') segments based on the selected audio language mode.
 */
export function buildRecitationSegments(
  verse: Pick<VerseData, 'chapterNumber' | 'verseNumber' | 'sanskrit' | 'translations' | 'explanations'>,
  audioLanguage: AudioLanguage,
): RecitationSegment[] {
  const chantSegments: RecitationSegment[] = splitSanskritChantLines(verse.sanskrit).map(
    (line) => ({
      text: line,
      delivery: 'chant',
      language: 'sa',
    }),
  );

  const enTranslation =
    verse.translations.find((t) => t.language === 'en' && t.isDefault)?.text ??
    verse.translations.find((t) => t.language === 'en')?.text ??
    '';
  const hiTranslation =
    verse.translations.find((t) => t.language === 'hi' && t.isDefault)?.text ??
    verse.translations.find((t) => t.language === 'hi')?.text ??
    '';
  const enMeaning = verse.explanations.find((e) => e.language === 'en')?.meaning ?? '';
  const hiMeaning = verse.explanations.find((e) => e.language === 'hi')?.meaning ?? '';

  const enSpoken = buildSpokenExplanation(enTranslation, enMeaning);
  const hiSpoken = buildSpokenExplanation(hiTranslation, hiMeaning);

  switch (audioLanguage) {
    case 'sa':
      return chantSegments;
    case 'hi':
      if (hiSpoken) return [{ text: hiSpoken, delivery: 'speak', language: 'hi' }];
      return chantSegments;
    case 'en':
      if (enSpoken) return [{ text: enSpoken, delivery: 'speak', language: 'en' }];
      return chantSegments;
    case 'sa-hi': {
      const segs: RecitationSegment[] = [...chantSegments];
      if (hiSpoken) segs.push({ text: hiSpoken, delivery: 'speak', language: 'hi' });
      return segs;
    }
    case 'sa-en': {
      const segs: RecitationSegment[] = [...chantSegments];
      if (enSpoken) segs.push({ text: enSpoken, delivery: 'speak', language: 'en' });
      return segs;
    }
    default:
      return chantSegments;
  }
}

/**
 * Fallback parser when a caller supplies a flat text string instead of structured segments.
 */
export function parseRecitationSegments(
  text: string,
  audioLanguage: AudioLanguage,
): RecitationSegment[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (audioLanguage === 'sa') {
    return splitSanskritChantLines(trimmed).map((line) => ({
      text: line,
      delivery: 'chant',
      language: 'sa',
    }));
  }
  if (audioLanguage === 'hi') {
    return [{ text: trimmed, delivery: 'speak', language: 'hi' }];
  }
  if (audioLanguage === 'en') {
    return [{ text: trimmed, delivery: 'speak', language: 'en' }];
  }

  const spokenLang: 'hi' | 'en' = audioLanguage === 'sa-hi' ? 'hi' : 'en';
  const parts = trimmed.split(/\s*\.\.\.\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const chantSegs: RecitationSegment[] = splitSanskritChantLines(parts[0]).map((line) => ({
      text: line,
      delivery: 'chant',
      language: 'sa',
    }));
    return [
      ...chantSegs,
      { text: parts.slice(1).join(' '), delivery: 'speak', language: spokenLang },
    ];
  }

  return splitSanskritChantLines(trimmed).map((line) => ({
    text: line,
    delivery: 'chant',
    language: 'sa',
  }));
}

export function buildRecitationScript(
  verse: Pick<VerseData, 'chapterNumber' | 'verseNumber' | 'sanskrit' | 'translations' | 'explanations'>,
  audioLanguage: AudioLanguage,
): string {
  const segments = buildRecitationSegments(verse, audioLanguage);
  if (segments.length === 0) return '';
  const chantText = segments
    .filter((s) => s.delivery === 'chant')
    .map((s) => s.text)
    .join(' ');
  const speakText = segments
    .filter((s) => s.delivery === 'speak')
    .map((s) => s.text)
    .join(' ');
  if (chantText && speakText) return `${chantText} ... ${speakText}`;
  return chantText || speakText;
}

export function getPaceInstructionForVoice(
  voiceName: AudioVoiceName,
  delivery: RecitationDelivery,
): string {
  const modeNote =
    delivery === 'chant'
      ? 'Keep the shloka flowing steadily from syllable to syllable'
      : 'Keep a crisp, natural conversational speaking speed';

  switch (voiceName) {
    case 'Charon':
      return `${modeNote} despite your deep voice—do NOT stretch vowels, draw out words, slow down dramatically, or insert long pauses between words or phrases.`;
    case 'Zephyr':
      return `${modeNote} with warm forward momentum—do NOT drag out syllables, whisper-stretch words, or leave airy dead pauses between phrases.`;
    case 'Kore':
      return `${modeNote} with balanced, lively clarity—do NOT elongate vowels or linger between words.`;
    case 'Puck':
    default:
      return `${modeNote} with clean articulation—do NOT stretch syllables or insert unnecessary pauses.`;
  }
}

export function getSpeechStyleForSegment(
  segment: Pick<RecitationSegment, 'delivery' | 'language'>,
  voiceName?: AudioVoiceName,
): string {
  const baseStyle =
    segment.delivery === 'chant'
      ? 'Traditional Indian Bhagavad Gita pathak reciting a Sanskrit shloka line aloud in authentic, steady Anushtup chhanda cadence with natural devotional pitch rise and fall, crisp Sanskrit pronunciation, and a continuous forward tempo—never slow, dragged out, or stretched.'
      : segment.language === 'hi'
        ? 'Warm, calm, natural conversational Indian Hindi narrator speaking plain prose clearly at a steady, natural everyday pace without dragging words or leaving long pauses. Strictly natural spoken voice—no singing, no chanting, no musical or sing-song cadence.'
        : 'Warm, calm, natural human narrator speaking clear, conversational English prose at a steady, natural everyday pace without dragging words or leaving long pauses. Strictly natural spoken voice—no singing, no chanting, no musical or sing-song cadence.';

  if (!voiceName) return baseStyle;
  return `${baseStyle} ${getPaceInstructionForVoice(voiceName, segment.delivery)}`;
}

export function getSpeechStyleForLanguage(
  audioLanguage: AudioLanguage,
  voiceName?: AudioVoiceName,
): string {
  switch (audioLanguage) {
    case 'sa':
      return getSpeechStyleForSegment({ delivery: 'chant', language: 'sa' }, voiceName);
    case 'hi':
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'hi' }, voiceName);
    case 'en':
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'en' }, voiceName);
    case 'sa-hi':
      return 'Warm Indian devotional narrator who recites the Sanskrit shloka first in steady Anushtup rhythm, pauses briefly, and then speaks the Hindi explanation at a natural conversational pace without stretching words.';
    case 'sa-en':
      return 'Warm Indian spiritual narrator who recites the Sanskrit shloka first in steady Anushtup rhythm, pauses briefly, and then speaks the English explanation at a natural conversational pace without stretching words.';
    default:
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'en' }, voiceName);
  }
}

export function buildLiveRecitationSystemInstructionForSegment(
  segment: Pick<RecitationSegment, 'delivery' | 'language'>,
  voiceName?: AudioVoiceName,
): string {
  const style = getSpeechStyleForSegment(segment, voiceName);
  if (segment.delivery === 'chant') {
    return [
      'You are an experienced Sanskrit scholar and Bhagavad Gita pathak (reciter) performing traditional shloka patha aloud in authentic Anushtup chhanda rhythm and pitch cadence.',
      `Vocal direction: ${style}`,
      'STRICT RECITATION RULES:',
      '- Recite the exact given Devanagari Sanskrit shloka line aloud clearly and devotionally in classical Anushtup meter with natural rhythmic rise and fall and authentic Sanskrit pronunciation.',
      '- Maintain natural forward rhythm: NEVER stretch or draw out vowels excessively, NEVER recite in slow motion, and NEVER leave long silences between words.',
      '- Recite EVERY SINGLE WORD completely from the first syllable to the very last syllable. NEVER stop early or skip words.',
      '- Recite ONLY the exact Sanskrit line provided verbatim. NEVER output English, NEVER apologize, NEVER say you cannot generate audio, and NEVER add greetings, intros, translations, or explanations.',
    ].join('\n');
  }

  const langLabel = segment.language === 'hi' ? 'Hindi' : 'English';
  return [
    `You are a calm, warm spiritual teacher reading Bhagavad Gita wisdom aloud in natural everyday ${langLabel}.`,
    `Vocal direction: ${style}`,
    'STRICT SPEAKING RULES:',
    '- Speak ONLY the exact explanation text provided verbatim from start to finish.',
    '- Use a completely natural, grounded, conversational speaking voice—like a thoughtful human teacher talking clearly at an everyday pace.',
    '- Keep steady forward momentum: NEVER drag out syllables, speak sluggishly, or insert long dramatic pauses between words or sentences.',
    '- STRICTLY DO NOT sing, DO NOT chant, DO NOT intone musically, and DO NOT use a sing-song rhythm.',
    '- NEVER apologize, NEVER say you cannot generate audio, and NEVER add greetings, introductions, extra commentary, or closing remarks.',
  ].join('\n');
}

const ENGLISH_REFUSAL_PATTERNS: RegExp[] = [
  /\b(?:i\s+)?(?:cannot|can't|can\s+not|am\s+unable\s+to|unable\s+to|not\s+able\s+to)\s+(?:generate|produce|create|provide|sing|chant|recite|play|output|fulfill|do\s+that|read\s+that|perform)\b/i,
  /\b(?:cannot|can't|unable\s+to)\b.{0,30}\b(?:audio|voice|sound|singing|chanting|recitation|sanskrit|verse|shloka)\b/i,
  /\b(?:audio|voice|recitation)\s+(?:at\s+this\s+time|right\s+now|is\s+unavailable|is\s+not\s+available)\b/i,
  /\b(?:i'm|i\s+am)\s+sorry\b/i,
  /\bmy\s+apologies\b/i,
  /\bas\s+an\s+ai\b/i,
  /\bi\s+don'?t\s+have\s+the\s+ability\b/i,
  /\bi\s+cannot\s+help\s+with\s+that\b/i,
];

const SANSKRIT_META_PREFIX_PATTERNS: RegExp[] = [
  /^\s*(?:sure|certainly|of\s+course|here\s+is|okay|alright|sorry)\b.{0,40}\b(?:verse|shloka|sanskrit|recitation|audio|reading)\b/i,
  /^\s*(?:i\s+will|i'll|let\s+me)\s+(?:now\s+)?(?:recite|chant|read)\b/i,
];

const HINDI_REFUSAL_PATTERNS: RegExp[] = [
  /(?:मैं|हम)\s*(?:यह\s*)?(?:ऑडियो|आवाज़|आवाज|श्लोक)\s*(?:उत्पन्न|तैयार|बना|नहीं\s*गा|नहीं\s*कर)/,
  /क्षमा\s*करें.*(?:ऑडियो|नहीं|असमर्थ)/,
  /असमर्थ\s*हूँ/,
];

/**
 * Detects when a Live audio model verbally refuses or emits a meta-apology
 * (e.g. "I cannot generate the audio at this time") instead of reciting the requested scripture.
 */
export function detectRecitationRefusal(
  transcript: string,
  delivery: RecitationDelivery,
  _language: 'sa' | 'hi' | 'en',
  sourceText = '',
): boolean {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean) return false;

  const cleanSource = sourceText.replace(/\s+/g, ' ').trim().toLowerCase();

  for (const pattern of [...ENGLISH_REFUSAL_PATTERNS, ...HINDI_REFUSAL_PATTERNS]) {
    const match = clean.match(pattern);
    if (match && (!cleanSource || !cleanSource.includes(match[0].toLowerCase()))) {
      return true;
    }
  }

  if (delivery === 'chant') {
    for (const pattern of SANSKRIT_META_PREFIX_PATTERNS) {
      if (pattern.test(clean)) return true;
    }
    // Catch unexpected plain-English refusal sentences during a Sanskrit recitation
    // while allowing Devanagari and Romanized Sanskrit (IAST) transcriptions.
    const hasDevanagari = /[\u0900-\u097F]/.test(clean);
    if (!hasDevanagari) {
      const englishStopWords =
        clean.match(/\b(?:the|this|that|cannot|unable|sorry|audio|time|right|now|please|try|again|here|your|request|help|with|english|sanskrit)\b/gi) ??
        [];
      if (englishStopWords.length >= 2) {
        return true;
      }
    }
  }

  return false;
}

export function buildLiveRecitationSystemInstruction(
  audioLanguage: AudioLanguage,
  voiceName?: AudioVoiceName,
): string {
  const defaultDelivery: RecitationDelivery = audioLanguage === 'sa' ? 'chant' : 'speak';
  const defaultLang: 'sa' | 'hi' | 'en' =
    audioLanguage === 'sa' ? 'sa' : audioLanguage === 'hi' || audioLanguage === 'sa-hi' ? 'hi' : 'en';
  return buildLiveRecitationSystemInstructionForSegment(
    {
      delivery: defaultDelivery,
      language: defaultLang,
    },
    voiceName,
  );
}
