// src/db/repository.ts
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiConversations,
  aiMessages,
  bookmarks,
  chapters,
  dailyVerses,
  explanations,
  journals,
  journeyProgress,
  learningJourneys,
  likes,
  notificationPreferences,
  profiles,
  readingHistory,
  readingProgress,
  subscriptions,
  topics,
  translations,
  usageLimits,
  verses,
  verseTopics,
  type CitedVerseMeta,
} from './schema.ts';
import {
  computeCanonicalIndex,
  SEED_CHAPTERS,
  SEED_JOURNEYS,
  SEED_TOPICS,
} from '../data/gitaSeed.ts';
import { getAllFullCorpusVerses } from '../data/fullCorpus.ts';
import type {
  ArtworkKey,
  ChapterData,
  ImportedVerseRecord,
  LearningJourneyData,
  TopicData,
  VerseData,
} from '../types/gita.ts';
import { formatIsoDate, selectDailyVerse } from '../utils/readingStats.ts';
import { getPlanLimitsByEntitlement } from '../utils/subscriptionPlans.ts';

const DEFAULT_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'gatechaparv@gmail.com').toLowerCase();

let seedInFlight: Promise<void> | null = null;
let seededSuccessfully = false;

/**
 * Lazily seeds the canonical 18 chapters, verified verses, topics, and 5 learning journeys
 * on the first incoming request. Never runs at module load or server startup.
 */
