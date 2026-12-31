// src/utils/ragRetrieval.ts
import type { CitedVerse, VerseData } from '../types/gita.ts';

const THEME_KEYWORDS: Record<string, string[]> = {
  karma: [
    'career', 'job', 'work', 'succeed', 'success', 'failure', 'fail', 'result', 'results',
    'fruit', 'duty', 'karma', 'purpose', 'exam', 'promotion', 'burnout', 'effort', 'action',
    'कर्म', 'करियर', 'काम', 'फल', 'सफलता', 'असफलता', 'कर्तव्य', 'नौकरी',
  ],
  peace: [
    'overthinking', 'anxiety', 'anxious', 'stress', 'peace', 'calm', 'worry', 'worried',
    'fear', 'afraid', 'panic', 'sleep', 'restless', 'mind', 'depressed', 'sad', 'grief',
    'शांति', 'तनाव', 'चिंता', 'मन', 'डर', 'भय', 'दुःख', 'अशांति', 'ओवरथिंकिंग',
  ],
  discipline: [
    'discipline', 'focus', 'habit', 'lazy', 'procrastinate', 'consistency', 'control',
    'distraction', 'routine', 'willpower', 'anger', 'meditation', 'study',
    'अनुशासन', 'एकाग्रता', 'अभ्यास', 'आदत', 'आलस्य', 'ध्यान', 'संयम', 'क्रोध',
  ],
  relationships: [
    'heartbreak', 'love', 'relationship', 'breakup', 'family', 'friend', 'forgive',
    'forgiveness', 'hurt', 'betrayal', 'jealousy', 'parents', 'marriage', 'partner', 'speech',
    'प्रेम', 'रिश्ता', 'संबंध', 'दिल', 'क्षमा', 'परिवार', 'क्रोध', 'वाणी', 'करुणा',
  ],
  awareness: [
    'attachment', 'attached', 'ego', 'desire', 'craving', 'greed', 'identity', 'soul',
    'meaning', 'who am i', 'purpose', 'confusion', 'confused', 'lost', 'guilt', 'regret',
    'आसक्ति', 'मोह', 'अहंकार', 'इच्छा', 'आत्मा', 'भ्रम', 'उलझन', 'ग्लानि',
  ],
  devotion: [
    'god', 'krishna', 'faith', 'prayer', 'surrender', 'bhakti', 'trust', 'spiritual',
    'grace', 'devotion', 'worship', 'offering', 'alone',
    'भक्ति', 'श्रद्धा', 'ईश्वर', 'कृष्ण', 'समर्पण', 'प्रार्थना', 'विश्वास',
  ],
};

export type ConversationMode = 'greeting' | 'opening' | 'substantive';
export type QueryScriptStyle = 'en' | 'hi' | 'hinglish';

const HINGLISH_HINT_RE =
  /\b(kya|kaise|karu|karun|mera|meri|mujhe|jeevan|shanti|krishna ji|batao|bata|samjhao|chahiye|karen|haan|nahi|yaar|bhai|dost|mann|dil|kyu|kyun|raha|rahi|bahut|thak|pareshan|zindagi|arre|aare|haal|kuch|suno|aaj|baat|samajh|lagta|lagti)\b/i;

export function detectQueryScriptStyle(query: string): QueryScriptStyle {
  const devanagariMatches = query.match(/[\u0900-\u097F]/g);
  if (devanagariMatches && devanagariMatches.length >= 3) {
    return 'hi';
  }
  if (HINGLISH_HINT_RE.test(query)) {
    return 'hinglish';
  }
  return 'en';
}

export function detectQueryLanguage(query: string): 'hi' | 'en' {
  const style = detectQueryScriptStyle(query);
  return style === 'en' ? 'en' : 'hi';
}

const GREETING_ONLY_RE =
  /^(?:hi+|hey+|hello+|yo+|namaste|namaskar|pranam|radhe\s*radhe|jai\s*shri\s*krishna|hare\s*krishna|good\s*(?:morning|afternoon|evening|night)|sup|hlo|hlw|kaise\s*ho|kya\s*haal(?:\s*hai)?|नमस्ते|प्रणाम|राधे\s*राधे|जय\s*श्री\s*कृष्ण|हरे\s*कृष्ण|हेलो|हाय)[\s!.,?🙏]*$/i;

const OPENING_TURN_RE =
  /^(?:i\s+have\s+(?:so\s+|a\s+lot\s+of\s+|many\s+|some\s+)?questions?|can\s+(?:i|we)\s+talk|i\s+(?:just\s+)?(?:want|need)\s+to\s+talk|are\s+you\s+there|listen\s+to\s+me|kuch\s+baat\s+karni\s+hai|baat\s+karni\s+hai|ek\s+sawal\s+hai|bohot\s+sawal\s+hai|bahut\s+sawal\s+hain|mujhe\s+kuch\s+puchna\s+hai|suno\s+na|कुछ\s+पूछना\s+है|बात\s+करनी\s+है)[\s!.,?]*$/i;

/**
 * Classifies short casual check-ins ('greeting'), conversational openers ('opening'),
 * and deeper scripture/life questions ('substantive') so Ask Krishna adapts tone,
 * length, and whether to attach verse citation cards.
 */
export function detectConversationMode(query: string): ConversationMode {
  const clean = query.replace(/\s+/g, ' ').trim();
  if (!clean) return 'greeting';
  if (GREETING_ONLY_RE.test(clean)) return 'greeting';
  if (OPENING_TURN_RE.test(clean)) return 'opening';
  return 'substantive';
}

