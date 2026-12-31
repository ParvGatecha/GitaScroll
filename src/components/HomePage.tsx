// src/components/HomePage.tsx
// Flagship editorial homepage for GitaScroll — warm ivory, deep forest green,
// muted saffron & gold, calm typography, interactive verse preview, 18 chapters,
// Verse of the Day, Ask Krishna AI intro, Daily Habit preview, AEO FAQ, and Final CTA.
import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  History,
  MessageCircle,
  NotebookPen,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { ChapterData, VerseData } from '../types/gita.ts';
import { navigateTo } from '../lib/router.ts';
import { calculateChapterProgress, calculateReadingStreak } from '../utils/readingStats.ts';

interface HomePageProps {
  chapters: ChapterData[];
  verses: VerseData[];
  daily: {
    date: string;
    verse: VerseData;
    reflectionEnglish: string;
    reflectionHindi: string;
    applicationEnglish: string;
    applicationHindi: string;
  } | null;
  bookmarks: string[];
  readVerses: string[];
  readingDates: string[];
  journalsCount: number;
  dailyGoal: number;
  onToggleBookmark: (v: VerseData) => void;
  onShareVerse: (v: VerseData) => void;
  onAskQuestion: (question: string) => void;
}

const HERO_PREVIEW_REFS = ['2:47', '2:48', '6:5', '6:35', '18:66'];

const ASK_PROMPTS = [
  'How do I overcome overthinking?',
  'How can I deal with failure?',
  'How do I find my purpose?',
  'How do I control my emotions?',
  'How do I let go of attachment?',
];