export async function ensureScriptureSeeded(): Promise<void> {
  if (seededSuccessfully) return;
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    try {
      const existingChapters = await db.select({ count: sql<number>`count(*)::int` }).from(chapters);
      if ((existingChapters[0]?.count ?? 0) === 0) {
        await db.insert(chapters).values(SEED_CHAPTERS).onConflictDoNothing();
      }

      // Ensure Chapter 13 reflects the complete 35-verse recension (701 total)
      await db
        .update(chapters)
        .set({ verseCount: 35 })
        .where(and(eq(chapters.chapterNumber, 13), eq(chapters.verseCount, 34)));

      const existingTopics = await db.select({ count: sql<number>`count(*)::int` }).from(topics);
      if ((existingTopics[0]?.count ?? 0) === 0) {
        await db.insert(topics).values(SEED_TOPICS).onConflictDoNothing();
      }

      const fullCorpus = getAllFullCorpusVerses();
      const existingVerseRefs = await db
        .select({
          id: verses.id,
          chapterNumber: verses.chapterNumber,
          verseNumber: verses.verseNumber,
          canonicalIndex: verses.canonicalIndex,
        })
        .from(verses);

      // Re-align canonical indexes if existing chapters 14-18 were seeded under the 34-verse Ch 13 offset
      const misaligned = existingVerseRefs.filter(
        (v) => v.canonicalIndex !== computeCanonicalIndex(v.chapterNumber, v.verseNumber),
      );
      if (misaligned.length > 0) {
        await db.execute(sql`UPDATE verses SET canonical_index = canonical_index + 10000 WHERE chapter_number >= 13`);
        for (const v of existingVerseRefs.filter((r) => r.chapterNumber >= 13)) {
          await db
            .update(verses)
            .set({ canonicalIndex: computeCanonicalIndex(v.chapterNumber, v.verseNumber) })
            .where(eq(verses.id, v.id));
        }
      }

      const existingByKey = new Map(
        existingVerseRefs.map((v) => [`${v.chapterNumber}:${v.verseNumber}`, v.id]),
      );
      const missingVerses = fullCorpus.filter(
        (seedV) => !existingByKey.has(`${seedV.chapterNumber}:${seedV.verseNumber}`),
      );

      if (missingVerses.length > 0) {
        const chapterRows = await db.select().from(chapters);
        const chapterIdByNum = new Map(chapterRows.map((c) => [c.chapterNumber, c.id]));
        const topicRows = await db.select().from(topics);
        const topicIdBySlug = new Map(topicRows.map((t) => [t.slug, t.id]));

        const CHUNK_SIZE = 100;
        for (let i = 0; i < missingVerses.length; i += CHUNK_SIZE) {
          const chunk = missingVerses.slice(i, i + CHUNK_SIZE);
          const verseValues = chunk
            .map((seedV) => {
              const chapterId = chapterIdByNum.get(seedV.chapterNumber);
              if (!chapterId) return null;
              return {
                chapterId,
                chapterNumber: seedV.chapterNumber,
                verseNumber: seedV.verseNumber,
                canonicalIndex: computeCanonicalIndex(seedV.chapterNumber, seedV.verseNumber),
                sanskrit: seedV.sanskrit,
                transliteration: seedV.transliteration,
                speaker: seedV.speaker,
                artworkKey: seedV.artworkKey,
                reviewStatus: 'verified',
                sourceAttribution: seedV.sourceAttribution,
              };
            })
            .filter((v): v is NonNullable<typeof v> => v !== null);

          if (verseValues.length === 0) continue;

          const insertedRows = await db
            .insert(verses)
            .values(verseValues)
            .onConflictDoNothing()
            .returning({
              id: verses.id,
              chapterNumber: verses.chapterNumber,
              verseNumber: verses.verseNumber,
            });

          const insertedIdByKey = new Map(
            insertedRows.map((r) => [`${r.chapterNumber}:${r.verseNumber}`, r.id]),
          );

          const transBatch: Array<{
            verseId: string;
            language: string;
            translator: string;
            text: string;
            license: string;
            isDefault: boolean;
          }> = [];
          const expBatch: Array<{
            verseId: string;
            language: string;
            meaning: string;
            practicalApplication: string;
            commentarySource: string;
            reviewStatus: string;
          }> = [];
          const vtBatch: Array<{ verseId: string; topicId: string }> = [];

          for (const seedV of chunk) {
            const verseId = insertedIdByKey.get(`${seedV.chapterNumber}:${seedV.verseNumber}`);
            if (!verseId) continue;

            for (const t of seedV.translations) {
              transBatch.push({
                verseId,
                language: t.language,
                translator: t.translator,
                text: t.text,
                license: t.license,
                isDefault: t.isDefault,
              });
            }
            for (const e of seedV.explanations) {
              expBatch.push({
                verseId,
                language: e.language,
                meaning: e.meaning,
                practicalApplication: e.practicalApplication,
                commentarySource: e.commentarySource,
                reviewStatus: 'verified',
              });
            }
            for (const slug of seedV.topics) {
              const topicId = topicIdBySlug.get(slug);
              if (topicId) vtBatch.push({ verseId, topicId });
            }
          }

          if (transBatch.length > 0) await db.insert(translations).values(transBatch);
          if (expBatch.length > 0) await db.insert(explanations).values(expBatch);
          if (vtBatch.length > 0) await db.insert(verseTopics).values(vtBatch).onConflictDoNothing();
        }
      }

      // Enrich any previously seeded verses that lack Swami Ramsukhdas Hindi or bhagwadgita.info attribution
      if (existingVerseRefs.length > 0 && existingVerseRefs.length < 701) {
        const existingIds = existingVerseRefs.map((v) => v.id);
        const existingTrans = await db
          .select({
            verseId: translations.verseId,
            language: translations.language,
            translator: translations.translator,
          })
          .from(translations)
          .where(inArray(translations.verseId, existingIds));

        const hasKey = new Set(existingTrans.map((t) => `${t.verseId}:${t.language}:${t.translator}`));
        const extraTrans: Array<{
          verseId: string;
          language: string;
          translator: string;
          text: string;
          license: string;
          isDefault: boolean;
        }> = [];

        for (const seedV of fullCorpus) {
          const verseId = existingByKey.get(`${seedV.chapterNumber}:${seedV.verseNumber}`);
          if (!verseId) continue;
          for (const t of seedV.translations) {
            if (!t.isDefault && !hasKey.has(`${verseId}:${t.language}:${t.translator}`)) {
              extraTrans.push({
                verseId,
                language: t.language,
                translator: t.translator,
                text: t.text,
                license: t.license,
                isDefault: false,
              });
            }
          }
        }
        if (extraTrans.length > 0) {
          await db.insert(translations).values(extraTrans);
        }
      }

      const existingJourneys = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(learningJourneys);
      if ((existingJourneys[0]?.count ?? 0) === 0) {
        await db.insert(learningJourneys).values(SEED_JOURNEYS).onConflictDoNothing();
      }

      seededSuccessfully = true;
    } catch (error) {
      console.error('Database scripture seed failed:', error);
      throw new Error('Unable to initialize scripture library.', { cause: error });
    } finally {
      seedInFlight = null;
    }
  })();

  return seedInFlight;
}