export function extractExplicitVerseRefs(text: string): Array<{ chapterNumber: number; verseNumber: number }> {
  const refs: Array<{ chapterNumber: number; verseNumber: number }> = [];
  const seen = new Set<string>();
  const patterns = [
    /(?:chapter|ch\.?|bg|gita|अध्याय)\s*(\d{1,2})\s*(?:verse|v\.?|श्लोक|:|\.|,|\s+verse)\s*(\d{1,2})/gi,
    /\b(\d{1,2})\.(\d{1,2})\b/g,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const ch = Number.parseInt(match[1], 10);
      const vs = Number.parseInt(match[2], 10);
      if (ch >= 1 && ch <= 18 && vs >= 1 && vs <= 78) {
        const key = `${ch}.${vs}`;
        if (!seen.has(key)) {
          seen.add(key);
          refs.push({ chapterNumber: ch, verseNumber: vs });
        }
      }
    }
  }
  return refs;
}

/**
 * Retrieves top-K grounded Bhagavad Gita verses using bilingual keyword + theme + explicit ref scoring.
 */
export function retrieveRelevantVerses(
  query: string,
  allVerses: VerseData[],
  limit = 4,
): VerseData[] {
  const normalized = query.toLowerCase();
  const explicitRefs = extractExplicitVerseRefs(query);
  const tokens = normalized
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const matchedThemes = new Set<string>();
  for (const [theme, words] of Object.entries(THEME_KEYWORDS)) {
    if (words.some((w) => normalized.includes(w))) {
      matchedThemes.add(theme);
    }
  }

  const scored = allVerses.map((verse) => {
    let score = 0;

    // 1. Direct chapter.verse reference gets highest boost
    if (
      explicitRefs.some(
        (r) => r.chapterNumber === verse.chapterNumber && r.verseNumber === verse.verseNumber,
      )
    ) {
      score += 50;
    }

    // 2. Theme match
    for (const topic of verse.topics) {
      if (matchedThemes.has(topic)) {
        score += 8;
      }
    }

    // 3. Direct corpus text overlap across Sanskrit, transliteration, English & Hindi
    const searchableText = [
      verse.sanskrit,
      verse.transliteration,
      ...verse.translations.map((t) => t.text),
      ...verse.explanations.map((e) => `${e.meaning} ${e.practicalApplication}`),
    ]
      .join(' ')
      .toLowerCase();

    for (const token of tokens) {
      if (token.length >= 3 && searchableText.includes(token)) {
        score += 3;
      }
    }

    // Subtle tie-breaker for iconic foundational verses when scores match
    if (verse.chapterNumber === 2 && verse.verseNumber === 47 && matchedThemes.has('karma')) {
      score += 5;
    }
    if (verse.chapterNumber === 6 && verse.verseNumber === 35 && normalized.includes('overthink')) {
      score += 6;
    }
    if (verse.chapterNumber === 2 && verse.verseNumber === 62 && normalized.includes('attach')) {
      score += 6;
    }

    return { verse, score };
  });

  scored.sort((a, b) => b.score - a.score || a.verse.canonicalIndex - b.verse.canonicalIndex);

  const positive = scored.filter((s) => s.score > 0).slice(0, limit).map((s) => s.verse);
  if (positive.length > 0) {
    return positive;
  }

  // Fallback to universal foundational verses if query is very broad
  return allVerses
    .filter(
      (v) =>
        (v.chapterNumber === 2 && v.verseNumber === 47) ||
        (v.chapterNumber === 2 && v.verseNumber === 48) ||
        (v.chapterNumber === 6 && v.verseNumber === 5),
    )
    .slice(0, limit);
}

/**
 * Validates AI-cited verse references strictly against verified retrieved/corpus verses
 * so the AI can never fabricate Sanskrit verses or bogus references.
 */
export function validateAndGroundCitations(
  responseText: string,
  retrievedVerses: VerseData[],
  fullCorpus: VerseData[],
  allowFallback = true,
): { verifiedCitations: CitedVerse[]; invalidRefs: string[] } {
  const mentioned = extractExplicitVerseRefs(responseText);
  const corpusMap = new Map<string, VerseData>();
  for (const v of fullCorpus) {
    corpusMap.set(`${v.chapterNumber}.${v.verseNumber}`, v);
  }

  const verifiedMap = new Map<string, CitedVerse>();
  const invalidRefs: string[] = [];

  const toCited = (v: VerseData): CitedVerse => ({
    chapterNumber: v.chapterNumber,
    verseNumber: v.verseNumber,
    sanskrit: v.sanskrit,
    english: v.translations.find((t) => t.language === 'en' && t.isDefault)?.text ?? v.translations[0]?.text ?? '',
    hindi: v.translations.find((t) => t.language === 'hi' && t.isDefault)?.text ?? '',
  });

  for (const ref of mentioned) {
    const key = `${ref.chapterNumber}.${ref.verseNumber}`;
    const found = corpusMap.get(key);
    if (found) {
      verifiedMap.set(key, toCited(found));
    } else {
      invalidRefs.push(key);
    }
  }

  // Only attach a fallback retrieved verse on substantive guidance turns
  if (allowFallback && verifiedMap.size === 0 && retrievedVerses.length > 0) {
    const primary = retrievedVerses[0];
    verifiedMap.set(`${primary.chapterNumber}.${primary.verseNumber}`, toCited(primary));
  }

  return {
    verifiedCitations: Array.from(verifiedMap.values()).slice(0, 3),
    invalidRefs,
  };
}