const HOME_FAQS = [
  {
    q: 'What is the Bhagavad Gita?',
    a: 'The Bhagavad Gita is a 701-verse Sanskrit dialogue between Prince Arjuna and Lord Krishna set within the Mahabharata. It explores duty (dharma), selfless action (karma yoga), devotion (bhakti), and clarity of mind (jnana) for everyday life.',
  },
  {
    q: 'How many verses are in the Bhagavad Gita?',
    a: 'The classical recension presented on GitaScroll contains 18 chapters and 701 verses in Sanskrit, paired with Hindi and English translations and practical life reflections.',
  },
  {
    q: 'What does the Bhagavad Gita say about karma?',
    a: 'In Chapter 2, Verse 47, Krishna teaches that you have the right to dedicated action alone, never to anxiety over its outcomes. Karma Yoga encourages sincere effort without attachment or inaction.',
  },
  {
    q: 'How can I apply Bhagavad Gita teachings in daily life?',
    a: 'Start small: read one verse each morning, notice where worry is tied to outcomes you cannot control, write a brief reflection, and return to stillness through steady practice.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  chapters,
  verses,
  daily,
  bookmarks,
  readVerses,
  readingDates,
  journalsCount,
  dailyGoal,
  onToggleBookmark,
  onShareVerse,
  onAskQuestion,
}) => {
  const [previewIdx, setPreviewIdx] = useState(0);

  const previewVerses = useMemo(() => {
    const picked = HERO_PREVIEW_REFS.map((ref) => {
      const [c, v] = ref.split(':').map(Number);
      return verses.find((item) => item.chapterNumber === c && item.verseNumber === v);
    }).filter((v): v is VerseData => Boolean(v));
    return picked.length > 0 ? picked : verses.slice(0, 5);
  }, [verses]);

  const activePreview = previewVerses[previewIdx % Math.max(1, previewVerses.length)] ?? null;
  const dailyVerse = daily?.verse ?? activePreview;
  const dailyEn = dailyVerse?.translations.find((t) => t.language === 'en')?.text ?? '';
  const dailyHi = dailyVerse?.translations.find((t) => t.language === 'hi')?.text ?? '';
  const dailyKey = dailyVerse ? `${dailyVerse.chapterNumber}:${dailyVerse.verseNumber}` : '';
  const dailyBookmarked = dailyKey ? bookmarks.includes(dailyKey) : false;

  const streak = calculateReadingStreak(readingDates);
  const progressPct = Math.min(100, Math.round((readVerses.length / Math.max(1, dailyGoal)) * 100));

  const go = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigateTo(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* SECTION 1: EDITORIAL HERO */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-hero-tint)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-20 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-sky-400/15 blur-3xl"
        />
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-saffron)]">
              <span className="h-px w-6 bg-[var(--accent-saffron)]" />
              Ancient Wisdom · Modern Experience
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[var(--text-primary)]">
              Find clarity in the wisdom of the Gita.
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Explore 701 timeless verses across 18 chapters, discover their meaning in Sanskrit,
              Hindi, and English, and find grounded guidance for life’s questions.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="/discover"
                onClick={(e) => go(e, '/discover')}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-semibold hover:bg-[var(--brand-forest-hover)] transition-colors"
              >
                Start Exploring
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/ask-krishna"
                onClick={(e) => go(e, '/ask-krishna')}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-semibold hover:border-[var(--accent-gold)] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[var(--accent-gold)]" />
                Ask Krishna
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-[var(--text-muted)]">
              <span>18 Chapters · 701 Verses</span>
              <span>Sanskrit · Hindi · English</span>
              <span>Free Forever · Works Offline</span>
            </div>
          </div>

          {/* Interactive Open-Book Verse Preview */}
          <div className="lg:col-span-6">
            <div className="editorial-shadow rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-canvas)]/70">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                  <span>
                    {activePreview
                      ? `Bhagavad Gita · Chapter ${activePreview.chapterNumber}, Verse ${activePreview.verseNumber}`
                      : 'Bhagavad Gita Preview'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous preview verse"
                    onClick={() =>
                      setPreviewIdx((i) => (i - 1 + previewVerses.length) % Math.max(1, previewVerses.length))
                    }
                    className="h-7 w-7 rounded-md border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next preview verse"
                    onClick={() => setPreviewIdx((i) => (i + 1) % Math.max(1, previewVerses.length))}
                    className="h-7 w-7 rounded-md border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {activePreview ? (
                <div className="p-7 sm:p-9 space-y-6">
                  <p className="font-sanskrit text-xl sm:text-2xl text-[var(--text-primary)] leading-[1.9] whitespace-pre-line">
                    {activePreview.sanskrit}
                  </p>
                  <div className="h-px w-12 bg-[var(--accent-gold)]/50" />
                  <p className="font-display italic text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                    “{activePreview.translations.find((t) => t.language === 'en')?.text ?? ''}”
                  </p>
                  <div className="flex items-center justify-between pt-2">
                    <a
                      href={`/bhagavad-gita/chapter-${activePreview.chapterNumber}/verse-${activePreview.verseNumber}`}
                      onClick={(e) =>
                        go(
                          e,
                          `/bhagavad-gita/chapter-${activePreview.chapterNumber}/verse-${activePreview.verseNumber}`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-forest)] hover:underline"
                    >
                      Read meaning &amp; reflection
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {previewIdx + 1} / {previewVerses.length}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-9 text-sm text-[var(--text-muted)]">Loading verse preview…</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: VERSE OF THE DAY */}
      {dailyVerse && (
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-gold)]">
                Verse of the Day
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
                A quiet reflection for today
              </h2>
            </div>
            <a
              href="/verse-of-the-day"
              onClick={(e) => go(e, '/verse-of-the-day')}
              className="text-sm font-semibold text-[var(--brand-forest)] inline-flex items-center gap-1 hover:underline"
            >
              Open full daily card
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <article className="editorial-card editorial-shadow rounded-xl p-7 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-saffron)]">
                Bhagavad Gita · {dailyVerse.chapterNumber}.{dailyVerse.verseNumber}
              </p>
              <p className="font-sanskrit text-2xl sm:text-3xl text-[var(--text-primary)] leading-[1.85] whitespace-pre-line">
                {dailyVerse.sanskrit}
              </p>
              {dailyHi && (
                <p className="font-hindi text-base text-[var(--text-secondary)] leading-relaxed">
                  {dailyHi}
                </p>
              )}
              <p className="font-display text-lg text-[var(--text-primary)] leading-relaxed">
                {dailyEn}
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col justify-between gap-6 lg:border-l lg:border-[var(--border-subtle)] lg:pl-10">
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Short Interpretation
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {daily?.reflectionEnglish ||
                    dailyVerse.explanations.find((e) => e.language === 'en')?.meaning ||
                    ''}
                </p>
                {daily?.applicationEnglish && (
                  <p className="text-sm text-[var(--text-primary)] bg-[var(--bg-hero-tint)] p-4 rounded-lg border border-[var(--border-subtle)] leading-relaxed">
                    <strong className="font-semibold">Today’s practice:</strong>{' '}
                    {daily.applicationEnglish}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(dailyVerse)}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] transition-colors"
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      dailyBookmarked ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : ''
                    }`}
                  />
                  {dailyBookmarked ? 'Saved' : 'Bookmark'}
                </button>
                <button
                  type="button"
                  onClick={() => onShareVerse(dailyVerse)}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium hover:bg-[var(--brand-forest-hover)] transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  Share Card
                </button>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* SECTION 3: DISCOVER THE 18 CHAPTERS */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-gold)]">
                Discover the Gita
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
                All 18 Chapters of the Bhagavad Gita
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)]">
                Study systematically from Arjuna’s initial dilemma to Karma, Bhakti, and Jnana Yoga.
              </p>
            </div>
            <a
              href="/bhagavad-gita/chapters"
              onClick={(e) => go(e, '/bhagavad-gita/chapters')}
              className="text-sm font-semibold text-[var(--brand-forest)] inline-flex items-center gap-1 hover:underline whitespace-nowrap"
            >
              View full directory
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {chapters.map((ch) => {
              const chProgress = calculateChapterProgress(
                ch.chapterNumber,
                ch.verseCount,
                readVerses,
              );
              return (
                <a
                  key={ch.chapterNumber}
                  href={`/bhagavad-gita/chapter-${ch.chapterNumber}`}
                  onClick={(e) => go(e, `/bhagavad-gita/chapter-${ch.chapterNumber}`)}
                  className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 flex flex-col justify-between gap-4 hover:border-[var(--accent-gold)] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-semibold uppercase tracking-[0.12em] text-[var(--accent-saffron)]">
                        Chapter {ch.chapterNumber}
                      </span>
                      <span className="tabular-nums">{ch.verseCount} verses</span>
                    </div>
                    <p className="font-sanskrit text-base text-[var(--accent-gold)]">
                      {ch.titleSanskrit}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-forest)] transition-colors">
                      {ch.titleEnglish}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {ch.summaryEnglish}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="h-1 w-full rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--brand-forest)] transition-all"
                        style={{ width: `${chProgress.percentage}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {chProgress.readCount > 0 ? `${chProgress.percentage}% read` : 'Not started'}
                      </span>
                      <span className="text-[var(--brand-forest)] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        {chProgress.readCount > 0 ? 'Continue reading' : 'Read chapter'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: ASK KRISHNA AI */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-gradient-to-br from-[#0F264D] via-[#133368] to-[#0B1B38] text-[#F1F5FC] p-8 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center editorial-shadow">
          <div className="lg:col-span-6 space-y-5">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#E5C182]">
              <Sparkles className="w-3.5 h-3.5" />
              Ask Krishna AI
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Questions about life? Start with wisdom.
            </h2>
            <p className="text-sm sm:text-base text-[#DED9CC] leading-relaxed">
              Explore life’s challenges through grounded teachings and authentic verses of the
              Bhagavad Gita — via calm text dialogue or live voice conversation.
            </p>
            <p className="text-xs text-[#C7C1B2] leading-relaxed border-l-2 border-[#D6AD69]/60 pl-3">
              AI responses are inspired by the Bhagavad Gita and clearly cite scripture where
              relevant. They are not a replacement for authentic scriptural study or spiritual
              teachers.
            </p>
            <div className="pt-2">
              <a
                href="/ask-krishna"
                onClick={(e) => go(e, '/ask-krishna')}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-[#DFBA74] text-[#081224] text-sm font-semibold hover:bg-[#ECCD91] transition-colors"
              >
                Have a conversation
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#DED9CC] mb-3">
              Suggested reflections
            </p>
            {ASK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onAskQuestion(prompt)}
                className="w-full text-left px-5 py-3.5 rounded-lg border border-white/15 bg-white/8 hover:bg-white/15 text-sm text-[#FAF7F0] flex items-center justify-between gap-3 transition-colors"
              >
                <span>{prompt}</span>
                <ArrowRight className="w-4 h-4 text-[#E5C182] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: BUILD A DAILY HABIT */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-hero-tint)]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
          <div className="max-w-2xl space-y-2 mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-gold)]">
              Build a Daily Habit
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              A calm rhythm, not a competition
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)]">
              Return each day for a few quiet minutes of reading, bookmarking, and personal
              reflection.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="editorial-card rounded-xl p-5 space-y-2">
              <Compass className="w-4 h-4 text-[var(--accent-gold)]" />
              <p className="font-display text-2xl font-semibold tabular-nums">{progressPct}%</p>
              <p className="text-xs text-[var(--text-muted)]">Daily goal ({readVerses.length}/{dailyGoal})</p>
            </div>
            <div className="editorial-card rounded-xl p-5 space-y-2">
              <Flame className="w-4 h-4 text-[var(--accent-saffron)]" />
              <p className="font-display text-2xl font-semibold tabular-nums">{streak} {streak === 1 ? 'day' : 'days'}</p>
              <p className="text-xs text-[var(--text-muted)]">Reading streak</p>
            </div>
            <div className="editorial-card rounded-xl p-5 space-y-2">
              <Bookmark className="w-4 h-4 text-[var(--brand-forest)]" />
              <p className="font-display text-2xl font-semibold tabular-nums">{bookmarks.length}</p>
              <p className="text-xs text-[var(--text-muted)]">Saved verses</p>
            </div>
            <div className="editorial-card rounded-xl p-5 space-y-2">
              <NotebookPen className="w-4 h-4 text-[var(--accent-gold)]" />
              <p className="font-display text-2xl font-semibold tabular-nums">{journalsCount}</p>
              <p className="text-xs text-[var(--text-muted)]">Personal reflections</p>
            </div>
            <div className="editorial-card rounded-xl p-5 space-y-2 col-span-2 lg:col-span-1">
              <History className="w-4 h-4 text-[var(--brand-forest)]" />
              <p className="font-display text-2xl font-semibold tabular-nums">{readVerses.length}</p>
              <p className="text-xs text-[var(--text-muted)]">Verses read total</p>
            </div>
          </div>

          <div className="mt-8">
            <a
              href="/profile"
              onClick={(e) => go(e, '/profile')}
              className="text-sm font-semibold text-[var(--brand-forest)] inline-flex items-center gap-1.5 hover:underline"
            >
              Open your reading dashboard
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* AEO / GEO FAQ SECTION */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-20">
        <div className="space-y-2 mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-gold)]">
            Understanding the Scripture
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
            Essential Questions About the Bhagavad Gita
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {HOME_FAQS.map((item) => (
            <div key={item.q} className="py-6 space-y-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {item.q}
              </h3>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {item.a}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <a
            href="/bhagavad-gita"
            onClick={(e) => go(e, '/bhagavad-gita')}
            className="text-sm font-semibold text-[var(--brand-forest)] inline-flex items-center gap-1.5 hover:underline"
          >
            Read the complete Bhagavad Gita guide
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* SECTION 6: FINAL CTA */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-20 text-center space-y-6">
          <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[var(--text-primary)]">
            One verse can change how you see the day.
          </h2>
          <p className="text-base text-[var(--text-secondary)] max-w-xl mx-auto">
            Begin your quiet reading habit on web, iOS, or Android — free forever.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="/discover"
              onClick={(e) => go(e, '/discover')}
              className="inline-flex items-center gap-2 h-12 px-7 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-semibold hover:bg-[var(--brand-forest-hover)] transition-colors"
            >
              Begin Your Journey
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="/bhagavad-gita/chapter-1"
              onClick={(e) => go(e, '/bhagavad-gita/chapter-1')}
              className="inline-flex items-center gap-2 h-12 px-7 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm font-semibold hover:border-[var(--accent-gold)] transition-colors"
            >
              Start at Chapter 1
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
