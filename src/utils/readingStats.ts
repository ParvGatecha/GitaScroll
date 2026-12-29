// src/utils/readingStats.ts
import type { VerseData } from '../types/gita.ts';

export function formatIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates consecutive active reading streak in days ending on referenceDate (or yesterday).
 */
export function calculateReadingStreak(
  dates: string[],
  referenceDate: string = formatIsoDate(),
): number {
  const uniqueDates = Array.from(new Set(dates)).sort().reverse();
  if (uniqueDates.length === 0) return 0;

  const toDayNumber = (iso: string): number => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  const todayNum = toDayNumber(referenceDate);
  const latestNum = toDayNumber(uniqueDates[0]);

  // Streak is active if read today or yesterday
  if (todayNum - latestNum > 1) return 0;

  let streak = 1;
  let expectedPrev = latestNum - 1;

  for (let i = 1; i < uniqueDates.length; i++) {
    const currentNum = toDayNumber(uniqueDates[i]);
    if (currentNum === expectedPrev) {
      streak++;
      expectedPrev--;
    } else if (currentNum < expectedPrev) {
      break;
    }
  }

  return streak;
}

/**
 * Deterministically picks the featured Verse of the Day for any YYYY-MM-DD date.
 */
export function selectDailyVerse(verses: VerseData[], isoDate: string = formatIsoDate()): VerseData | null {
  if (verses.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < isoDate.length; i++) {
    hash = (hash * 31 + isoDate.charCodeAt(i)) >>> 0;
  }
  return verses[hash % verses.length];
}

/**
 * Computes chapter completion percentage based on read "chapter:verse" keys.
 */
export function calculateChapterProgress(
  chapterNumber: number,
  loadedCount: number,
  readVerseKeys: string[],
): { readCount: number; percentage: number } {
  if (loadedCount <= 0) return { readCount: 0, percentage: 0 };
  const prefix = `${chapterNumber}:`;
  const readCount = new Set(readVerseKeys.filter((k) => k.startsWith(prefix))).size;
  const percentage = Math.min(100, Math.round((readCount / loadedCount) * 100));
  return { readCount, percentage };
}

export function getLastDaysCalendar(
  readingDates: string[],
  days = 14,
  referenceDate: Date = new Date(),
): Array<{ iso: string; dayLabel: string; dayNum: number; active: boolean; isToday: boolean }> {
  const activeSet = new Set(readingDates);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const result = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const iso = formatIsoDate(d);
    result.push({
      iso,
      dayLabel: dayNames[d.getDay()],
      dayNum: d.getDate(),
      active: activeSet.has(iso),
      isToday: i === 0,
    });
  }
  return result;
}

/**
 * Sorts verses in strict canonical Bhagavad Gita order (Chapter 1 Verse 1, 1.2, ... 18.78).
 */
export function sortVersesSequentially<
  T extends { chapterNumber: number; verseNumber: number; canonicalIndex: number },
>(verses: T[]): T[] {
  return [...verses].sort(
    (a, b) =>
      a.chapterNumber - b.chapterNumber ||
      a.verseNumber - b.verseNumber ||
      a.canonicalIndex - b.canonicalIndex,
  );
}

/**
 * Resolves the saved (chapterNumber, verseNumber) to its index in an ordered feed list,
 * falling back cleanly to index 0 (Chapter 1, Verse 1 in sequential mode) when absent.
 */
export function resolveSavedVerseIndex<
  T extends { chapterNumber: number; verseNumber: number },
>(orderedVerses: T[], savedRef: { chapterNumber: number; verseNumber: number } | null | undefined): number {
  if (!savedRef || orderedVerses.length === 0) return 0;
  const idx = orderedVerses.findIndex(
    (v) =>
      v.chapterNumber === savedRef.chapterNumber &&
      v.verseNumber === savedRef.verseNumber,
  );
  return idx >= 0 ? idx : 0;
}

