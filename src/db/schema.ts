// src/db/schema.ts
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  firebaseUid: text('firebase_uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Seeker'),
  role: text('role').notNull().default('user'),
  appLanguage: text('app_language').notNull().default('en'),
  displayLanguages: jsonb('display_languages').$type<string[]>().notNull().default(['sa', 'hi', 'en']),
  interests: jsonb('interests').$type<string[]>().notNull().default(['peace', 'karma']),
  theme: text('theme').notNull().default('dark'),
  fontSize: integer('font_size').notNull().default(18),
  dailyGoal: integer('daily_goal').notNull().default(5),
  streakDays: integer('streak_days').notNull().default(1),
  lastActiveDate: text('last_active_date'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chapters = pgTable('chapters', {
  id: uuid('id').defaultRandom().primaryKey(),
  chapterNumber: integer('chapter_number').notNull().unique(),
  titleSanskrit: text('title_sanskrit').notNull(),
  titleHindi: text('title_hindi').notNull(),
  titleEnglish: text('title_english').notNull(),
  transliteration: text('transliteration').notNull(),
  summaryEnglish: text('summary_english').notNull(),
  summaryHindi: text('summary_hindi').notNull(),
  verseCount: integer('verse_count').notNull(),
  themeArtwork: text('theme_artwork').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const verses = pgTable(
  'verses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    chapterId: uuid('chapter_id')
      .references(() => chapters.id, { onDelete: 'cascade' })
      .notNull(),
    chapterNumber: integer('chapter_number').notNull(),
    verseNumber: integer('verse_number').notNull(),
    canonicalIndex: integer('canonical_index').notNull().unique(),
    sanskrit: text('sanskrit').notNull(),
    transliteration: text('transliteration').notNull(),
    speaker: text('speaker').notNull().default('Sri Krishna'),
    artworkKey: text('artwork_key').notNull().default('flute'),
    reviewStatus: text('review_status').notNull().default('verified'),
    sourceAttribution: text('source_attribution').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('verses_chapter_verse_idx').on(table.chapterNumber, table.verseNumber),
    index('verses_chapter_idx').on(table.chapterNumber),
  ],
);

export const translations = pgTable(
  'translations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    language: text('language').notNull(),
    translator: text('translator').notNull(),
    text: text('text').notNull(),
    license: text('license').notNull().default('Public Domain / CC0'),
    isDefault: boolean('is_default').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('translations_verse_lang_idx').on(table.verseId, table.language)],
);

export const explanations = pgTable(
  'explanations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    language: text('language').notNull(),
    meaning: text('meaning').notNull(),
    practicalApplication: text('practical_application').notNull(),
    commentarySource: text('commentary_source').notNull(),
    reviewStatus: text('review_status').notNull().default('verified'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('explanations_verse_lang_idx').on(table.verseId, table.language)],
);

export const topics = pgTable('topics', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  nameEnglish: text('name_english').notNull(),
  nameHindi: text('name_hindi').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const verseTopics = pgTable(
  'verse_topics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    topicId: uuid('topic_id')
      .references(() => topics.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [uniqueIndex('verse_topics_unique_idx').on(table.verseId, table.topicId)],
);

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    note: text('note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('bookmarks_user_verse_idx').on(table.userId, table.verseId)],
);

export const likes = pgTable(
  'likes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('likes_user_verse_idx').on(table.userId, table.verseId)],
);

export const readingProgress = pgTable(
  'reading_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    chapterNumber: integer('chapter_number').notNull(),
    verseNumber: integer('verse_number').notNull(),
    completed: boolean('completed').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('reading_progress_user_cv_idx').on(
      table.userId,
      table.chapterNumber,
      table.verseNumber,
    ),
  ],
);

export const readingHistory = pgTable(
  'reading_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    verseId: uuid('verse_id')
      .references(() => verses.id, { onDelete: 'cascade' })
      .notNull(),
    mode: text('mode').notNull().default('discover'),
    readDate: text('read_date').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reading_history_user_date_idx').on(table.userId, table.readDate)],
);

export const dailyVerses = pgTable('daily_verses', {
  id: uuid('id').defaultRandom().primaryKey(),
  date: text('date').notNull().unique(),
  verseId: uuid('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  reflectionEnglish: text('reflection_english').notNull(),
  reflectionHindi: text('reflection_hindi').notNull(),
  applicationEnglish: text('application_english').notNull(),
  applicationHindi: text('application_hindi').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const journals = pgTable(
  'journals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    verseId: uuid('verse_id').references(() => verses.id, { onDelete: 'set null' }),
    verseRef: text('verse_ref'),
    title: text('title').notNull(),
    content: text('content').notNull(),
    mood: text('mood').notNull().default('Reflective'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('journals_user_idx').on(table.userId)],
);

export const aiConversations = pgTable(
  'ai_conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    language: text('language').notNull().default('en'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_conversations_user_idx').on(table.userId)],
);

export interface CitedVerseMeta {
  chapterNumber: number;
  verseNumber: number;
  sanskrit: string;
  english: string;
  hindi: string;
}

export const aiMessages = pgTable(
  'ai_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .references(() => aiConversations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    content: text('content').notNull(),
    citedVerses: jsonb('cited_verses').$type<CitedVerseMeta[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ai_messages_conv_idx').on(table.conversationId)],
);

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  tier: text('tier').notNull().default('free'),
  provider: text('provider').notNull().default('revenuecat'),
  entitlementId: text('entitlement_id'),
  status: text('status').notNull().default('inactive'),
  expiresAt: timestamp('expires_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usageLimits = pgTable(
  'usage_limits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(),
    aiQuestionsUsed: integer('ai_questions_used').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('usage_limits_user_date_idx').on(table.userId, table.date)],
);

export const notificationPreferences = pgTable('notification_preferences', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  enabled: boolean('enabled').notNull().default(false),
  reminderTime: text('reminder_time').notNull().default('07:00'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  dailyVerseAlert: boolean('daily_verse_alert').notNull().default(true),
  journeyAlert: boolean('journey_alert').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export interface JourneyStep {
  day: number;
  titleEnglish: string;
  titleHindi: string;
  chapterNumber: number;
  verseNumber: number;
  reflectionEnglish: string;
  reflectionHindi: string;
  practiceEnglish: string;
  practiceHindi: string;
}

export const learningJourneys = pgTable('learning_journeys', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  titleEnglish: text('title_english').notNull(),
  titleHindi: text('title_hindi').notNull(),
  descriptionEnglish: text('description_english').notNull(),
  descriptionHindi: text('description_hindi').notNull(),
  durationDays: integer('duration_days').notNull(),
  isPremium: boolean('is_premium').notNull().default(false),
  steps: jsonb('steps').$type<JourneyStep[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const journeyProgress = pgTable(
  'journey_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    journeyId: uuid('journey_id')
      .references(() => learningJourneys.id, { onDelete: 'cascade' })
      .notNull(),
    completedDays: jsonb('completed_days').$type<number[]>().notNull().default([]),
    currentDay: integer('current_day').notNull().default(1),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('journey_progress_user_journey_idx').on(table.userId, table.journeyId)],
);
