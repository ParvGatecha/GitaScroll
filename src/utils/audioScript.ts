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

export function getSpeechStyleForSegment(
  segment: Pick<RecitationSegment, 'delivery' | 'language'>,
): string {
  if (segment.delivery === 'chant') {
    return 'Traditional Indian Bhagavad Gita reciter melodically chanting a Sanskrit shloka line in authentic rhythmic Anushtup shloka melody with gentle musical pitch rise and fall, authentic Sanskrit pronunciation, and a steady flowing tempo.';
  }
  if (segment.language === 'hi') {
    return 'Warm, calm, natural conversational Indian Hindi narrator speaking plain prose clearly and gently. Strictly natural spoken voice—no singing, no chanting, no musical or sing-song cadence.';
  }
  return 'Warm, calm, natural human narrator speaking clear, conversational English prose with grounded, unhurried phrasing. Strictly natural spoken voice—no singing, no chanting, no musical or sing-song cadence.';
}

export function getSpeechStyleForLanguage(audioLanguage: AudioLanguage): string {
  switch (audioLanguage) {
    case 'sa':
      return getSpeechStyleForSegment({ delivery: 'chant', language: 'sa' });
    case 'hi':
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'hi' });
    case 'en':
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'en' });
    case 'sa-hi':
      return 'Warm Indian devotional narrator who melodically sings the Sanskrit shloka first, pauses gently, and then speaks the Hindi explanation in a completely natural conversational voice without singing.';
    case 'sa-en':
      return 'Warm Indian spiritual narrator who melodically sings the Sanskrit shloka first, pauses gently, and then speaks the English explanation in a completely natural conversational voice without singing.';
    default:
      return getSpeechStyleForSegment({ delivery: 'speak', language: 'en' });
  }
}

export function buildLiveRecitationSystemInstructionForSegment(
  segment: Pick<RecitationSegment, 'delivery' | 'language'>,
): string {
  const style = getSpeechStyleForSegment(segment);
  if (segment.delivery === 'chant') {
    return [
      'You are a traditional Indian Bhagavad Gita reciter chanting sacred Sanskrit shlokas in authentic, rhythmic Anushtup shloka melody.',
      `Vocal direction: ${style}`,
      'STRICT CHANTING RULES:',
      '- Melodically sing and chant the exact given Sanskrit shloka line in traditional devotional Bhagavad Gita tune with clear musical pitch rise and fall, authentic Sanskrit pronunciation, and a steady, flowing tempo.',
      '- Do NOT read it flatly like plain prose; genuinely chant/sing it with devotional musicality.',
      '- Chant EVERY SINGLE WORD completely from the first syllable to the very last syllable. NEVER stop early or skip words.',
      '- Chant ONLY the exact Sanskrit line provided verbatim. NEVER add greetings, intros, translations, explanations, or extra words.',
    ].join('\n');
  }

  const langLabel = segment.language === 'hi' ? 'Hindi' : 'English';
  return [
    `You are a calm, warm spiritual teacher explaining Bhagavad Gita wisdom in natural everyday ${langLabel}.`,
    `Vocal direction: ${style}`,
    'STRICT SPEAKING RULES:',
    '- Speak ONLY the exact explanation text provided verbatim from start to finish.',
    '- Use a completely natural, grounded, conversational speaking voice—like a thoughtful human teacher talking calmly.',
    '- STRICTLY DO NOT sing, DO NOT chant, DO NOT intone musically, and DO NOT use a sing-song rhythm.',
    '- NEVER add greetings, introductions, extra commentary, or closing remarks.',
  ].join('\n');
}

export function buildLiveRecitationSystemInstruction(audioLanguage: AudioLanguage): string {
  const defaultDelivery: RecitationDelivery = audioLanguage === 'sa' ? 'chant' : 'speak';
  const defaultLang: 'sa' | 'hi' | 'en' =
    audioLanguage === 'sa' ? 'sa' : audioLanguage === 'hi' || audioLanguage === 'sa-hi' ? 'hi' : 'en';
  return buildLiveRecitationSystemInstructionForSegment({
    delivery: defaultDelivery,
    language: defaultLang,
  });
}