export async function getOrCreateProfile(
  firebaseUid: string,
  email: string,
  displayName?: string,
) {
  try {
    const normalizedEmail = email.toLowerCase();
    const role = normalizedEmail === DEFAULT_ADMIN_EMAIL ? 'admin' : 'user';
    const safeName = displayName?.trim() || normalizedEmail.split('@')[0] || 'Seeker';

    const [profile] = await db
      .insert(profiles)
      .values({
        firebaseUid,
        email: normalizedEmail,
        displayName: safeName,
        role,
      })
      .onConflictDoUpdate({
        target: profiles.firebaseUid,
        set: {
          email: normalizedEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Ensure default subscription & notification preferences exist
    await db
      .insert(subscriptions)
      .values({ userId: profile.id, tier: 'free', provider: 'razorpay', status: 'inactive' })
      .onConflictDoNothing();

    await db
      .insert(notificationPreferences)
      .values({ userId: profile.id, enabled: false, reminderTime: '07:00', timezone: 'Asia/Kolkata' })
      .onConflictDoNothing();

    return profile;
  } catch (error) {
    console.error('Database profile upsert failed:', error);
    throw new Error('Unable to load user profile.', { cause: error });
  }
}

export async function getAllChapters(): Promise<ChapterData[]> {
  try {
    await ensureScriptureSeeded();
    const rows = await db.select().from(chapters).orderBy(asc(chapters.chapterNumber));
    const counts = await db
      .select({
        chapterNumber: verses.chapterNumber,
        count: sql<number>`count(*)::int`,
      })
      .from(verses)
      .groupBy(verses.chapterNumber);

    const countMap = new Map(counts.map((c) => [c.chapterNumber, c.count]));
    return rows.map((r) => ({
      id: r.id,
      chapterNumber: r.chapterNumber,
      titleSanskrit: r.titleSanskrit,
      titleHindi: r.titleHindi,
      titleEnglish: r.titleEnglish,
      transliteration: r.transliteration,
      summaryEnglish: r.summaryEnglish,
      summaryHindi: r.summaryHindi,
      verseCount: r.verseCount,
      loadedVerseCount: countMap.get(r.chapterNumber) ?? 0,
      themeArtwork: (r.themeArtwork as ArtworkKey) || 'flute',
    }));
  } catch (error) {
    console.error('Failed to query chapters:', error);
    throw new Error('Failed to load Bhagavad Gita chapters.', { cause: error });
  }
}

export async function getAllTopics(): Promise<TopicData[]> {
  try {
    await ensureScriptureSeeded();
    const rows = await db.select().from(topics).orderBy(asc(topics.nameEnglish));
    return rows.map((t) => ({
      id: t.id,
      slug: t.slug,
      nameEnglish: t.nameEnglish,
      nameHindi: t.nameHindi,
      description: t.description,
    }));
  } catch (error) {
    console.error('Failed to query topics:', error);
    throw new Error('Failed to load topics.', { cause: error });
  }
}

export async function getAllVerses(chapterFilter?: number): Promise<VerseData[]> {
  try {
    await ensureScriptureSeeded();
    const verseRows = chapterFilter
      ? await db
          .select()
          .from(verses)
          .where(eq(verses.chapterNumber, chapterFilter))
          .orderBy(asc(verses.canonicalIndex))
      : await db.select().from(verses).orderBy(asc(verses.canonicalIndex));

    if (verseRows.length === 0) return [];

    const verseIds = verseRows.map((v) => v.id);
    const [transRows, expRows, vtRows, topicRows] = await Promise.all([
      db.select().from(translations).where(inArray(translations.verseId, verseIds)),
      db.select().from(explanations).where(inArray(explanations.verseId, verseIds)),
      db.select().from(verseTopics).where(inArray(verseTopics.verseId, verseIds)),
      db.select().from(topics),
    ]);

    const topicSlugById = new Map(topicRows.map((t) => [t.id, t.slug]));
    const transByVerse = new Map<string, VerseData['translations']>();
    const expByVerse = new Map<string, VerseData['explanations']>();
    const topicsByVerse = new Map<string, string[]>();

    for (const t of transRows) {
      const arr = transByVerse.get(t.verseId) ?? [];
      arr.push({
        id: t.id,
        language: t.language === 'hi' ? 'hi' : 'en',
        translator: t.translator,
        text: t.text,
        license: t.license,
        isDefault: t.isDefault,
      });
      transByVerse.set(t.verseId, arr);
    }

    for (const e of expRows) {
      const arr = expByVerse.get(e.verseId) ?? [];
      arr.push({
        id: e.id,
        language: e.language === 'hi' ? 'hi' : 'en',
        meaning: e.meaning,
        practicalApplication: e.practicalApplication,
        commentarySource: e.commentarySource,
        reviewStatus: e.reviewStatus,
      });
      expByVerse.set(e.verseId, arr);
    }

    for (const vt of vtRows) {
      const slug = topicSlugById.get(vt.topicId);
      if (!slug) continue;
      const arr = topicsByVerse.get(vt.verseId) ?? [];
      arr.push(slug);
      topicsByVerse.set(vt.verseId, arr);
    }

    return verseRows.map((v) => ({
      id: v.id,
      chapterNumber: v.chapterNumber,
      verseNumber: v.verseNumber,
      canonicalIndex: v.canonicalIndex,
      sanskrit: v.sanskrit,
      transliteration: v.transliteration,
      speaker: v.speaker,
      artworkKey: (v.artworkKey as ArtworkKey) || 'flute',
      reviewStatus: v.reviewStatus,
      sourceAttribution: v.sourceAttribution,
      translations: transByVerse.get(v.id) ?? [],
      explanations: expByVerse.get(v.id) ?? [],
      topics: topicsByVerse.get(v.id) ?? [],
    }));
  } catch (error) {
    console.error('Failed to query verses:', error);
    throw new Error('Failed to load Bhagavad Gita verses.', { cause: error });
  }
}

export async function getAllLearningJourneys(): Promise<LearningJourneyData[]> {
  try {
    await ensureScriptureSeeded();
    const rows = await db.select().from(learningJourneys).orderBy(asc(learningJourneys.durationDays));
    return rows.map((j) => ({
      id: j.id,
      slug: j.slug,
      titleEnglish: j.titleEnglish,
      titleHindi: j.titleHindi,
      descriptionEnglish: j.descriptionEnglish,
      descriptionHindi: j.descriptionHindi,
      durationDays: j.durationDays,
      isPremium: j.isPremium,
      steps: j.steps,
    }));
  } catch (error) {
    console.error('Failed to query learning journeys:', error);
    throw new Error('Failed to load learning journeys.', { cause: error });
  }
}

export async function getOrCreateDailyVerse(isoDate: string = formatIsoDate()) {
  try {
    await ensureScriptureSeeded();
    const allVerses = await getAllVerses();
    const existing = await db.select().from(dailyVerses).where(eq(dailyVerses.date, isoDate));

    if (existing[0]) {
      const matchedVerse = allVerses.find((v) => v.id === existing[0].verseId) ?? allVerses[0];
      return {
        date: existing[0].date,
        verse: matchedVerse,
        reflectionEnglish: existing[0].reflectionEnglish,
        reflectionHindi: existing[0].reflectionHindi,
        applicationEnglish: existing[0].applicationEnglish,
        applicationHindi: existing[0].applicationHindi,
      };
    }

    const chosen = selectDailyVerse(allVerses, isoDate);
    if (!chosen) return null;

    const enExp = chosen.explanations.find((e) => e.language === 'en');
    const hiExp = chosen.explanations.find((e) => e.language === 'hi');

    const [created] = await db
      .insert(dailyVerses)
      .values({
        date: isoDate,
        verseId: chosen.id,
        reflectionEnglish: enExp?.meaning ?? chosen.translations[0]?.text ?? '',
        reflectionHindi: hiExp?.meaning ?? '',
        applicationEnglish: enExp?.practicalApplication ?? '',
        applicationHindi: hiExp?.practicalApplication ?? '',
      })
      .onConflictDoNothing()
      .returning();

    return {
      date: created?.date ?? isoDate,
      verse: chosen,
      reflectionEnglish: created?.reflectionEnglish ?? enExp?.meaning ?? '',
      reflectionHindi: created?.reflectionHindi ?? hiExp?.meaning ?? '',
      applicationEnglish: created?.applicationEnglish ?? enExp?.practicalApplication ?? '',
      applicationHindi: created?.applicationHindi ?? hiExp?.practicalApplication ?? '',
    };
  } catch (error) {
    console.error('Failed to fetch daily verse:', error);
    throw new Error('Failed to load daily verse.', { cause: error });
  }
}

export async function getUserFullState(userId: string) {
  try {
    const [
      [profile],
      [sub],
      [notif],
      bmRows,
      likeRows,
      progressRows,
      historyRows,
      journalRows,
      journeyProgRows,
      convRows,
      usageRows,
      lastSeqRows,
    ] = await Promise.all([
      db.select().from(profiles).where(eq(profiles.id, userId)),
      db.select().from(subscriptions).where(eq(subscriptions.userId, userId)),
      db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, userId)),
      db
        .select({
          chapterNumber: verses.chapterNumber,
          verseNumber: verses.verseNumber,
          verseId: bookmarks.verseId,
        })
        .from(bookmarks)
        .innerJoin(verses, eq(bookmarks.verseId, verses.id))
        .where(eq(bookmarks.userId, userId)),
      db
        .select({
          chapterNumber: verses.chapterNumber,
          verseNumber: verses.verseNumber,
          verseId: likes.verseId,
        })
        .from(likes)
        .innerJoin(verses, eq(likes.verseId, verses.id))
        .where(eq(likes.userId, userId)),
      db.select().from(readingProgress).where(eq(readingProgress.userId, userId)),
      db
        .select({ readDate: readingHistory.readDate })
        .from(readingHistory)
        .where(eq(readingHistory.userId, userId)),
      db
        .select()
        .from(journals)
        .where(eq(journals.userId, userId))
        .orderBy(desc(journals.createdAt)),
      db
        .select({
          slug: learningJourneys.slug,
          completedDays: journeyProgress.completedDays,
        })
        .from(journeyProgress)
        .innerJoin(learningJourneys, eq(journeyProgress.journeyId, learningJourneys.id))
        .where(eq(journeyProgress.userId, userId)),
      db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.userId, userId))
        .orderBy(desc(aiConversations.updatedAt))
        .limit(10),
      db
        .select()
        .from(usageLimits)
        .where(and(eq(usageLimits.userId, userId), eq(usageLimits.date, formatIsoDate()))),
      db
        .select({
          chapterNumber: verses.chapterNumber,
          verseNumber: verses.verseNumber,
        })
        .from(readingHistory)
        .innerJoin(verses, eq(readingHistory.verseId, verses.id))
        .where(and(eq(readingHistory.userId, userId), eq(readingHistory.mode, 'sequential')))
        .orderBy(desc(readingHistory.createdAt))
        .limit(1),
    ]);

    const convIds = convRows.map((c) => c.id);
    const msgRows =
      convIds.length > 0
        ? await db
            .select()
            .from(aiMessages)
            .where(inArray(aiMessages.conversationId, convIds))
            .orderBy(asc(aiMessages.createdAt))
        : [];

    const msgsByConv = new Map<string, typeof msgRows>();
    for (const m of msgRows) {
      const list = msgsByConv.get(m.conversationId) ?? [];
      list.push(m);
      msgsByConv.set(m.conversationId, list);
    }

    const journeyCompletedDays: Record<string, number[]> = {};
    for (const jp of journeyProgRows) {
      journeyCompletedDays[jp.slug] = jp.completedDays;
    }

    return {
      profile,
      subscription: sub ?? { tier: 'free', status: 'inactive', provider: 'razorpay' },
      notifications: notif ?? {
        enabled: false,
        reminderTime: '07:00',
        timezone: 'Asia/Kolkata',
        dailyVerseAlert: true,
        journeyAlert: true,
      },
      bookmarks: bmRows.map((b) => `${b.chapterNumber}:${b.verseNumber}`),
      likes: likeRows.map((l) => `${l.chapterNumber}:${l.verseNumber}`),
      readVerses: progressRows.map((p) => `${p.chapterNumber}:${p.verseNumber}`),
      readingDates: Array.from(new Set(historyRows.map((h) => h.readDate))),
      journals: journalRows.map((j) => ({
        id: j.id,
        verseId: j.verseId,
        verseRef: j.verseRef,
        title: j.title,
        content: j.content,
        mood: j.mood,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      })),
      journeyCompletedDays,
      conversations: convRows.map((c) => ({
        id: c.id,
        title: c.title,
        language: c.language === 'hi' ? 'hi' : 'en',
        updatedAt: c.updatedAt.toISOString(),
        messages: (msgsByConv.get(c.id) ?? []).map((m) => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          citedVerses: m.citedVerses,
          createdAt: m.createdAt.toISOString(),
        })),
      })),
      aiQuestionsUsedToday: usageRows[0]?.aiQuestionsUsed ?? 0,
      lastSequentialVerse: lastSeqRows[0] ?? null,
    };
  } catch (error) {
    console.error('Failed to load user state:', error);
    throw new Error('Failed to load your GitaScroll library.', { cause: error });
  }
}

