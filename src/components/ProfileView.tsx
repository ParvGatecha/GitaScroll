// src/components/ProfileView.tsx
import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Crown,
  Database,
  Heart,
  LogIn,
  LogOut,
  PenLine,
  Settings,
  Share2,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AppLanguage,
  DisplayLanguage,
  JournalEntry,
  ReadingTheme,
  UserPreferences,
  VerseData,
} from '../types/gita.ts';
import { getCopy } from '../lib/i18n.ts';
import {
  buildWeeklySummary,
  calculateLongestStreak,
  calculateReadingStreak,
  recommendRelatedVerses,
} from '../utils/readingStats.ts';
import { AUDIO_LANGUAGE_OPTIONS, AUDIO_VOICE_OPTIONS } from '../utils/audioScript.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

type ProfileTab = 'saved' | 'liked' | 'journal' | 'settings';

interface ProfileViewProps {
  user: { uid: string; email: string; displayName: string; role?: string } | null;
  preferences: UserPreferences;
  verses: VerseData[];
  bookmarks: string[];
  likes: string[];
  readVerses: string[];
  readingDates: string[];
  journals: JournalEntry[];
  isPremium: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdatePreferences: (partial: Partial<UserPreferences>) => void;
  onOpenVerseInReader: (chapterNumber: number, verseNumber: number) => void;
  onShareVerse: (v: VerseData) => void;
  onAddJournal: (entry: { title: string; content: string; mood: string; verseRef?: string }) => Promise<void>;
  onEditJournal?: (id: string, entry: { title: string; content: string; mood: string; verseRef?: string }) => Promise<void>;
  onDeleteJournal: (id: string) => Promise<void>;
  onOpenPaywall: () => void;
  onOpenAdminImport: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  preferences,
  verses,
  bookmarks,
  likes,
  readVerses,
  readingDates,
  journals,
  isPremium,
  onSignIn,
  onSignOut,
  onUpdatePreferences,
  onOpenVerseInReader,
  onShareVerse,
  onAddJournal,
  onEditJournal,
  onDeleteJournal,
  onOpenPaywall,
  onOpenAdminImport,
  onDeleteAccount,
}) => {
  const copy = getCopy(preferences.appLanguage);
  const [tab, setTab] = useState<ProfileTab>('saved');
  const [journalTitle, setJournalTitle] = useState('');
  const [journalContent, setJournalContent] = useState('');
  const [journalMood, setJournalMood] = useState('Peaceful');
  const [journalVerseRef, setJournalVerseRef] = useState('');
  const [journalError, setJournalError] = useState<string | null>(null);
  const [savingJournal, setSavingJournal] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const streak = calculateReadingStreak(readingDates);
  const longestStreak = calculateLongestStreak(readingDates);
  const weekly = buildWeeklySummary(readVerses, readingDates);
  const recommendations = recommendRelatedVerses(
    verses,
    bookmarks,
    readVerses,
    preferences.interests,
    3,
  );
  const overallCompletionPct =
    verses.length > 0 ? Math.min(100, Math.round((new Set(readVerses).size / verses.length) * 100)) : 0;

  const verseByKey = new Map(verses.map((v) => [`${v.chapterNumber}:${v.verseNumber}`, v]));
  const savedVerseList = bookmarks.map((k) => verseByKey.get(k)).filter(Boolean) as VerseData[];
  const likedVerseList = likes.map((k) => verseByKey.get(k)).filter(Boolean) as VerseData[];

  const handleJournalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalTitle.trim() || !journalContent.trim()) {
      setJournalError('Please add both a title and your reflection before saving.');
      return;
    }
    setJournalError(null);
    setSavingJournal(true);
    try {
      await onAddJournal({
        title: journalTitle.trim(),
        content: journalContent.trim(),
        mood: journalMood,
        verseRef: journalVerseRef.trim() || undefined,
      });
      setJournalTitle('');
      setJournalContent('');
      setJournalVerseRef('');
    } finally {
      setSavingJournal(false);
    }
  };

  const handleToggleDisplayLang = (lang: DisplayLanguage) => {
    const exists = preferences.displayLanguages.includes(lang);
    const next = exists
      ? preferences.displayLanguages.length > 1
        ? preferences.displayLanguages.filter((l) => l !== lang)
        : preferences.displayLanguages
      : [...preferences.displayLanguages, lang];
    onUpdatePreferences({ displayLanguages: next });
  };

  const handleNotificationToggle = async () => {
    const nextEnabled = !preferences.notifications.enabled;
    if (nextEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'denied') {
          setNotifStatus('Browser notifications are blocked; preferences saved for mobile sync.');
        } else {
          setNotifStatus(`Daily reminder scheduled for ${preferences.notifications.reminderTime}.`);
        }
      } catch {
        setNotifStatus('Reminder preference saved.');
      }
    } else {
      setNotifStatus(nextEnabled ? 'Daily reminder enabled.' : 'Daily reminders paused.');
    }
    onUpdatePreferences({
      notifications: { ...preferences.notifications, enabled: nextEnabled },
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Personalized "Welcome back" Sanctuary Header */}
        <section className="rounded-xl p-6 sm:p-8 bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
              {user ? 'WELCOME BACK · CLOUD SYNCED' : 'WELCOME BACK · GUEST SANCTUARY'}
            </p>
            <h1 className="font-display text-3xl font-semibold">
              {user ? user.displayName : copy.profile.guestMode}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-xl">
              {user ? user.email : 'Continue where you left off. Your reading journey, streaks, and notes stay saved here.'}
            </p>
            {readVerses.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[var(--text-muted)]">Last read:</span>
                {(() => {
                  const last = readVerses[readVerses.length - 1];
                  const [chStr, vStr] = last.split(':');
                  const ch = Number(chStr);
                  const vn = Number(vStr);
                  if (!Number.isInteger(ch) || !Number.isInteger(vn)) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenVerseInReader(ch, vn)}
                      className="px-3 py-1 rounded-full bg-[var(--brand-forest-soft)] text-[var(--brand-forest)] font-semibold hover:underline"
                    >
                      Continue at BG {ch}.{vn} →
                    </button>
                  );
                })()}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[var(--border-strong)] text-sm font-medium flex items-center gap-2 hover:border-[var(--accent-gold)] transition-colors"
              >
                <LogOut className="w-4 h-4" />
                {copy.profile.signOut}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-semibold flex items-center gap-2 hover:bg-[var(--brand-forest-hover)] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {copy.profile.signIn}
              </button>
            )}
          </div>
        </section>

        {/* Weekly Reading Rhythm & Personal Reflection Summary (My Journey) */}
        <section className="rounded-xl p-5 sm:p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold">My Journey · Weekly Reflection</h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {weekly.message}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {weekly.chaptersExplored} / 18 chapters explored · {overallCompletionPct}% of 701 verses · Longest streak: {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {Array.from({ length: 7 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - (6 - i));
                const iso = d.toISOString().slice(0, 10);
                const label = d.toLocaleDateString('en-US', { weekday: 'narrow' });
                const active = readingDates.includes(iso);
                return (
                  <div key={iso} className="flex flex-col items-center gap-1" title={`${iso}${active ? ' · read' : ''}`}>
                    <span
                      className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-semibold ${
                        active
                          ? 'bg-[var(--brand-forest)] border-[var(--brand-forest)] text-[#FAF7F0]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {recommendations.verses.length > 0 && (
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-gold)]">
                  Recommended For You
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {recommendations.reason}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {recommendations.verses.map((rv) => (
                  <button
                    key={`${rv.chapterNumber}:${rv.verseNumber}`}
                    type="button"
                    onClick={() => onOpenVerseInReader(rv.chapterNumber, rv.verseNumber)}
                    className="text-left rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 hover:border-[var(--accent-gold)] transition-colors space-y-1"
                  >
                    <p className="text-[11px] font-semibold text-[var(--accent-saffron)]">
                      BG {rv.chapterNumber}.{rv.verseNumber}
                    </p>
                    <p className="text-xs text-[var(--text-primary)] line-clamp-2 leading-relaxed">
                      {rv.translations.find((t) => t.language === 'en')?.text ?? rv.sanskrit}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Install on Phone (PWA) Card — automatically hides once installed as standalone app */}
        <PWAInstallButton variant="card" appLanguage={preferences.appLanguage} />

        {/* Clean Reading Statistics Strip */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
          {[
            { label: 'Verses Read', value: readVerses.length },
            { label: 'Day Streak', value: `${streak}d` },
            { label: 'Saved Verses', value: savedVerseList.length },
            { label: 'Journal Notes', value: journals.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            >
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[var(--accent-gold)]">
                {stat.value}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{stat.label}</p>
            </div>
          ))}
        </section>

        {/* Premium Banner */}
        <section className="rounded-3xl p-6 bg-[var(--bg-surface)] border border-[#D6AD69]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#D6AD69]/15 text-[#D6AD69] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold">
                {isPremium ? 'GitaScroll Premium Active' : copy.profile.premiumCardTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {copy.profile.premiumCardSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPaywall}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D6AD69] text-[#101B30] text-sm font-semibold hover:bg-[#e5c182] transition-colors whitespace-nowrap"
          >
            {copy.profile.upgradeCta}
          </button>
        </section>

        {/* Profile Sub-Navigation */}
        <div
          className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Profile library sections"
        >
          {(
            [
              { id: 'saved', label: copy.profile.savedTab, icon: Bookmark },
              { id: 'liked', label: copy.profile.likedTab, icon: Heart },
              { id: 'journal', label: copy.profile.journalTab, icon: PenLine },
              { id: 'settings', label: copy.profile.settingsTab, icon: Settings },
            ] as Array<{ id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* SAVED VERSES TAB */}
        {tab === 'saved' && (
          <section className="space-y-3">
            {savedVerseList.length === 0 ? (
              <div className="rounded-3xl p-10 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
                <p className="font-display text-lg font-medium">No saved verses yet</p>
                <p className="text-sm text-[var(--text-muted)]">
                  Tap the bookmark icon in Discover or the Reader to build your personal verse sanctuary.
                </p>
              </div>
            ) : (
              savedVerseList.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                      Bhagavad Gita {v.chapterNumber}.{v.verseNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenVerseInReader(v.chapterNumber, v.verseNumber)}
                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onShareVerse(v)}
                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share
                      </button>
                    </div>
                  </div>
                  <p className="font-sanskrit text-base whitespace-pre-line">{v.sanskrit}</p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {v.translations.find((t) => t.language === preferences.appLanguage)?.text ??
                      v.translations[0]?.text}
                  </p>
                </div>
              ))
            )}
          </section>
        )}

        {/* LIKED VERSES TAB */}
        {tab === 'liked' && (
          <section className="space-y-3">
            {likedVerseList.length === 0 ? (
              <div className="rounded-3xl p-10 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
                <p className="font-display text-lg font-medium">No liked verses yet</p>
                <p className="text-sm text-[var(--text-muted)]">
                  Double-tap any verse in Discover or tap the heart icon to collect favorites.
                </p>
              </div>
            ) : (
              likedVerseList.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                      Bhagavad Gita {v.chapterNumber}.{v.verseNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenVerseInReader(v.chapterNumber, v.verseNumber)}
                      className="text-xs text-[var(--accent-gold)] hover:underline"
                    >
                      Open in Reader
                    </button>
                  </div>
                  <p className="font-sanskrit text-base whitespace-pre-line">{v.sanskrit}</p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {v.translations.find((t) => t.language === preferences.appLanguage)?.text ??
                      v.translations[0]?.text}
                  </p>
                </div>
              ))
            )}
          </section>
        )}

        {/* PERSONAL JOURNAL TAB */}
        {tab === 'journal' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={(e) => void handleJournalSubmit(e)}
              className="lg:col-span-5 rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4 h-fit"
            >
              <h2 className="font-display text-xl font-semibold">New Reflection</h2>
              <div className="space-y-1.5">
                <label htmlFor="journal-title" className="text-xs text-[var(--text-muted)]">
                  Title
                </label>
                <input
                  id="journal-title"
                  type="text"
                  value={journalTitle}
                  onChange={(e) => setJournalTitle(e.target.value)}
                  placeholder="e.g., Letting go of career anxiety"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[#D6AD69]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="journal-mood" className="text-xs text-[var(--text-muted)]">
                    State of Mind
                  </label>
                  <select
                    id="journal-mood"
                    value={journalMood}
                    onChange={(e) => setJournalMood(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm"
                  >
                    <option value="Peaceful">Peaceful</option>
                    <option value="Reflective">Reflective</option>
                    <option value="Grateful">Grateful</option>
                    <option value="Seeking Clarity">Seeking Clarity</option>
                    <option value="Determined">Determined</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="journal-ref" className="text-xs text-[var(--text-muted)]">
                    Verse Ref (optional)
                  </label>
                  <input
                    id="journal-ref"
                    type="text"
                    value={journalVerseRef}
                    onChange={(e) => setJournalVerseRef(e.target.value)}
                    placeholder="e.g., 2.47"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="journal-content" className="text-xs text-[var(--text-muted)]">
                  Your Reflection
                </label>
                <textarea
                  id="journal-content"
                  rows={4}
                  value={journalContent}
                  onChange={(e) => setJournalContent(e.target.value)}
                  placeholder="What verse resonated with you today, and how will you live it?"
                  className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[#D6AD69]"
                />
              </div>

              {journalError && <p className="text-xs text-[#C8795B]">{journalError}</p>}

              <button
                type="submit"
                disabled={savingJournal}
                className="w-full min-h-[46px] rounded-xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm hover:bg-[#e5c182] transition-colors"
              >
                {savingJournal ? 'Saving...' : 'Save Reflection'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {journals.length === 0 ? (
                <div className="rounded-3xl p-10 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
                  <p className="font-display text-lg font-medium">Your journal is quiet</p>
                  <p className="text-sm text-[var(--text-muted)]">
                    Capture personal reflections alongside verses you read.
                  </p>
                </div>
              ) : (
                journals.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-2xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-semibold">{entry.title}</h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          {entry.mood}
                          {entry.verseRef ? ` · BG ${entry.verseRef}` : ''} ·{' '}
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {onEditJournal && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingJournalId(entry.id);
                              setEditTitle(entry.title);
                              setEditContent(entry.content);
                            }}
                            aria-label={`Edit reflection "${entry.title}"`}
                            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--brand-forest)] hover:bg-[var(--bg-surface-elevated)]"
                          >
                            <PenLine className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteJournal(entry.id)}
                          aria-label={`Delete reflection "${entry.title}"`}
                          className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[#C8795B] hover:bg-[var(--bg-surface-elevated)]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {editingJournalId === entry.id ? (
                      <div className="space-y-2.5 pt-1">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                        />
                        <textarea
                          rows={3}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingJournalId(null)}
                            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!onEditJournal || !editTitle.trim() || !editContent.trim()) return;
                              await onEditJournal(entry.id, {
                                title: editTitle.trim(),
                                content: editContent.trim(),
                                mood: entry.mood,
                                verseRef: entry.verseRef ?? undefined,
                              });
                              setEditingJournalId(null);
                            }}
                            className="h-9 px-4 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-xs font-semibold"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                        {entry.content}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <section className="space-y-5">
            {/* Appearance & Languages */}
            <div className="rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6">
              <h2 className="font-display text-xl font-semibold">Language &amp; Reading Theme</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Interface Language</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['en', 'hi'] as AppLanguage[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onUpdatePreferences({ appLanguage: lang })}
                        className={`min-h-[44px] rounded-xl border text-sm font-medium ${
                          preferences.appLanguage === lang
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {lang === 'en' ? 'English' : 'हिंदी (Hindi)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-muted)]">Reading Theme</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'dark', label: 'Midnight' },
                        { id: 'light', label: 'Daylight' },
                        { id: 'parchment', label: 'Parchment' },
                      ] as Array<{ id: ReadingTheme; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ theme: t.id })}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          preferences.theme === t.id
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">Verse Display Languages</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'sa', label: 'Sanskrit (संस्कृत)' },
                      { id: 'hi', label: 'Hindi (हिंदी)' },
                      { id: 'en', label: 'English' },
                    ] as Array<{ id: DisplayLanguage; label: string }>
                  ).map((l) => {
                    const active = preferences.displayLanguages.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => handleToggleDisplayLang(l.id)}
                        className={`min-h-[42px] px-4 rounded-xl border text-xs font-medium ${
                          active
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Natural Audio Recitation & Voice */}
            <div className="rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
              <div className="flex items-center gap-3">
                <Volume2 className="w-5 h-5 text-[#D6AD69]" />
                <div>
                  <h2 className="font-display text-xl font-semibold">Audio Recitation &amp; Voice</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Natural studio-quality voice recitation in Sanskrit, Hindi, English, or bilingual mode.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">Audio Language</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {AUDIO_LANGUAGE_OPTIONS.map((opt) => {
                    const active = preferences.audioLanguage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ audioLanguage: opt.id })}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#D6AD69]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            {opt.label}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--accent-gold)]">
                            {opt.shortLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">Narrator Voice</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {AUDIO_VOICE_OPTIONS.map((vOpt) => {
                    const active = preferences.audioVoice === vOpt.id;
                    return (
                      <button
                        key={vOpt.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ audioVoice: vOpt.id })}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#D6AD69]/40'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {vOpt.label}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{vOpt.tone}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Auto-Scroll Continuous Audio
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Automatically advance to the next verse and keep reciting when audio finishes.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.audioAutoScroll}
                  aria-label="Toggle auto-scroll continuous audio"
                  onClick={() =>
                    onUpdatePreferences({ audioAutoScroll: !preferences.audioAutoScroll })
                  }
                  className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                    preferences.audioAutoScroll
                      ? 'bg-[#D6AD69]'
                      : 'bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-[#101B30] transition-transform ${
                      preferences.audioAutoScroll ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Daily Notifications */}
            <div className="rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Bell className="w-5 h-5 text-[#D6AD69]" />
                  <div>
                    <h2 className="font-display text-lg font-semibold">Daily Wisdom Reminders</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Opt-in timezone-aware gentle reminder ({preferences.notifications.timezone})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.notifications.enabled}
                  aria-label="Toggle daily wisdom notifications"
                  onClick={() => void handleNotificationToggle()}
                  className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                    preferences.notifications.enabled ? 'bg-[#D6AD69]' : 'bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-[#101B30] transition-transform ${
                      preferences.notifications.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <label htmlFor="pref-reminder-time" className="text-xs text-[var(--text-secondary)]">
                  Reminder time
                </label>
                <input
                  id="pref-reminder-time"
                  type="time"
                  value={preferences.notifications.reminderTime}
                  onChange={(e) =>
                    onUpdatePreferences({
                      notifications: { ...preferences.notifications, reminderTime: e.target.value },
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm"
                />
                {notifStatus && <span className="text-xs text-[var(--accent-gold)]">{notifStatus}</span>}
              </div>
            </div>

            {/* Content Administration & Privacy */}
            <div className="rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                  <Database className="w-5 h-5 text-[#D6AD69]" />
                  <div>
                    <h2 className="font-display text-lg font-semibold">{copy.profile.adminTitle}</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Import &amp; validate full 700-verse JSON/CSV editions with licensing attribution.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdminImport}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:border-[#D6AD69]/60 whitespace-nowrap"
                >
                  Open Import Pipeline
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Privacy &amp; Data Control</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    GitaScroll collects only your reading preferences and optional cloud library.
                  </p>
                </div>

                {user && (
                  <div className="flex items-center gap-2">
                    {!confirmDeleteAccount ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccount(true)}
                        className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#C8795B] border border-[#C8795B]/35 hover:bg-[#C8795B]/10"
                      >
                        {copy.profile.deleteAccount}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccount(false)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs border border-[var(--border-subtle)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAccount()}
                          className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#A65D43] text-white"
                        >
                          Confirm Permanent Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
