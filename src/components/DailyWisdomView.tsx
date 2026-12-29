// src/components/DailyWisdomView.tsx
import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Flame,
  Lock,
  Share2,
  Target,
} from 'lucide-react';
import type {
  AppLanguage,
  LearningJourneyData,
  VerseData,
} from '../types/gita.ts';
import { ARTWORK_ASSETS } from '../lib/artwork.ts';
import { getCopy } from '../lib/i18n.ts';
import { calculateReadingStreak, getLastDaysCalendar } from '../utils/readingStats.ts';

interface DailyWisdomViewProps {
  daily: {
    date: string;
    verse: VerseData;
    reflectionEnglish: string;
    reflectionHindi: string;
    applicationEnglish: string;
    applicationHindi: string;
  } | null;
  journeys: LearningJourneyData[];
  appLanguage: AppLanguage;
  bookmarks: string[];
  readVerses: string[];
  readingDates: string[];
  dailyGoal: number;
  journeyCompletedDays: Record<string, number[]>;
  isPremium: boolean;
  onToggleBookmark: (v: VerseData) => void;
  onShareVerse: (v: VerseData) => void;
  onOpenVerseInReader: (chapterNumber: number, verseNumber: number) => void;
  onToggleJourneyDay: (slug: string, day: number) => void;
  onOpenPaywall: () => void;
}