export async function toggleBookmarkDb(userId: string, chapterNumber: number, verseNumber: number) {
  try {
    const [verse] = await db
      .select({ id: verses.id })
      .from(verses)
      .where(and(eq(verses.chapterNumber, chapterNumber), eq(verses.verseNumber, verseNumber)));
    if (!verse) throw new Error('Verse not found.');

    const existing = await db
      .select()
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.verseId, verse.id)));

    if (existing.length > 0) {
      await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
      return { bookmarked: false };
    } else {
      await db.insert(bookmarks).values({ userId, verseId: verse.id }).onConflictDoNothing();
      return { bookmarked: true };
    }
  } catch (error) {
    console.error('Bookmark toggle failed:', error);
    throw new Error('Failed to update bookmark.', { cause: error });
  }
}

export async function toggleLikeDb(userId: string, chapterNumber: number, verseNumber: number) {
  try {
    const [verse] = await db
      .select({ id: verses.id })
      .from(verses)
      .where(and(eq(verses.chapterNumber, chapterNumber), eq(verses.verseNumber, verseNumber)));
    if (!verse) throw new Error('Verse not found.');

    const existing = await db
      .select()
      .from(likes)
      .where(and(eq(likes.userId, userId), eq(likes.verseId, verse.id)));

    if (existing.length > 0) {
      await db.delete(likes).where(eq(likes.id, existing[0].id));
      return { liked: false };
    } else {
      await db.insert(likes).values({ userId, verseId: verse.id }).onConflictDoNothing();
      return { liked: true };
    }
  } catch (error) {
    console.error('Like toggle failed:', error);
    throw new Error('Failed to update like.', { cause: error });
  }
}

