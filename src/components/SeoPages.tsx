// src/components/SeoPages.tsx
// Dedicated indexable SEO & AEO pages for GitaScroll:
// /bhagavad-gita, /bhagavad-gita/chapters, /bhagavad-gita/chapter-:n,
// /bhagavad-gita/chapter-:n/verse-:v, /verses, /verse-of-the-day,
// /bhagavad-gita-in-english, /bhagavad-gita-in-hindi, /about.
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronRight,
  Loader2,
  MessageCircle,
  Search,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioLanguage, AudioVoiceName, ChapterData, VerseData } from '../types/gita.ts';
import { navigateTo, type AppRoute } from '../lib/router.ts';
import { calculateChapterProgress } from '../utils/readingStats.ts';
import { playVerseRecitation, stopRecitation } from '../lib/audio.ts';
import { buildRecitationScript } from '../utils/audioScript.ts';

interface SeoPagesProps {
  route: AppRoute;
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
  audioLanguage: AudioLanguage;
  audioVoice: AudioVoiceName;
  onToggleBookmark: (v: VerseData) => void;
  onMarkRead: (v: VerseData) => void;
  onShareVerse: (v: VerseData) => void;
  onAskAboutVerse: (v: VerseData) => void;
  onAudioError: (msg: string) => void;
}

