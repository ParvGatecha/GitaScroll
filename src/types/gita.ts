// src/types/gita.ts

export type AppLanguage = 'en' | 'hi';
export type DisplayLanguage = 'sa' | 'hi' | 'en';
export type AudioLanguage = 'sa' | 'hi' | 'en' | 'sa-en' | 'sa-hi';
export type AudioVoiceName = 'Kore' | 'Charon' | 'Zephyr' | 'Puck';
export type ReadingTheme = 'dark' | 'light' | 'parchment';
export type NavTab = 'discover' | 'read' | 'daily' | 'ask' | 'profile';
export type FeedMode = 'discover' | 'sequential' | 'daily';

export type ArtworkKey = 'flute' | 'chariot' | 'lotus' | 'cosmos' | 'lamp';

export interface ChapterData {
  id: string;
  chapterNumber: number;
  titleSanskrit: string;
  titleHindi: string;
  titleEnglish: string;
  transliteration: string;
  summaryEnglish: string;
  summaryHindi: string;
  verseCount: number;
  loadedVerseCount?: number;
  themeArtwork: ArtworkKey;
}

export interface TranslationItem {
  id?: string;
  language: 'en' | 'hi';
  translator: string;
  text: string;
  license: string;
  isDefault: boolean;
}

export interface ExplanationItem {
  id?: string;
  language: 'en' | 'hi';
  meaning: string;
  practicalApplication: string;
  commentarySource: string;
  reviewStatus?: string;
}

export interface VerseData {
  id: string;
  chapterNumber: number;
  verseNumber: number;
  canonicalIndex: number;
  sanskrit: string;
  transliteration: string;
  speaker: string;
  artworkKey: ArtworkKey;
  reviewStatus: string;
  sourceAttribution: string;
  translations: TranslationItem[];
  explanations: ExplanationItem[];
  topics: string[];
}

export interface TopicData {
  id?: string;
  slug: string;
  nameEnglish: string;
  nameHindi: string;
  description: string;
}

export interface JourneyStepData {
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

export interface LearningJourneyData {
  id: string;
  slug: string;
  titleEnglish: string;
  titleHindi: string;
  descriptionEnglish: string;
  descriptionHindi: string;
  durationDays: number;
  isPremium: boolean;
  steps: JourneyStepData[];
}

export interface CitedVerse {
  chapterNumber: number;
  verseNumber: number;
  sanskrit: string;
  english: string;
  hindi: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citedVerses: CitedVerse[];
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  language: AppLanguage;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface JournalEntry {
  id: string;
  verseId?: string | null;
  verseRef?: string | null;
  title: string;
  content: string;
  mood: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSettings {
  enabled: boolean;
  reminderTime: string;
  timezone: string;
  dailyVerseAlert: boolean;
  journeyAlert: boolean;
}

export interface UserPreferences {
  appLanguage: AppLanguage;
  displayLanguages: DisplayLanguage[];
  audioLanguage: AudioLanguage;
  audioVoice: AudioVoiceName;
  audioAutoScroll: boolean;
  interests: string[];
  theme: ReadingTheme;
  fontSize: number;
  dailyGoal: number;
  onboardingCompleted: boolean;
  notifications: NotificationSettings;
}

export interface VerseRef {
  chapterNumber: number;
  verseNumber: number;
}

export interface FeedPositionState {
  mode: FeedMode;
  lastSequentialVerse: VerseRef | null;
  lastDiscoverVerse: VerseRef | null;
  activeTab: NavTab;
  readerChapter: number | null;
}

export interface UserLibraryState {
  bookmarks: string[]; // "chapter:verse" keys
  likes: string[]; // "chapter:verse" keys
  readVerses: string[]; // "chapter:verse" keys
  readingDates: string[]; // YYYY-MM-DD dates
  journeyCompletedDays: Record<string, number[]>; // slug -> day numbers
  journals: JournalEntry[];
}

export interface ImportValidationIssue {
  row: number;
  field: string;
  message: string;
}

export interface ImportValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  duplicateCount: number;
  chaptersCovered: number[];
  issues: ImportValidationIssue[];
  parsedVerses: ImportedVerseRecord[];
}

export interface ImportedVerseRecord {
  chapterNumber: number;
  verseNumber: number;
  sanskrit: string;
  transliteration: string;
  speaker: string;
  englishTranslation: string;
  hindiTranslation: string;
  translatorEnglish: string;
  translatorHindi: string;
  license: string;
  meaningEnglish: string;
  applicationEnglish: string;
  meaningHindi?: string;
  applicationHindi?: string;
  topics: string[];
}