export async function recordVerseReadDb(
  userId: string,
  chapterNumber: number,
  verseNumber: number,
  mode: string,
) {
  try {
    const today = formatIsoDate();
    await db
      .insert(readingProgress)
      .values({ userId, chapterNumber, verseNumber, completed: true })
      .onConflictDoUpdate({
        target: [readingProgress.userId, readingProgress.chapterNumber, readingProgress.verseNumber],
        set: { completed: true, updatedAt: new Date() },
      });

    const [verse] = await db
      .select({ id: verses.id })
      .from(verses)
      .where(and(eq(verses.chapterNumber, chapterNumber), eq(verses.verseNumber, verseNumber)));

    if (verse) {
      await db.insert(readingHistory).values({
        userId,
        verseId: verse.id,
        mode,
        readDate: today,
      });
    }

    await db
      .update(profiles)
      .set({ lastActiveDate: today, updatedAt: new Date() })
      .where(eq(profiles.id, userId));
  } catch (error) {
    console.error('Reading progress record failed:', error);
    throw new Error('Failed to record reading progress.', { cause: error });
  }
}

export async function createJournalDb(
  userId: string,
  data: { title: string; content: string; mood: string; verseRef?: string | null },
) {
  try {
    const [entry] = await db
      .insert(journals)
      .values({
        userId,
        title: data.title,
        content: data.content,
        mood: data.mood,
        verseRef: data.verseRef ?? null,
      })
      .returning();

    return {
      id: entry.id,
      verseId: entry.verseId,
      verseRef: entry.verseRef,
      title: entry.title,
      content: entry.content,
      mood: entry.mood,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Create journal failed:', error);
    throw new Error('Failed to save reflection.', { cause: error });
  }
}

export async function updateJournalDb(
  userId: string,
  journalId: string,
  data: { title: string; content: string; mood: string; verseRef?: string | null },
) {
  try {
    const [updated] = await db
      .update(journals)
      .set({
        title: data.title,
        content: data.content,
        mood: data.mood,
        verseRef: data.verseRef ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(journals.id, journalId), eq(journals.userId, userId)))
      .returning();

    if (!updated) return null;
    return {
      id: updated.id,
      title: updated.title,
      content: updated.content,
      mood: updated.mood,
      verseRef: updated.verseRef ?? null,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Update journal failed:', error);
    throw new Error('Failed to update reflection.', { cause: error });
  }
}

export async function deleteJournalDb(userId: string, journalId: string) {
  try {
    await db
      .delete(journals)
      .where(and(eq(journals.id, journalId), eq(journals.userId, userId)));
  } catch (error) {
    console.error('Delete journal failed:', error);
    throw new Error('Failed to delete reflection.', { cause: error });
  }
}

export async function toggleJourneyDayDb(userId: string, slug: string, day: number) {
  try {
    const [journey] = await db
      .select()
      .from(learningJourneys)
      .where(eq(learningJourneys.slug, slug));
    if (!journey) throw new Error('Journey not found.');

    const [existing] = await db
      .select()
      .from(journeyProgress)
      .where(and(eq(journeyProgress.userId, userId), eq(journeyProgress.journeyId, journey.id)));

    const currentSet = new Set(existing?.completedDays ?? []);
    if (currentSet.has(day)) {
      currentSet.delete(day);
    } else {
      currentSet.add(day);
    }
    const nextDays = Array.from(currentSet).sort((a, b) => a - b);

    await db
      .insert(journeyProgress)
      .values({
        userId,
        journeyId: journey.id,
        completedDays: nextDays,
        currentDay: Math.min(journey.durationDays, nextDays.length + 1),
      })
      .onConflictDoUpdate({
        target: [journeyProgress.userId, journeyProgress.journeyId],
        set: {
          completedDays: nextDays,
          currentDay: Math.min(journey.durationDays, nextDays.length + 1),
          updatedAt: new Date(),
        },
      });

    return nextDays;
  } catch (error) {
    console.error('Journey progress update failed:', error);
    throw new Error('Failed to update learning journey progress.', { cause: error });
  }
}

export async function updateProfilePreferencesDb(
  userId: string,
  updates: {
    displayName?: string;
    appLanguage?: string;
    displayLanguages?: string[];
    interests?: string[];
    theme?: string;
    fontSize?: number;
    dailyGoal?: number;
    onboardingCompleted?: boolean;
    notifications?: {
      enabled: boolean;
      reminderTime: string;
      timezone: string;
      dailyVerseAlert: boolean;
      journeyAlert: boolean;
    };
  },
) {
  try {
    const { notifications, ...profileFields } = updates;
    if (Object.keys(profileFields).length > 0) {
      await db
        .update(profiles)
        .set({ ...profileFields, updatedAt: new Date() })
        .where(eq(profiles.id, userId));
    }

    if (notifications) {
      await db
        .insert(notificationPreferences)
        .values({ userId, ...notifications, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: notificationPreferences.userId,
          set: { ...notifications, updatedAt: new Date() },
        });
    }
  } catch (error) {
    console.error('Update profile preferences failed:', error);
    throw new Error('Failed to save preferences.', { cause: error });
  }
}

export async function getUserEntitlementDb(userId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId));
  const notExpired = !sub?.expiresAt || sub.expiresAt > new Date();
  const isPremium = sub?.tier === 'premium' && sub?.status === 'active' && notExpired;
  return getPlanLimitsByEntitlement(isPremium, sub?.entitlementId);
}

