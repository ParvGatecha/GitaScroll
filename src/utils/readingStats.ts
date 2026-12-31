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

/**
 * Calculates the user's longest historical consecutive reading streak in days.
 */
export function calculateLongestStreak(dates: string[]): number {
  const uniqueDates = Array.from(new Set(dates)).sort();
  if (uniqueDates.length === 0) return 0;

  const toDayNumber = (iso: string): number => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  let best = 1;
  let current = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = toDayNumber(uniqueDates[i - 1]);
    const curr = toDayNumber(uniqueDates[i]);
    if (curr === prev + 1) {
      current++;
      if (current > best) best = current;
    } else if (curr > prev + 1) {
      current = 1;
    }
  }
  return best;
}

/**
 * Builds a calm, explainable weekly reading reflection summary from local/synced activity.
 */
export function buildWeeklySummary(
  readVerseKeys: string[],
  readingDates: string[],
  referenceDate: Date = new Date(),
): {
  activeDaysThisWeek: number;
  chaptersExplored: number;
  totalVersesRead: number;
  message: string;
} {
  const uniqueRead = Array.from(new Set(readVerseKeys));
  const chaptersSet = new Set(
    uniqueRead
      .map((k) => Number.parseInt(k.split(':')[0], 10))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 18),
  );

  const weekSet = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    weekSet.add(formatIsoDate(d));
  }
  const activeDaysThisWeek = new Set(readingDates.filter((d) => weekSet.has(d))).size;

  const totalVersesRead = uniqueRead.length;
  const chaptersExplored = chaptersSet.size;
  const message =
    totalVersesRead === 0
      ? 'Open your first verse this week — even one quiet reflection creates a steady rhythm.'
      : `You have explored ${totalVersesRead} ${totalVersesRead === 1 ? 'verse' : 'verses'} across ${chaptersExplored} ${chaptersExplored === 1 ? 'chapter' : 'chapters'}, with ${activeDaysThisWeek} active ${activeDaysThisWeek === 1 ? 'day' : 'days'} this week.`;

  return { activeDaysThisWeek, chaptersExplored, totalVersesRead, message };
}

/**
 * Transparent, lightweight content-based recommendation engine:
 * suggests unread verses sharing topics with bookmarked verses or stated interests.
 */
export function recommendRelatedVerses<
  T extends { chapterNumber: number; verseNumber: number; topics: string[] },
>(
  allVerses: T[],
  bookmarks: string[],
  readVerses: string[],
  interests: string[],
  limit = 4,
): { reason: string; verses: T[] } {
  const bookmarkSet = new Set(bookmarks);
  const readSet = new Set(readVerses);
  const topicScores = new Map<string, number>();

  for (const v of allVerses) {
    if (bookmarkSet.has(`${v.chapterNumber}:${v.verseNumber}`)) {
      for (const t of v.topics) {
        const key = t.toLowerCase();
        topicScores.set(key, (topicScores.get(key) ?? 0) + 3);
      }
    }
  }
  for (const t of interests) {
    const key = t.toLowerCase();
    topicScores.set(key, (topicScores.get(key) ?? 0) + 2);
  }

  const topTopic = Array.from(topicScores.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
  const scored = allVerses
    .filter((v) => !readSet.has(`${v.chapterNumber}:${v.verseNumber}`) && !bookmarkSet.has(`${v.chapterNumber}:${v.verseNumber}`))
    .map((v) => {
      let score = 0;
      for (const t of v.topics) score += topicScores.get(t.toLowerCase()) ?? 0;
      return { v, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.v.chapterNumber - b.v.chapterNumber);

  const picked = (scored.length > 0 ? scored.map((s) => s.v) : allVerses.slice(0, limit)).slice(
    0,
    limit,
  );
  const reason = topTopic
    ? `Recommended because you saved or follow themes around ${topTopic}.`
    : 'Essential starting verses across the Bhagavad Gita.';
  return { reason, verses: picked };
}