export const DailyWisdomView: React.FC<DailyWisdomViewProps> = ({
  daily,
  journeys,
  appLanguage,
  bookmarks,
  readVerses,
  readingDates,
  dailyGoal,
  journeyCompletedDays,
  isPremium,
  onToggleBookmark,
  onShareVerse,
  onOpenVerseInReader,
  onToggleJourneyDay,
  onOpenPaywall,
}) => {
  const copy = getCopy(appLanguage);
  const [activeJourneySlug, setActiveJourneySlug] = useState<string | null>(null);
  const [dailySection, setDailySection] = useState<'today' | 'journeys'>('today');

  const streak = calculateReadingStreak(readingDates);
  const calendarDays = getLastDaysCalendar(readingDates, 14);
  const todayCompletedCount = Math.min(dailyGoal, readVerses.length);
  const goalPercent = Math.min(100, Math.round((todayCompletedCount / Math.max(1, dailyGoal)) * 100));

  const activeJourney = journeys.find((j) => j.slug === activeJourneySlug) ?? null;

  // --- ACTIVE LEARNING JOURNEY DETAIL ---
  if (activeJourney) {
    const completedList = journeyCompletedDays[activeJourney.slug] ?? [];
    const pct = Math.round((completedList.length / activeJourney.durationDays) * 100);

    return (
      <div className="h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-6 space-y-5">
          <button
            type="button"
            onClick={() => setActiveJourneySlug(null)}
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Daily Wisdom
          </button>

          <header className="rounded-3xl p-6 sm:p-8 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--accent-gold)] font-medium">
              <span>{activeJourney.durationDays}-DAY LEARNING JOURNEY</span>
              <span className="tabular-nums">
                {completedList.length} / {activeJourney.durationDays} days ({pct}%)
              </span>
            </div>
            <h1 className="font-display text-3xl font-semibold">
              {appLanguage === 'hi' ? activeJourney.titleHindi : activeJourney.titleEnglish}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {appLanguage === 'hi'
                ? activeJourney.descriptionHindi
                : activeJourney.descriptionEnglish}
            </p>
            <div className="h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#D6AD69] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </header>

          <div className="space-y-4">
            {activeJourney.steps.map((step) => {
              const done = completedList.includes(step.day);
              return (
                <div
                  key={step.day}
                  className="rounded-3xl p-5 sm:p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                        {copy.daily.dayLabel} {step.day} · Bhagavad Gita {step.chapterNumber}.
                        {step.verseNumber}
                      </p>
                      <h2 className="font-display text-lg font-semibold">
                        {appLanguage === 'hi' ? step.titleHindi : step.titleEnglish}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenVerseInReader(step.chapterNumber, step.verseNumber)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Read Verse
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleJourneyDay(activeJourney.slug, step.day)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
                          done
                            ? 'bg-emerald-600/15 text-emerald-500'
                            : 'bg-[#D6AD69] text-[#101B30] font-semibold hover:bg-[#e5c182]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {done ? copy.daily.completed : copy.daily.markComplete}
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {appLanguage === 'hi' ? step.reflectionHindi : step.reflectionEnglish}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                    <span className="font-semibold text-[var(--accent-gold)]">Practice: </span>
                    {appLanguage === 'hi' ? step.practiceHindi : step.practiceEnglish}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- MAIN DAILY WISDOM DASHBOARD ---
  const dailyVerse = daily?.verse;
  const dailyKey = dailyVerse ? `${dailyVerse.chapterNumber}:${dailyVerse.verseNumber}` : '';
  const dailySaved = bookmarks.includes(dailyKey);
  const enTrans =
    dailyVerse?.translations.find((t) => t.language === 'en' && t.isDefault)?.text ?? '';
  const hiTrans =
    dailyVerse?.translations.find((t) => t.language === 'hi' && t.isDefault)?.text ?? '';

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Compact Header & Section Toggle */}
      <div className="shrink-0 max-w-6xl w-full mx-auto px-4 sm:px-8 pt-4 sm:pt-6 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium tracking-[0.16em] text-[var(--accent-gold)]">
            {daily?.date ?? 'TODAY'} · DAILY PRACTICE
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
            {copy.daily.title}
          </h1>
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          {/* Streak & Goal Metrics */}
          <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#D6AD69]" />
              <span className="font-semibold">
                {streak} {streak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[#D6AD69]" />
              <span className="font-semibold">
                {todayCompletedCount}/{dailyGoal}
              </span>
            </div>
          </div>

          {/* Segmented View Toggle: Today vs Journeys */}
          <div
            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            role="tablist"
            aria-label="Daily wisdom views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dailySection === 'today'}
              onClick={() => setDailySection('today')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                dailySection === 'today'
                  ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dailySection === 'journeys'}
              onClick={() => setDailySection('journeys')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                dailySection === 'journeys'
                  ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Journeys ({journeys.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Viewport-Fit Body */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar max-w-6xl w-full mx-auto px-4 sm:px-8 pb-4 sm:pb-6">
        {dailySection === 'today' ? (
          <div className="h-full flex flex-col justify-between gap-3 sm:gap-5">
            {/* Hero Featured Verse of the Day */}
            {daily && dailyVerse && (
              <section className="relative rounded-3xl overflow-hidden border border-[#D6AD69]/25 bg-[#101B30] text-[#F9F5ED]">
                <img
                  src={ARTWORK_ASSETS.lamp.src}
                  alt={ARTWORK_ASSETS.lamp.alt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0E182B]/95 via-[#101B30]/85 to-[#101B30]/65" />

                <div className="relative z-10 p-4 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
                  <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-[#D6AD69]">
                      {copy.daily.verseOfDay.toUpperCase()} · CHAPTER {dailyVerse.chapterNumber} · VERSE{' '}
                      {dailyVerse.verseNumber}
                    </p>

                    <p className="font-sanskrit text-lg sm:text-2xl font-semibold whitespace-pre-line leading-snug sm:leading-relaxed">
                      {dailyVerse.sanskrit}
                    </p>

                    <p className="font-display italic text-xs sm:text-sm text-[#D6AD69]/90 whitespace-pre-line">
                      {dailyVerse.transliteration}
                    </p>

                    <p className="text-xs sm:text-sm text-[#F9F5ED] leading-snug sm:leading-relaxed">
                      {enTrans}
                    </p>
                    {hiTrans && (
                      <p className="font-hindi text-xs sm:text-sm text-[#DDD4C5] leading-snug sm:leading-relaxed">
                        {hiTrans}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onShareVerse(dailyVerse)}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D6AD69] text-[#101B30] text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:bg-[#e5c182] transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share Verse
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(dailyVerse)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#D6AD69]/35 bg-[#182640]/70 text-xs sm:text-sm font-medium flex items-center gap-1.5 hover:border-[#D6AD69] transition-colors"
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${dailySaved ? 'text-[#D6AD69] fill-[#D6AD69]' : ''}`}
                        />
                        {dailySaved ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenVerseInReader(dailyVerse.chapterNumber, dailyVerse.verseNumber)
                        }
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium text-[#D6AD69] hover:underline flex items-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Read Chapter
                      </button>
                    </div>
                  </div>

                  {/* Daily Reflection & Application Panel */}
                  <div className="lg:col-span-5 rounded-2xl bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/20 p-4 sm:p-5 space-y-3">
                    <div className="space-y-1">
                      <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                        {copy.daily.reflection.toUpperCase()}
                      </p>
                      <p className="text-xs sm:text-sm text-[#F9F5ED]/95 leading-snug sm:leading-relaxed">
                        {appLanguage === 'hi' ? daily.reflectionHindi : daily.reflectionEnglish}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#D6AD69]/15 space-y-1">
                      <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                        {copy.daily.practice.toUpperCase()}
                      </p>
                      <p className="text-xs sm:text-sm text-[#E5DEC9] leading-snug sm:leading-relaxed">
                        {appLanguage === 'hi' ? daily.applicationHindi : daily.applicationEnglish}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Compact 14-Day Reading Rhythm */}
            <section className="rounded-3xl p-4 sm:p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--accent-gold)]" />
                  <h2 className="font-display text-base sm:text-lg font-semibold">
                    {copy.daily.readingCalendar}
                  </h2>
                </div>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  Goal: {goalPercent}%
                </span>
              </div>

              <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 sm:gap-2">
                {calendarDays.map((d) => (
                  <div
                    key={d.iso}
                    className={`rounded-xl py-1.5 sm:py-2 px-1 text-center border transition-colors ${
                      d.active
                        ? 'bg-[#D6AD69]/20 border-[#D6AD69] text-[var(--text-primary)]'
                        : d.isToday
                          ? 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                          : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="block text-[9px] sm:text-[10px] font-medium">{d.dayLabel}</span>
                    <span className="block text-xs sm:text-sm font-semibold tabular-nums">
                      {d.dayNum}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          /* 5 Themed Learning Journeys */
          <section className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-semibold">
                {copy.daily.journeysTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {copy.daily.journeysSub}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {journeys.map((journey) => {
                const completed = journeyCompletedDays[journey.slug] ?? [];
                const pct = Math.round((completed.length / journey.durationDays) * 100);
                const locked = journey.isPremium && !isPremium;

                return (
                  <button
                    key={journey.id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        onOpenPaywall();
                      } else {
                        setActiveJourneySlug(journey.slug);
                      }
                    }}
                    className="rounded-3xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#D6AD69]/60 text-left flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--accent-gold)] tabular-nums">
                          {journey.durationDays} Days
                        </span>
                        {locked ? (
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <Lock className="w-3.5 h-3.5 text-[#D6AD69]" />
                            {copy.daily.premiumBadge}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)] tabular-nums">
                            {completed.length}/{journey.durationDays} done
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                        {appLanguage === 'hi' ? journey.titleHindi : journey.titleEnglish}
                      </h3>

                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                        {appLanguage === 'hi'
                          ? journey.descriptionHindi
                          : journey.descriptionEnglish}
                      </p>
                    </div>

                    <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D6AD69] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