export async function checkAndIncrementAiUsageDb(userId: string) {
  try {
    const today = formatIsoDate();
    const entitlement = await getUserEntitlementDb(userId);
    const { isPremium, aiDailyLimit: dailyLimit } = entitlement;

    const [current] = await db
      .select()
      .from(usageLimits)
      .where(and(eq(usageLimits.userId, userId), eq(usageLimits.date, today)));

    const used = current?.aiQuestionsUsed ?? 0;
    if (used >= dailyLimit) {
      return { allowed: false, used, limit: dailyLimit, isPremium };
    }

    await db
      .insert(usageLimits)
      .values({ userId, date: today, aiQuestionsUsed: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [usageLimits.userId, usageLimits.date],
        set: { aiQuestionsUsed: used + 1, updatedAt: new Date() },
      });

    return { allowed: true, used: used + 1, limit: dailyLimit, isPremium };
  } catch (error) {
    console.error('Usage limit check failed:', error);
    throw new Error('Failed to check AI usage allowance.', { cause: error });
  }
}

export async function upsertSubscriptionByFirebaseUidDb(
  firebaseUid: string,
  params: {
    active: boolean;
    entitlementId: string;
    expiresAt: string | null;
    provider?: 'razorpay' | 'revenuecat';
  },
) {
  try {
    const provider = params.provider ?? 'razorpay';
    const [profile] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.firebaseUid, firebaseUid));
    if (!profile) {
      return { updated: false as const };
    }

    const expiresAtDate = params.expiresAt ? new Date(params.expiresAt) : null;
    const validExpiresAt =
      expiresAtDate && Number.isFinite(expiresAtDate.getTime()) ? expiresAtDate : null;

    await db
      .insert(subscriptions)
      .values({
        userId: profile.id,
        tier: params.active ? 'premium' : 'free',
        provider,
        entitlementId: params.entitlementId,
        status: params.active ? 'active' : 'inactive',
        expiresAt: validExpiresAt,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: subscriptions.userId,
        set: {
          tier: params.active ? 'premium' : 'free',
          provider,
          entitlementId: params.entitlementId,
          status: params.active ? 'active' : 'inactive',
          expiresAt: validExpiresAt,
          updatedAt: new Date(),
        },
      });

    return { updated: true as const };
  } catch (error) {
    console.error('Upsert subscription failed:', error);
    throw new Error('Failed to save subscription state.', { cause: error });
  }
}

