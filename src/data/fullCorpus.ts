// src/data/fullCorpus.ts
// Server-side loader that combines the complete 18-chapter, 701-verse corpus from
// https://bhagwadgita.info/ (Sanskrit, Hindi, English, Swami Ramsukhdas, Swami Sivananda)
// with GitaScroll's curated chapter artwork and practical life applications.

import fs from 'fs';
import {
  SEED_CHAPTERS,
  SEED_VERSES,
  type SeedVerse,
} from './gitaSeed.ts';
import type { ArtworkKey } from '../types/gita.ts';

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

let cachedFullCorpus: SeedVerse[] | null = null;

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
  return `आज इस श्लोक के संदेश पर शांत मन से चिंतन करें और इसे अपने दैनिक व्यवहार व निर्णय में उतारें।`;
}

export function getAllFullCorpusVerses(): SeedVerse[] {
  if (cachedFullCorpus) return cachedFullCorpus;

  const rawJson = fs.readFileSync(new URL('./bhagwadgitaCorpus.json', import.meta.url), 'utf8');
  const rawVerses: RawCorpusVerse[] = JSON.parse(rawJson);

  const chapterArtworkByNum = new Map<number, ArtworkKey>(
    SEED_CHAPTERS.map((ch) => [ch.chapterNumber, ch.themeArtwork]),
  );

  const curatedByRef = new Map<string, SeedVerse>(
    SEED_VERSES.map((sv) => [`${sv.chapterNumber}:${sv.verseNumber}`, sv]),
  );

  cachedFullCorpus = rawVerses.map((raw) => {
    const key = `${raw.chapterNumber}:${raw.verseNumber}`;
    const curated = curatedByRef.get(key);
    const artworkKey: ArtworkKey =
      curated?.artworkKey ?? chapterArtworkByNum.get(raw.chapterNumber) ?? 'flute';

    const translations: SeedVerse['translations'] = [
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

    const explanations: SeedVerse['explanations'] = [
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
      chapterNumber: raw.chapterNumber,
      verseNumber: raw.verseNumber,
      sanskrit: raw.sanskrit,
      transliteration: raw.transliteration,
      speaker: raw.speaker,
      artworkKey,
      sourceAttribution: 'bhagwadgita.info (Swami Sivananda & Swami Ramsukhdas)',
      translations,
      explanations,
      topics: mergedTopics,
    };
  });

  return cachedFullCorpus;
}
