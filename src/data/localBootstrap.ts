// src/data/localBootstrap.ts
// Browser-safe offline/standalone fallback loader for all 18 chapters and 701 verified
// Bhagavad Gita verses (bhagwadgita.info recension + curated GitaScroll metadata).
// Used automatically when /api/bootstrap is unreachable (e.g., offline mobile APK or cold start).

import {
  SEED_CHAPTERS,
  SEED_JOURNEYS,
  SEED_TOPICS,
  SEED_VERSES,
  computeCanonicalIndex,
  type SeedVerse,
} from './gitaSeed.ts';
import type {
  ArtworkKey,
  ChapterData,
  LearningJourneyData,
  TopicData,
  VerseData,
} from '../types/gita.ts';
import { formatIsoDate, selectDailyVerse } from '../utils/readingStats.ts';

interface RawCorpusVerse {
  chapterNumber: number;
  verseNumber: number;
  sanskrit: string;
  transliteration: string;
  speaker: string;
  enModern: string;
  enClassical: string;
  hiModern: string;
  hiClassical: string;
  enMeaning: string;
  hiMeaning: string;
  topics: string[];
}

export interface LocalBootstrapPayload {
  chapters: ChapterData[];
  verses: VerseData[];
  topics: TopicData[];
  journeys: LearningJourneyData[];
  daily: {
    date: string;
    verse: VerseData;
    reflectionEnglish: string;
    reflectionHindi: string;
    applicationEnglish: string;
    applicationHindi: string;
  } | null;
}

function buildPracticalEnglish(v: RawCorpusVerse): string {
  const sentences = v.enMeaning
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length >= 2) {
    return sentences[sentences.length - 1];
  }
  return `Reflect on this teaching from Chapter ${v.chapterNumber} today and notice how it illuminates your choices, mindset, and daily responsibilities.`;
}

function buildPracticalHindi(v: RawCorpusVerse): string {
  const sentences = v.hiMeaning
    .split(/(?<=[।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length >= 2) {
    return sentences[sentences.length - 1];
  }
  return 'आज इस श्लोक के संदेश पर शांत मन से चिंतन करें और इसे अपने दैनिक व्यवहार व निर्णय में उतारें।';
}

export async function loadLocalBootstrapData(): Promise<LocalBootstrapPayload> {
  const corpusModule = await import('./bhagwadgitaCorpus.json');
  const rawVerses = (corpusModule.default ?? corpusModule) as RawCorpusVerse[];

  const chapterArtworkByNum = new Map<number, ArtworkKey>(
    SEED_CHAPTERS.map((ch) => [ch.chapterNumber, ch.themeArtwork]),
  );

  const curatedByRef = new Map<string, SeedVerse>(
    SEED_VERSES.map((sv) => [`${sv.chapterNumber}:${sv.verseNumber}`, sv]),
  );

  const verses: VerseData[] = rawVerses.map((raw) => {
    const key = `${raw.chapterNumber}:${raw.verseNumber}`;
    const curated = curatedByRef.get(key);
    const artworkKey: ArtworkKey =
      curated?.artworkKey ?? chapterArtworkByNum.get(raw.chapterNumber) ?? 'flute';

    const translations: VerseData['translations'] = [
      {
        language: 'en',
        translator: 'BhagwadGita.info Clear English',
        text: raw.enModern,
        license: 'bhagwadgita.info',
        isDefault: true,
      },
    ];

    if (raw.enClassical && raw.enClassical !== raw.enModern) {
      translations.push({
        language: 'en',
        translator: 'Swami Sivananda',
        text: raw.enClassical,
        license: 'bhagwadgita.info',
        isDefault: false,
      });
    }

    translations.push({
      language: 'hi',
      translator: 'BhagwadGita.info सरल हिंदी',
      text: raw.hiModern,
      license: 'bhagwadgita.info',
      isDefault: true,
    });

    if (raw.hiClassical && raw.hiClassical !== raw.hiModern) {
      translations.push({
        language: 'hi',
        translator: 'Swami Ramsukhdas',
        text: raw.hiClassical,
        license: 'bhagwadgita.info',
        isDefault: false,
      });
    }

    const curatedEnExp = curated?.explanations.find((e) => e.language === 'en');
    const curatedHiExp = curated?.explanations.find((e) => e.language === 'hi');

    const explanations: VerseData['explanations'] = [
      {
        language: 'en',
        meaning: raw.enMeaning,
        practicalApplication: curatedEnExp?.practicalApplication ?? buildPracticalEnglish(raw),
        commentarySource: 'bhagwadgita.info',
      },
      {
        language: 'hi',
        meaning: raw.hiMeaning,
        practicalApplication: curatedHiExp?.practicalApplication ?? buildPracticalHindi(raw),
        commentarySource: 'bhagwadgita.info',
      },
    ];

    const mergedTopics = Array.from(new Set([...(curated?.topics ?? []), ...raw.topics])).slice(0, 3);

    return {
      id: `local-v-${raw.chapterNumber}-${raw.verseNumber}`,
      chapterNumber: raw.chapterNumber,
      verseNumber: raw.verseNumber,
      canonicalIndex: computeCanonicalIndex(raw.chapterNumber, raw.verseNumber),
      sanskrit: raw.sanskrit,
      transliteration: raw.transliteration,
      speaker: raw.speaker,
      artworkKey,
      reviewStatus: 'verified',
      sourceAttribution: 'bhagwadgita.info (Swami Sivananda & Swami Ramsukhdas)',
      translations,
      explanations,
      topics: mergedTopics,
    };
  });

  const countByChapter = new Map<number, number>();
  for (const v of verses) {
    countByChapter.set(v.chapterNumber, (countByChapter.get(v.chapterNumber) ?? 0) + 1);
  }

  const chapters: ChapterData[] = SEED_CHAPTERS.map((ch) => ({
    ...ch,
    id: `local-ch-${ch.chapterNumber}`,
    loadedVerseCount: countByChapter.get(ch.chapterNumber) ?? ch.verseCount,
  }));

  const journeys: LearningJourneyData[] = SEED_JOURNEYS.map((j) => ({
    ...j,
    id: `local-journey-${j.slug}`,
  }));

  const today = formatIsoDate();
  const dailyVerse = selectDailyVerse(verses, today);
  const enExp = dailyVerse?.explanations.find((e) => e.language === 'en');
  const hiExp = dailyVerse?.explanations.find((e) => e.language === 'hi');

  return {
    chapters,
    verses,
    topics: SEED_TOPICS,
    journeys,
    daily: dailyVerse
      ? {
          date: today,
          verse: dailyVerse,
          reflectionEnglish: enExp?.meaning ?? '',
          reflectionHindi: hiExp?.meaning ?? '',
          applicationEnglish: enExp?.practicalApplication ?? '',
          applicationHindi: hiExp?.practicalApplication ?? '',
        }
      : null,
  };
}