const go = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
  e.preventDefault();
  navigateTo(path);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const Breadcrumbs: React.FC<{ items: Array<{ label: string; path?: string }> }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
    {items.map((item, idx) => (
      <React.Fragment key={`${item.label}-${idx}`}>
        {idx > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />}
        {item.path ? (
          <a
            href={item.path}
            onClick={(e) => go(e, item.path!)}
            className="hover:text-[var(--brand-forest)] hover:underline"
          >
            {item.label}
          </a>
        ) : (
          <span className="text-[var(--text-primary)] font-medium">{item.label}</span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

const CURATED_THEMES = [
  { label: 'Overthinking & Restless Mind', query: 'mind' },
  { label: 'Karma & Selfless Action', query: 'karma' },
  { label: 'Failure & Resilience', query: 'equanimity' },
  { label: 'Attachment & Letting Go', query: 'attachment' },
  { label: 'Peace & Inner Calm', query: 'peace' },
  { label: 'Purpose & Duty (Dharma)', query: 'duty' },
  { label: 'Fear & Courage', query: 'fear' },
  { label: 'Emotions & Self-Control', query: 'anger' },
];

export const SeoPages: React.FC<SeoPagesProps> = ({
  route,
  chapters,
  verses,
  daily,
  bookmarks,
  readVerses,
  audioLanguage,
  audioVoice,
  onToggleBookmark,
  onMarkRead,
  onShareVerse,
  onAskAboutVerse,
  onAudioError,
}) => {
  const [searchQuery, setSearchQuery] = useState(
    route.kind === 'verses-hub' ? route.query ?? '' : '',
  );
  const [playingRef, setPlayingRef] = useState<string | null>(null);
  const [loadingRef, setLoadingRef] = useState<string | null>(null);

  const filteredHubVerses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return verses.slice(0, 36);
    return verses
      .filter((v) => {
        const en = v.translations.find((t) => t.language === 'en')?.text ?? '';
        const hi = v.translations.find((t) => t.language === 'hi')?.text ?? '';
        const ref = `${v.chapterNumber}.${v.verseNumber}`;
        return (
          ref.includes(q) ||
          v.sanskrit.toLowerCase().includes(q) ||
          en.toLowerCase().includes(q) ||
          hi.toLowerCase().includes(q) ||
          v.topics.some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 48);
  }, [verses, searchQuery]);

  const handleToggleAudio = async (verse: VerseData) => {
    const key = `${verse.chapterNumber}:${verse.verseNumber}`;
    if (playingRef === key) {
      stopRecitation();
      setPlayingRef(null);
      return;
    }
    setLoadingRef(key);
    setPlayingRef(null);
    try {
      const script = buildRecitationScript(verse, audioLanguage);
      await playVerseRecitation({
        text: script,
        audioLanguage,
        voiceName: audioVoice,
        verseKey: key,
        onStart: () => {
          setLoadingRef(null);
          setPlayingRef(key);
        },
        onEnd: () => setPlayingRef(null),
        onError: (msg) => {
          setLoadingRef(null);
          setPlayingRef(null);
          onAudioError(msg);
        },
      });
    } catch {
      setLoadingRef(null);
      setPlayingRef(null);
    }
  };

  // --- INDIVIDUAL VERSE SEO PAGE: /bhagavad-gita/chapter-:ch/verse-:v ---
  if (route.kind === 'verse-seo') {
    const idx = verses.findIndex(
      (v) => v.chapterNumber === route.chapterNumber && v.verseNumber === route.verseNumber,
    );
    const verse = idx >= 0 ? verses[idx] : null;
    const chapter = chapters.find((c) => c.chapterNumber === route.chapterNumber) ?? null;
    const prev = idx > 0 ? verses[idx - 1] : null;
    const next = idx >= 0 && idx < verses.length - 1 ? verses[idx + 1] : null;

    if (!verse) {
      return (
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold">Verse not found</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Browse all 18 chapters and 701 verses in the GitaScroll directory.
          </p>
          <a
            href="/bhagavad-gita/chapters"
            onClick={(e) => go(e, '/bhagavad-gita/chapters')}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium"
          >
            Browse Chapters
          </a>
        </div>
      );
    }

    const refKey = `${verse.chapterNumber}:${verse.verseNumber}`;
    const isBookmarked = bookmarks.includes(refKey);
    const isRead = readVerses.includes(refKey);
    const enTrans = verse.translations.find((t) => t.language === 'en')?.text ?? '';
    const enClassical = verse.translations.find((t) => t.language === 'en' && !t.isDefault)?.text ?? '';
    const hiTrans = verse.translations.find((t) => t.language === 'hi')?.text ?? '';
    const enExp = verse.explanations.find((e) => e.language === 'en');
    const hiExp = verse.explanations.find((e) => e.language === 'hi');

    return (
      <article className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <Breadcrumbs
          items={[
            { label: 'Home', path: '/' },
            { label: 'Bhagavad Gita', path: '/bhagavad-gita' },
            {
              label: `Chapter ${verse.chapterNumber}${chapter ? `: ${chapter.titleEnglish}` : ''}`,
              path: `/bhagavad-gita/chapter-${verse.chapterNumber}`,
            },
            { label: `Verse ${verse.verseNumber}` },
          ]}
        />

        <header className="space-y-3 mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-saffron)]">
            Bhagavad Gita · Chapter {verse.chapterNumber}, Verse {verse.verseNumber}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
            Bhagavad Gita {verse.chapterNumber}.{verse.verseNumber} — Meaning &amp; Reflection
          </h1>
          {chapter && (
            <p className="text-sm text-[var(--text-secondary)]">
              From <span className="font-sanskrit text-[var(--accent-gold)]">{chapter.titleSanskrit}</span> ({chapter.titleEnglish})
            </p>
          )}
        </header>

        <section className="editorial-card editorial-shadow rounded-xl p-7 sm:p-12 space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Original Sanskrit
            </p>
            <p className="font-sanskrit text-2xl sm:text-4xl text-[var(--text-primary)] leading-[1.9] whitespace-pre-line">
              {verse.sanskrit}
            </p>
            {verse.transliteration && (
              <p className="text-sm sm:text-base italic text-[var(--text-muted)] max-w-2xl mx-auto leading-relaxed">
                {verse.transliteration}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-y border-[var(--border-subtle)] py-4">
            <button
              type="button"
              onClick={() => void handleToggleAudio(verse)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium hover:bg-[var(--brand-forest-hover)] transition-colors"
            >
              {loadingRef === refKey ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : playingRef === refKey ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              {playingRef === refKey ? 'Stop Audio' : 'Listen'}
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(verse)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[var(--accent-gold)] transition-colors"
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : ''}`} />
              {isBookmarked ? 'Saved' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={() => onMarkRead(verse)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-medium hover:border-[var(--brand-forest)] transition-colors"
            >
              {isRead ? 'Marked Read' : 'Mark Read'}
            </button>
            <button
              type="button"
              onClick={() => onShareVerse(verse)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-medium hover:border-[var(--accent-gold)] transition-colors"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${verse.sanskrit}\n\n${enTrans}\n— Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\nhttps://gitascroll.amplify.app/bhagavad-gita/chapter-${verse.chapterNumber}/verse-${verse.verseNumber}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-emerald-600/35 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 text-sm font-medium hover:border-emerald-600 transition-colors"
            >
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onAskAboutVerse(verse)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] text-sm font-medium"
            >
              <MessageCircle className="w-4 h-4" />
              Ask Krishna
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)] mb-2">
                English Translation
              </h2>
              <p className="font-display text-xl text-[var(--text-primary)] leading-relaxed">{enTrans}</p>
              {enClassical && (
                <p className="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
                  <strong>Classical translation:</strong> {enClassical}
                </p>
              )}
            </div>

            {hiTrans && (
              <div className="pt-5 border-t border-[var(--border-subtle)]">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)] mb-2">
                  हिंदी अर्थ (Hindi Translation)
                </h2>
                <p className="font-hindi text-lg text-[var(--text-primary)] leading-relaxed">{hiTrans}</p>
              </div>
            )}

            {enExp && (
              <div className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)] mb-2">
                    Explanation
                  </h2>
                  <p className="text-base text-[var(--text-secondary)] leading-relaxed">{enExp.meaning}</p>
                </div>
                {enExp.practicalApplication && (
                  <div className="rounded-lg bg-[var(--bg-hero-tint)] border border-[var(--border-subtle)] p-5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--brand-forest)] mb-1.5">
                      Practical Application
                    </h3>
                    <p className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
                      {enExp.practicalApplication}
                    </p>
                  </div>
                )}
              </div>
            )}

            {hiExp && (
              <div className="pt-5 border-t border-[var(--border-subtle)]">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)] mb-2">
                  व्याख्या (Hindi Explanation)
                </h2>
                <p className="font-hindi text-base text-[var(--text-secondary)] leading-relaxed">{hiExp.meaning}</p>
              </div>
            )}
          </div>
        </section>

        {/* Topic-Matched Related Verses for internal SEO linking & deeper study */}
        {(() => {
          const related = verses
            .filter(
              (v) =>
                !(v.chapterNumber === verse.chapterNumber && v.verseNumber === verse.verseNumber) &&
                v.topics.some((t) => verse.topics.includes(t)),
            )
            .slice(0, 3);
          if (related.length === 0) return null;
          return (
            <section className="mt-12 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Related Teachings</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {related.map((rv) => (
                  <a
                    key={`${rv.chapterNumber}:${rv.verseNumber}`}
                    href={`/bhagavad-gita/chapter-${rv.chapterNumber}/verse-${rv.verseNumber}`}
                    onClick={(e) => go(e, `/bhagavad-gita/chapter-${rv.chapterNumber}/verse-${rv.verseNumber}`)}
                    className="editorial-card rounded-xl p-5 hover:border-[var(--accent-gold)] transition-colors space-y-2"
                  >
                    <p className="text-xs font-semibold text-[var(--accent-saffron)]">
                      Bhagavad Gita {rv.chapterNumber}.{rv.verseNumber}
                    </p>
                    <p className="font-sanskrit text-base line-clamp-2">{rv.sanskrit}</p>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {rv.translations.find((t) => t.language === 'en')?.text ?? ''}
                    </p>
                  </a>
                ))}
              </div>
            </section>
          );
        })()}

        <nav
          aria-label="Verse pagination"
          className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
        >
          {prev ? (
            <a
              href={`/bhagavad-gita/chapter-${prev.chapterNumber}/verse-${prev.verseNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${prev.chapterNumber}/verse-${prev.verseNumber}`)}
              className="editorial-card rounded-lg px-5 py-4 flex items-center gap-3 hover:border-[var(--accent-gold)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--brand-forest)] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">Previous</p>
                <p className="text-sm font-semibold">BG {prev.chapterNumber}.{prev.verseNumber}</p>
              </div>
            </a>
          ) : (
            <div />
          )}

          {next && (
            <a
              href={`/bhagavad-gita/chapter-${next.chapterNumber}/verse-${next.verseNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${next.chapterNumber}/verse-${next.verseNumber}`)}
              className="editorial-card rounded-lg px-5 py-4 flex items-center justify-end gap-3 hover:border-[var(--accent-gold)] transition-colors text-right"
            >
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">Next Verse</p>
                <p className="text-sm font-semibold">BG {next.chapterNumber}.{next.verseNumber}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--brand-forest)] shrink-0" />
            </a>
          )}
        </nav>
      </article>
    );
  }

  // --- INDIVIDUAL CHAPTER SEO PAGE: /bhagavad-gita/chapter-:ch ---
  if (route.kind === 'chapter-seo') {
    const chapter = chapters.find((c) => c.chapterNumber === route.chapterNumber);
    const chapterVerses = verses.filter((v) => v.chapterNumber === route.chapterNumber);
    const prevCh = chapters.find((c) => c.chapterNumber === route.chapterNumber - 1);
    const nextCh = chapters.find((c) => c.chapterNumber === route.chapterNumber + 1);

    if (!chapter) {
      return (
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold">Chapter not found</h1>
          <a href="/bhagavad-gita/chapters" onClick={(e) => go(e, '/bhagavad-gita/chapters')} className="text-sm font-semibold text-[var(--brand-forest)] underline">
            View all 18 chapters
          </a>
        </div>
      );
    }

    const prog = calculateChapterProgress(chapter.chapterNumber, chapter.verseCount, readVerses);

    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <Breadcrumbs
          items={[
            { label: 'Home', path: '/' },
            { label: 'Bhagavad Gita', path: '/bhagavad-gita' },
            { label: 'Chapters', path: '/bhagavad-gita/chapters' },
            { label: `Chapter ${chapter.chapterNumber}` },
          ]}
        />

        <header className="editorial-card rounded-xl p-8 sm:p-12 mb-10 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-saffron)]">
            Chapter {chapter.chapterNumber} of 18 · {chapter.verseCount} Verses
          </p>
          <p className="font-sanskrit text-2xl sm:text-3xl text-[var(--accent-gold)]">
            {chapter.titleSanskrit}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight">
            {chapter.titleEnglish}
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            {chapter.summaryEnglish}
          </p>
          {chapter.summaryHindi && (
            <p className="font-hindi text-sm text-[var(--text-muted)] leading-relaxed max-w-3xl">
              {chapter.summaryHindi}
            </p>
          )}
          <div className="pt-4 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px] max-w-xs space-y-1.5">
              <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                <div className="h-full bg-[var(--brand-forest)]" style={{ width: `${prog.percentage}%` }} />
              </div>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {prog.readCount} of {chapter.verseCount} verses read ({prog.percentage}%)
              </p>
            </div>
            <a
              href={`/bhagavad-gita/chapter-${chapter.chapterNumber}/verse-1`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${chapter.chapterNumber}/verse-1`)}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium"
            >
              Start Reading Verse 1
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold mb-4">
            All Verses in Chapter {chapter.chapterNumber}
          </h2>
          {chapterVerses.map((v) => {
            const en = v.translations.find((t) => t.language === 'en')?.text ?? '';
            const hi = v.translations.find((t) => t.language === 'hi')?.text ?? '';
            return (
              <a
                key={`${v.chapterNumber}:${v.verseNumber}`}
                href={`/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`}
                onClick={(e) => go(e, `/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`)}
                className="block editorial-card rounded-xl p-6 hover:border-[var(--accent-gold)] transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--accent-saffron)]">
                    Verse {v.chapterNumber}.{v.verseNumber}
                  </span>
                  <span className="text-[var(--brand-forest)] font-medium inline-flex items-center gap-1">
                    Read explanation <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="font-sanskrit text-lg sm:text-xl text-[var(--text-primary)] whitespace-pre-line">
                  {v.sanskrit}
                </p>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">{en}</p>
                {hi && <p className="font-hindi text-xs text-[var(--text-muted)] line-clamp-2">{hi}</p>}
              </a>
            );
          })}
        </section>

        <nav className="mt-12 flex flex-col sm:flex-row justify-between gap-4">
          {prevCh ? (
            <a
              href={`/bhagavad-gita/chapter-${prevCh.chapterNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${prevCh.chapterNumber}`)}
              className="editorial-card rounded-lg px-5 py-4 flex items-center gap-3 hover:border-[var(--accent-gold)]"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--brand-forest)]" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">Previous Chapter</p>
                <p className="text-sm font-semibold">Chapter {prevCh.chapterNumber}: {prevCh.titleEnglish}</p>
              </div>
            </a>
          ) : (
            <div />
          )}
          {nextCh && (
            <a
              href={`/bhagavad-gita/chapter-${nextCh.chapterNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${nextCh.chapterNumber}`)}
              className="editorial-card rounded-lg px-5 py-4 flex items-center justify-end gap-3 hover:border-[var(--accent-gold)] text-right"
            >
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">Next Chapter</p>
                <p className="text-sm font-semibold">Chapter {nextCh.chapterNumber}: {nextCh.titleEnglish}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--brand-forest)]" />
            </a>
          )}
        </nav>
      </div>
    );
  }

  // --- ALL 18 CHAPTERS DIRECTORY ---
  if (route.kind === 'chapters') {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'Bhagavad Gita', path: '/bhagavad-gita' }, { label: 'All 18 Chapters' }]} />
        <header className="max-w-3xl space-y-3 mb-12">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
            All 18 Chapters of the Bhagavad Gita
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed">
            Explore every chapter in order — 701 verses with Sanskrit Devanagari, transliteration,
            Hindi and English translations, and practical reflections.
          </p>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {chapters.map((ch) => {
            const prog = calculateChapterProgress(ch.chapterNumber, ch.verseCount, readVerses);
            return (
              <a
                key={ch.chapterNumber}
                href={`/bhagavad-gita/chapter-${ch.chapterNumber}`}
                onClick={(e) => go(e, `/bhagavad-gita/chapter-${ch.chapterNumber}`)}
                className="editorial-card rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-[var(--accent-gold)] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-[var(--text-muted)]">
                    <span className="font-semibold uppercase tracking-[0.12em] text-[var(--accent-saffron)]">
                      Chapter {ch.chapterNumber}
                    </span>
                    <span>{ch.verseCount} verses</span>
                  </div>
                  <p className="font-sanskrit text-base text-[var(--accent-gold)]">{ch.titleSanskrit}</p>
                  <h2 className="font-display text-xl font-semibold">{ch.titleEnglish}</h2>
                  <p className="text-sm text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                    {ch.summaryEnglish}
                  </p>
                </div>
                <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="h-1 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                    <div className="h-full bg-[var(--brand-forest)]" style={{ width: `${prog.percentage}%` }} />
                  </div>
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-[var(--text-muted)]">{prog.percentage}% read</span>
                    <span className="text-[var(--brand-forest)]">Open chapter →</span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    );
  }

  // --- VERSE OF THE DAY PAGE ---
  if (route.kind === 'verse-of-day') {
    const v = daily?.verse ?? verses[0];
    if (!v) return null;
    const en = v.translations.find((t) => t.language === 'en')?.text ?? '';
    const hi = v.translations.find((t) => t.language === 'hi')?.text ?? '';
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'Verse of the Day' }]} />
        <header className="space-y-3 mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-saffron)]">
            Daily Wisdom · {daily?.date ?? 'Today'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
            Bhagavad Gita Verse of the Day
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)]">
            One thoughtfully chosen verse each day for calm reflection and practical action.
          </p>
        </header>
        <article className="editorial-card editorial-shadow rounded-xl p-8 sm:p-14 space-y-7 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
            Bhagavad Gita {v.chapterNumber}.{v.verseNumber}
          </p>
          <p className="font-sanskrit text-2xl sm:text-4xl leading-[1.9] whitespace-pre-line">{v.sanskrit}</p>
          {hi && <p className="font-hindi text-lg text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">{hi}</p>}
          <p className="font-display text-xl max-w-2xl mx-auto leading-relaxed">“{en}”</p>
          {daily?.reflectionEnglish && (
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed pt-4 border-t border-[var(--border-subtle)]">
              {daily.reflectionEnglish}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button type="button" onClick={() => onToggleBookmark(v)} className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-[var(--border-strong)] text-sm font-medium">
              <Bookmark className="w-4 h-4" /> Save Verse
            </button>
            <button type="button" onClick={() => onShareVerse(v)} className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium">
              <Share2 className="w-4 h-4" /> Share Card
            </button>
            <a href={`/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`} onClick={(e) => go(e, `/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`)} className="inline-flex items-center gap-1.5 h-11 px-5 rounded-lg text-sm font-semibold text-[var(--brand-forest)] underline">
              Read full verse page →
            </a>
          </div>
        </article>
      </div>
    );
  }

  // --- SEARCHABLE / THEME VERSES HUB ---
  if (route.kind === 'verses-hub') {
    const filtered = filteredHubVerses;

    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'Verses' }]} />
        <header className="space-y-4 max-w-3xl">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
            Search Bhagavad Gita Verses by Theme
          </h1>
          <p className="text-base text-[var(--text-secondary)]">
            Find guidance on overthinking, karma, attachment, failure, purpose, and inner peace.
          </p>
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search karma, mind, peace, or 2.47..."
              className="w-full h-12 pl-11 pr-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CURATED_THEMES.map((t) => (
              <button
                key={t.query}
                type="button"
                onClick={() => setSearchQuery(t.query)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  searchQuery.toLowerCase() === t.query
                    ? 'bg-[var(--brand-forest)] text-[#FAF7F0] border-[var(--brand-forest)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <div className="space-y-4">
          {filtered.map((v) => (
            <a
              key={`${v.chapterNumber}:${v.verseNumber}`}
              href={`/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`)}
              className="block editorial-card rounded-xl p-6 hover:border-[var(--accent-gold)] transition-colors space-y-2"
            >
              <span className="text-xs font-semibold text-[var(--accent-saffron)]">
                Bhagavad Gita {v.chapterNumber}.{v.verseNumber}
              </span>
              <p className="font-sanskrit text-lg whitespace-pre-line">{v.sanskrit}</p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {v.translations.find((t) => t.language === 'en')?.text ?? ''}
              </p>
            </a>
          ))}
        </div>
      </div>
    );
  }

  // --- BHAGAVAD GITA GUIDE (AEO / GEO HUB) ---
  if (route.kind === 'gita-guide') {
    return (
      <article className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'Bhagavad Gita Guide' }]} />
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-saffron)]">
            Complete Guide
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-tight">
            What is the Bhagavad Gita? A Clear Guide for Modern Readers
          </h1>
          <p className="text-lg text-[var(--text-secondary)] leading-relaxed">
            The Bhagavad Gita (“Song of the Lord”) is one of the world’s most enduring works of
            philosophy and spirituality — a dialogue between Prince Arjuna and Lord Krishna on
            purpose, inner clarity, selfless action, and peace amid uncertainty.
          </p>
        </header>

        <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold">How many verses are in the Bhagavad Gita?</h2>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed">
            The traditional recension contains <strong>18 chapters</strong> and <strong>700–701 verses</strong>{' '}
            (depending on whether Chapter 13’s opening verse spoken by Arjuna is included). GitaScroll
            presents the complete <strong>701-verse</strong> edition with Sanskrit Devanagari,
            transliteration, Hindi, and English translations.
          </p>
        </section>

        <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold">What does the Bhagavad Gita say about karma?</h2>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed">
            In its most famous verse —{' '}
            <a href="/bhagavad-gita/chapter-2/verse-47" onClick={(e) => go(e, '/bhagavad-gita/chapter-2/verse-47')} className="text-[var(--brand-forest)] font-semibold underline">
              Bhagavad Gita 2.47
            </a>{' '}
            — Krishna teaches Karma Yoga: dedicate yourself fully to right action while releasing
            anxiety over the outcome. Effort is within your hands; clinging to results clouds clarity.
          </p>
        </section>

        <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold">How can I apply Bhagavad Gita teachings in daily life?</h2>
          <ul className="space-y-3 text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-6">
            <li><strong>Steady the mind daily:</strong> As BG 6.35 teaches, restlessness softens through gentle, repeated practice (<em>abhyasa</em>) and letting go (<em>vairagya</em>).</li>
            <li><strong>Meet difficulty with equanimity:</strong> BG 2.48 describes yoga as balanced composure in both success and setback.</li>
            <li><strong>Lead with intention, not comparison:</strong> BG 3.35 encourages honoring your own authentic path (<em>svadharma</em>).</li>
          </ul>
        </section>

        <div className="editorial-card rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold">Start reading right away</h2>
            <p className="text-sm text-[var(--text-secondary)]">Browse all 18 chapters or ask Krishna a question about your day.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href="/bhagavad-gita/chapters" onClick={(e) => go(e, '/bhagavad-gita/chapters')} className="h-11 px-5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium inline-flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Browse 18 Chapters
            </a>
            <a href="/ask-krishna" onClick={(e) => go(e, '/ask-krishna')} className="h-11 px-5 rounded-lg border border-[var(--border-strong)] text-sm font-medium inline-flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[var(--accent-gold)]" /> Ask Krishna
            </a>
          </div>
        </div>
      </article>
    );
  }

  // --- ENGLISH / HINDI LANGUAGE HUBS ---
  if (route.kind === 'lang-hub') {
    const isHi = route.language === 'hi';
    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: isHi ? 'गीता हिंदी में' : 'Bhagavad Gita in English' }]} />
        <header className="space-y-4 max-w-3xl">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
            {isHi ? 'श्रीमद्भगवद्गीता — सरल हिंदी अर्थ सहित' : 'Read the Bhagavad Gita in English'}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
            {isHi
              ? 'सभी 18 अध्याय और 701 श्लोक मूल संस्कृत, सरल हिंदी अनुवाद और दैनिक जीवन में उपयोगी व्याख्या के साथ पढ़ें।'
              : 'Read all 18 chapters and 701 verses with clear modern English translations, original Sanskrit, classical commentary, and practical daily reflections.'}
          </p>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {chapters.map((ch) => (
            <a
              key={ch.chapterNumber}
              href={`/bhagavad-gita/chapter-${ch.chapterNumber}`}
              onClick={(e) => go(e, `/bhagavad-gita/chapter-${ch.chapterNumber}`)}
              className="editorial-card rounded-xl p-5 hover:border-[var(--accent-gold)] transition-colors space-y-1.5"
            >
              <p className="text-xs font-semibold text-[var(--accent-saffron)]">
                {isHi ? `अध्याय ${ch.chapterNumber}` : `Chapter ${ch.chapterNumber}`} · {ch.verseCount} {isHi ? 'श्लोक' : 'verses'}
              </p>
              <h2 className={isHi ? 'font-hindi text-lg font-semibold' : 'font-display text-lg font-semibold'}>
                {isHi ? ch.titleHindi : ch.titleEnglish}
              </h2>
              <p className={isHi ? 'font-hindi text-xs text-[var(--text-secondary)] line-clamp-2' : 'text-xs text-[var(--text-secondary)] line-clamp-2'}>
                {isHi ? ch.summaryHindi : ch.summaryEnglish}
              </p>
            </a>
          ))}
        </div>
      </div>
    );
  }

  // --- ABOUT PAGE ---
  return (
    <article className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'About GitaScroll' }]} />
      <header className="space-y-3">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">About GitaScroll</h1>
        <p className="text-lg text-[var(--text-secondary)] leading-relaxed">
          GitaScroll makes the timeless teachings of the Bhagavad Gita calm, readable, and
          genuinely useful for everyday life — free forever for all 701 verses.
        </p>
      </header>
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-2xl font-semibold">Scripture Sources &amp; Integrity</h2>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          All 18 chapters and 701 Sanskrit verses, transliterations, Hindi and English translations
          are drawn from the open recension at{' '}
          <a href="https://bhagwadgita.info/" target="_blank" rel="noopener noreferrer" className="text-[var(--brand-forest)] underline font-medium">
            bhagwadgita.info
          </a>
          , including translations by Swami Sivananda and Swami Ramsukhdas alongside clear modern
          editions.
        </p>
      </section>
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-2xl font-semibold">About Ask Krishna AI</h2>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          Ask Krishna uses retrieval-grounded AI to point you to relevant Bhagavad Gita verses and
          offer thoughtful reflection. It never claims to be a divine incarnation and is not a
          substitute for authentic scriptural study, qualified teachers, or professional care.
        </p>
      </section>
    </article>
  );
};