export async function saveAiExchangeDb(
  userId: string,
  conversationId: string | undefined,
  question: string,
  answer: string,
  citedVerses: CitedVerseMeta[],
  language: string,
) {
  try {
    let convId = conversationId;
    if (convId) {
      const [existing] = await db
        .select()
        .from(aiConversations)
        .where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, userId)));
      if (!existing) convId = undefined;
    }

    if (!convId) {
      const title = question.length > 60 ? `${question.slice(0, 57)}...` : question;
      const [created] = await db
        .insert(aiConversations)
        .values({ userId, title, language })
        .returning();
      convId = created.id;
    } else {
      await db
        .update(aiConversations)
        .set({ updatedAt: new Date() })
        .where(eq(aiConversations.id, convId));
    }

    await db.insert(aiMessages).values([
      {
        conversationId: convId,
        role: 'user',
        content: question,
        citedVerses: [],
      },
      {
        conversationId: convId,
        role: 'assistant',
        content: answer,
        citedVerses,
      },
    ]);

    return convId;
  } catch (error) {
    console.error('Failed to persist AI conversation:', error);
    throw new Error('Failed to save conversation.', { cause: error });
  }
}

export async function importValidatedVersesDb(records: ImportedVerseRecord[]) {
  try {
    await ensureScriptureSeeded();
    const chapterRows = await db.select().from(chapters);
    const chapterIdByNum = new Map(chapterRows.map((c) => [c.chapterNumber, c.id]));
    const topicRows = await db.select().from(topics);
    const topicIdBySlug = new Map(topicRows.map((t) => [t.slug, t.id]));

    let importedCount = 0;

    for (const rec of records) {
      const chapterId = chapterIdByNum.get(rec.chapterNumber);
      if (!chapterId) continue;

      const canonicalIndex = computeCanonicalIndex(rec.chapterNumber, rec.verseNumber);
      const [upserted] = await db
        .insert(verses)
        .values({
          chapterId,
          chapterNumber: rec.chapterNumber,
          verseNumber: rec.verseNumber,
          canonicalIndex,
          sanskrit: rec.sanskrit,
          transliteration: rec.transliteration,
          speaker: rec.speaker,
          artworkKey: chapterRows.find((c) => c.chapterNumber === rec.chapterNumber)?.themeArtwork ?? 'flute',
          reviewStatus: 'verified',
          sourceAttribution: `${rec.translatorEnglish} (${rec.license})`,
        })
        .onConflictDoUpdate({
          target: [verses.chapterNumber, verses.verseNumber],
          set: {
            sanskrit: rec.sanskrit,
            transliteration: rec.transliteration,
            speaker: rec.speaker,
            sourceAttribution: `${rec.translatorEnglish} (${rec.license})`,
          },
        })
        .returning();

      if (!upserted) continue;

      await db.delete(translations).where(eq(translations.verseId, upserted.id));
      await db.insert(translations).values([
        {
          verseId: upserted.id,
          language: 'en',
          translator: rec.translatorEnglish,
          text: rec.englishTranslation,
          license: rec.license,
          isDefault: true,
        },
        {
          verseId: upserted.id,
          language: 'hi',
          translator: rec.translatorHindi,
          text: rec.hindiTranslation,
          license: rec.license,
          isDefault: true,
        },
      ]);

      await db.delete(explanations).where(eq(explanations.verseId, upserted.id));
      await db.insert(explanations).values([
        {
          verseId: upserted.id,
          language: 'en',
          meaning: rec.meaningEnglish,
          practicalApplication: rec.applicationEnglish,
          commentarySource: rec.translatorEnglish,
          reviewStatus: 'verified',
        },
        {
          verseId: upserted.id,
          language: 'hi',
          meaning: rec.meaningHindi ?? rec.hindiTranslation,
          practicalApplication:
            rec.applicationHindi ?? 'इस श्लोक पर शांत मन से चिंतन करें और आज के व्यवहार में उतारें।',
          commentarySource: rec.translatorHindi,
          reviewStatus: 'verified',
        },
      ]);

      for (const slug of rec.topics) {
        const topicId = topicIdBySlug.get(slug);
        if (topicId) {
          await db
            .insert(verseTopics)
            .values({ verseId: upserted.id, topicId })
            .onConflictDoNothing();
        }
      }

      importedCount++;
    }

    return { importedCount };
  } catch (error) {
    console.error('Scripture import DB write failed:', error);
    throw new Error('Failed to import scripture verses into database.', { cause: error });
  }
}

export async function deleteUserAccountDb(userId: string) {
  try {
    await db.delete(profiles).where(eq(profiles.id, userId));
  } catch (error) {
    console.error('Account deletion failed:', error);
    throw new Error('Failed to delete account.', { cause: error });
  }
}
