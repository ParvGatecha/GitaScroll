// src/components/ReadView.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Repeat,
  Search,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppLanguage,
  AudioLanguage,
  AudioVoiceName,
  ChapterData,
  DisplayLanguage,
  VerseData,
} from '../types/gita.ts';
import { getCopy } from '../lib/i18n.ts';
import { calculateChapterProgress } from '../utils/readingStats.ts';
import {
  playVerseRecitation,
  preloadVerseRecitation,
  stopRecitation,
} from '../lib/audio.ts';
import {
  AUDIO_LANGUAGE_OPTIONS,
  AUDIO_VOICE_OPTIONS,
  buildRecitationScript,
  buildRecitationSegments,
} from '../utils/audioScript.ts';
import { getNextAutoScrollIndex } from '../utils/audioStream.ts';

interface ReadViewProps {
  chapters: ChapterData[];
  verses: VerseData[];
  selectedChapter: number | null;
  highlightVerse: number | null;
  appLanguage: AppLanguage;
  displayLanguages: DisplayLanguage[];
  audioLanguage: AudioLanguage;
  audioVoice: AudioVoiceName;
  audioAutoScroll: boolean;
  fontSize: number;
  bookmarks: string[];
  readVerses: string[];
  onSelectChapter: (chapterNumber: number | null) => void;
  onFontSizeChange: (size: number) => void;
  onToggleDisplayLanguage: (lang: DisplayLanguage) => void;
  onAudioLanguageChange: (lang: AudioLanguage) => void;
  onAudioVoiceChange: (voice: AudioVoiceName) => void;
  onAudioAutoScrollChange: (enabled: boolean) => void;
  onAudioError: (message: string) => void;
  onToggleBookmark: (v: VerseData) => void;
  onMarkRead: (v: VerseData) => void;
  onShareVerse: (v: VerseData) => void;
  onAskAboutVerse: (v: VerseData) => void;
}

export const ReadView: React.FC<ReadViewProps> = ({
  chapters,
  verses,
  selectedChapter,
  highlightVerse,
  appLanguage,
  displayLanguages,
  audioLanguage,
  audioVoice,
  audioAutoScroll,
  fontSize,
  bookmarks,
  readVerses,
  onSelectChapter,
  onFontSizeChange,
  onToggleDisplayLanguage,
  onAudioLanguageChange,
  onAudioVoiceChange,
  onAudioAutoScrollChange,
  onAudioError,
  onToggleBookmark,
  onMarkRead,
  onShareVerse,
  onAskAboutVerse,
}) => {
  const copy = getCopy(appLanguage);
  const [searchQuery, setSearchQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [translatorChoice, setTranslatorChoice] = useState<Record<string, number>>({});
  const [hiTranslatorChoice, setHiTranslatorChoice] = useState<Record<string, number>>({});

  const audioAutoScrollRef = useRef(audioAutoScroll);
  const audioLanguageRef = useRef(audioLanguage);
  const audioVoiceRef = useRef(audioVoice);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  audioAutoScrollRef.current = audioAutoScroll;
  audioLanguageRef.current = audioLanguage;
  audioVoiceRef.current = audioVoice;

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      stopRecitation();
      setPlayingId(null);
      setLoadingId(null);
    };
  }, [selectedChapter]);

  useEffect(() => {
    if (selectedChapter && highlightVerse) {
      const el = document.getElementById(`verse-${selectedChapter}-${highlightVerse}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [selectedChapter, highlightVerse]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingChapters = useMemo(() => {
    if (!normalizedQuery) return chapters;
    return chapters.filter((ch) => {
      const hay = `${ch.chapterNumber} ${ch.titleEnglish} ${ch.titleHindi} ${ch.titleSanskrit} ${ch.transliteration} ${ch.summaryEnglish}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [chapters, normalizedQuery]);

  const matchingVerses = useMemo(() => {
    if (!normalizedQuery) return [];
    const refMatch = normalizedQuery.match(/^(\d{1,2})[:.\s]+(\d{1,2})$/);
    if (refMatch) {
      const ch = Number(refMatch[1]);
      const vs = Number(refMatch[2]);
      return verses.filter((v) => v.chapterNumber === ch && v.verseNumber === vs);
    }
    return verses
      .filter((v) => {
        const hay = [
          `${v.chapterNumber}.${v.verseNumber}`,
          v.sanskrit,
          v.transliteration,
          ...v.translations.map((t) => t.text),
          ...v.explanations.map((e) => e.meaning),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(normalizedQuery);
      })
      .slice(0, 12);
  }, [verses, normalizedQuery]);

  const activeChapter = chapters.find((c) => c.chapterNumber === selectedChapter) ?? null;
  const chapterVerses = useMemo(() => {
    if (!selectedChapter) return [];
    return verses
      .filter((v) => v.chapterNumber === selectedChapter)
      .sort((a, b) => a.verseNumber - b.verseNumber);
  }, [verses, selectedChapter]);

  const chapterVersesRef = useRef<VerseData[]>(chapterVerses);
  chapterVersesRef.current = chapterVerses;

  const playVerseAtIndex = (idx: number) => {
    const v = chapterVersesRef.current[idx];
    if (!v) return;
    clearAutoAdvance();

    const lang = audioLanguageRef.current;
    const voice = audioVoiceRef.current;
    const segments = buildRecitationSegments(v, lang);
    const script = buildRecitationScript(v, lang);

    // Only warm up the next verse when Auto-Scroll is ON so single-verse plays preserve TTS quota
    if (audioAutoScrollRef.current) {
      const nextVerse = chapterVersesRef.current[idx + 1];
      if (nextVerse) {
        const nextSegments = buildRecitationSegments(nextVerse, lang);
        const nextScript = buildRecitationScript(nextVerse, lang);
        if (nextScript && nextSegments.length > 0) {
          preloadVerseRecitation({
            text: nextScript,
            segments: nextSegments,
            audioLanguage: lang,
            voiceName: voice,
            verseKey: `${nextVerse.chapterNumber}:${nextVerse.verseNumber}`,
          });
        }
      }
    }

    void playVerseRecitation({
      text: script,
      segments,
      audioLanguage: lang,
      voiceName: voice,
      verseKey: `${v.chapterNumber}:${v.verseNumber}`,
      onLoading: () => {
        setPlayingId(null);
        setLoadingId(v.id);
      },
      onStart: () => {
        setLoadingId(null);
        setPlayingId(v.id);
      },
      onEnd: () => {
        setLoadingId(null);
        setPlayingId(null);
        const nextIdx = getNextAutoScrollIndex(
          idx,
          chapterVersesRef.current.length,
          audioAutoScrollRef.current,
        );
        if (nextIdx !== null) {
          autoAdvanceTimerRef.current = setTimeout(() => {
            autoAdvanceTimerRef.current = null;
            const target = chapterVersesRef.current[nextIdx];
            if (!target || !audioAutoScrollRef.current) return;
            const el = document.getElementById(
              `verse-${target.chapterNumber}-${target.verseNumber}`,
            );
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            playVerseAtIndex(nextIdx);
          }, 450);
        }
      },
      onError: (msg) => {
        clearAutoAdvance();
        setLoadingId(null);
        setPlayingId(null);
        onAudioError(msg);
      },
    });
  };

  const handleAudio = (v: VerseData) => {
    if (playingId === v.id || loadingId === v.id) {
      clearAutoAdvance();
      stopRecitation();
      setPlayingId(null);
      setLoadingId(null);
      return;
    }
    const idx = chapterVersesRef.current.findIndex((item) => item.id === v.id);
    if (idx >= 0) {
      playVerseAtIndex(idx);
    }
  };

  // --- CHAPTER READER VIEW ---
  if (activeChapter) {
    const progress = calculateChapterProgress(
      activeChapter.chapterNumber,
      Math.max(1, chapterVerses.length),
      readVerses,
    );

    return (
      <div className="h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-8">
        {/* Sticky Chapter Toolbar */}
        <div className="sticky top-0 z-20 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-8 py-3">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelectChapter(null)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              {copy.read.backToChapters}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {/* Language Switch */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                {(['sa', 'hi', 'en'] as DisplayLanguage[]).map((lang) => {
                  const active = displayLanguages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onToggleDisplayLanguage(lang)}
                      aria-pressed={active}
                      className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {lang === 'sa' ? 'संस्कृत' : lang === 'hi' ? 'हिंदी' : 'EN'}
                    </button>
                  );
                })}
              </div>

              {/* Audio Language, Voice & Auto-Scroll Selector */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
                <select
                  aria-label="Audio recitation language"
                  value={audioLanguage}
                  onChange={(e) => {
                    clearAutoAdvance();
                    stopRecitation();
                    setPlayingId(null);
                    setLoadingId(null);
                    onAudioLanguageChange(e.target.value as AudioLanguage);
                  }}
                  className="min-h-[30px] bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                >
                  {AUDIO_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#14223B] text-[#F9F5ED]">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true" className="text-[var(--border-subtle)]">|</span>
                <select
                  aria-label="Narrator voice"
                  value={audioVoice}
                  onChange={(e) => {
                    clearAutoAdvance();
                    stopRecitation();
                    setPlayingId(null);
                    setLoadingId(null);
                    onAudioVoiceChange(e.target.value as AudioVoiceName);
                  }}
                  className="min-h-[30px] bg-transparent text-xs font-medium text-[var(--text-secondary)] focus:outline-none cursor-pointer"
                >
                  {AUDIO_VOICE_OPTIONS.map((vOpt) => (
                    <option key={vOpt.id} value={vOpt.id} className="bg-[#14223B] text-[#F9F5ED]">
                      {vOpt.label}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true" className="text-[var(--border-subtle)]">|</span>
                <button
                  type="button"
                  onClick={() => onAudioAutoScrollChange(!audioAutoScroll)}
                  data-testid="read-autoscroll-btn"
                  aria-label="Toggle auto-scroll continuous audio"
                  aria-pressed={audioAutoScroll}
                  className={`min-h-[28px] px-2 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    audioAutoScroll
                      ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Repeat className="w-3 h-3 shrink-0" />
                  <span>Auto</span>
                </button>
              </div>

              {/* Font Size Controls */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onFontSizeChange(Math.max(14, fontSize - 2))}
                  aria-label="Decrease text size"
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs px-1.5 tabular-nums text-[var(--text-muted)]">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => onFontSizeChange(Math.min(26, fontSize + 2))}
                  aria-label="Increase text size"
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-8 space-y-8">
          {/* Chapter Editorial Header */}
          <header className="space-y-3 pb-6 border-b border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--accent-gold)]">
              <span>CHAPTER {activeChapter.chapterNumber} OF 18</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {activeChapter.verseCount} {copy.read.versesLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {progress.percentage}% read
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-balance">
              {appLanguage === 'hi' ? activeChapter.titleHindi : activeChapter.titleEnglish}
            </h1>
            <p className="font-sanskrit text-xl text-[var(--accent-gold)]">
              {activeChapter.titleSanskrit}{' '}
              <span className="font-display italic text-sm text-[var(--text-muted)] ml-2">
                {activeChapter.transliteration}
              </span>
            </p>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
              {appLanguage === 'hi' ? activeChapter.summaryHindi : activeChapter.summaryEnglish}
            </p>

            {/* Chapter Progress Bar */}
            <div className="pt-2 max-w-md">
              <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D6AD69] transition-all duration-300"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            </div>
          </header>

          {/* Verses List */}
          <div className="space-y-6">
            {chapterVerses.map((v) => {
              const vKey = `${v.chapterNumber}:${v.verseNumber}`;
              const isBookmarked = bookmarks.includes(vKey);
              const isRead = readVerses.includes(vKey);
              const isHighlighted = highlightVerse === v.verseNumber;

              const enTranslations = v.translations.filter((t) => t.language === 'en');
              const chosenEnIdx = translatorChoice[v.id] ?? 0;
              const activeEn = enTranslations[chosenEnIdx] ?? enTranslations[0];
              const hiTranslations = v.translations.filter((t) => t.language === 'hi');
              const chosenHiIdx = hiTranslatorChoice[v.id] ?? 0;
              const activeHi = hiTranslations[chosenHiIdx] ?? hiTranslations[0];
              const activeExp =
                v.explanations.find((e) => e.language === appLanguage) ?? v.explanations[0];

              return (
                <article
                  key={v.id}
                  id={`verse-${v.chapterNumber}-${v.verseNumber}`}
                  className={`rounded-3xl p-6 sm:p-8 bg-[var(--bg-surface)] border transition-colors space-y-5 ${
                    isHighlighted ? 'border-[#D6AD69]' : 'border-[var(--border-subtle)]'
                  }`}
                >
                  {/* Verse Top Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                      <span>
                        VERSE {v.chapterNumber}.{v.verseNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-normal text-[var(--text-muted)]">{v.speaker}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAudio(v)}
                        aria-label={
                          loadingId === v.id
                            ? `Loading audio for verse ${v.chapterNumber}.${v.verseNumber}`
                            : playingId === v.id
                              ? 'Stop audio'
                              : `Listen to verse ${v.chapterNumber}.${v.verseNumber}`
                        }
                        className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                          playingId === v.id || loadingId === v.id
                            ? 'bg-[#D6AD69] text-[#101B30]'
                            : 'hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {loadingId === v.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : playingId === v.id ? (
                          <VolumeX className="w-4 h-4" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleBookmark(v)}
                        aria-label={isBookmarked ? `Remove bookmark ${v.chapterNumber}.${v.verseNumber}` : `Bookmark ${v.chapterNumber}.${v.verseNumber}`}
                        aria-pressed={isBookmarked}
                        className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[var(--bg-surface-elevated)] transition-colors"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            isBookmarked ? 'text-[#D6AD69] fill-[#D6AD69]' : 'text-[var(--text-secondary)]'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onShareVerse(v)}
                        aria-label={`Share verse ${v.chapterNumber}.${v.verseNumber}`}
                        className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Sanskrit & IAST */}
                  {displayLanguages.includes('sa') && (
                    <div className="space-y-2">
                      <p
                        className="font-sanskrit font-semibold text-[var(--text-primary)] whitespace-pre-line"
                        style={{ fontSize: `${fontSize + 4}px` }}
                      >
                        {v.sanskrit}
                      </p>
                      <p
                        className="font-display italic text-[var(--accent-gold)] whitespace-pre-line"
                        style={{ fontSize: `${Math.max(13, fontSize - 2)}px` }}
                      >
                        {v.transliteration}
                      </p>
                    </div>
                  )}

                  {/* English Translation (with multiple translation switcher when available) */}
                  {displayLanguages.includes('en') && activeEn && (
                    <div className="space-y-2">
                      <p
                        className="text-[var(--text-primary)] leading-relaxed"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {activeEn.text}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          {activeEn.translator} · {activeEn.license}
                        </span>
                        {enTranslations.length > 1 && (
                          <div className="flex items-center gap-1">
                            {enTranslations.map((t, idx) => (
                              <button
                                key={t.translator}
                                type="button"
                                onClick={() =>
                                  setTranslatorChoice((prev) => ({ ...prev, [v.id]: idx }))
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                                  chosenEnIdx === idx
                                    ? 'bg-[#D6AD69]/20 text-[var(--accent-gold)]'
                                    : 'hover:bg-[var(--bg-surface-elevated)]'
                                }`}
                              >
                                {idx === 0 ? 'Clear English' : 'Classical'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Hindi Translation (with modern / classical switcher when available) */}
                  {displayLanguages.includes('hi') && activeHi && (
                    <div className="space-y-2 pt-1">
                      <p
                        className="font-hindi text-[var(--text-secondary)] leading-relaxed"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {activeHi.text}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          {activeHi.translator} · {activeHi.license}
                        </span>
                        {hiTranslations.length > 1 && (
                          <div className="flex items-center gap-1">
                            {hiTranslations.map((t, idx) => (
                              <button
                                key={t.translator}
                                type="button"
                                onClick={() =>
                                  setHiTranslatorChoice((prev) => ({ ...prev, [v.id]: idx }))
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                                  chosenHiIdx === idx
                                    ? 'bg-[#D6AD69]/20 text-[var(--accent-gold)]'
                                    : 'hover:bg-[var(--bg-surface-elevated)]'
                                }`}
                              >
                                {idx === 0 ? 'सरल हिंदी' : 'स्वामी रामसुखदास'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Meaning & Practical Application */}
                  {activeExp && (
                    <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--accent-gold)]">
                          {copy.discover.theMeaning.toUpperCase()}
                        </p>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {activeExp.meaning}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--accent-gold)]">
                          {copy.discover.practicalApp.toUpperCase()}
                        </p>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {activeExp.practicalApplication}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Verse Footer Actions */}
                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onMarkRead(v)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        isRead
                          ? 'bg-emerald-600/15 text-emerald-500'
                          : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isRead ? copy.read.readDone : copy.read.markRead}
                    </button>

                    <button
                      type="button"
                      onClick={() => onAskAboutVerse(v)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-[var(--accent-gold)] hover:bg-[#D6AD69]/10 flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {copy.discover.askAboutVerse}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Transparent Scripture Completeness Note */}
          {chapterVerses.length < activeChapter.verseCount && (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 text-xs text-[var(--text-muted)] leading-relaxed">
              Showing {chapterVerses.length} verified canonical key verses of Chapter{' '}
              {activeChapter.chapterNumber}’s {activeChapter.verseCount} total verses. GitaScroll
              never fabricates unverified Sanskrit shlokas—administrators can import complete
              verified 700-verse JSON or CSV scripture editions in Profile &rarr; Settings.
            </div>
          )}

          {/* Previous / Next Chapter Navigation */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <button
              type="button"
              disabled={activeChapter.chapterNumber <= 1}
              onClick={() => onSelectChapter(activeChapter.chapterNumber - 1)}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-medium flex items-center gap-2 disabled:opacity-40 hover:border-[#D6AD69]/60 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {copy.read.prevChapter}
            </button>

            <button
              type="button"
              disabled={activeChapter.chapterNumber >= 18}
              onClick={() => onSelectChapter(activeChapter.chapterNumber + 1)}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#D6AD69] text-[#101B30] text-sm font-semibold flex items-center gap-2 disabled:opacity-40 hover:bg-[#e3be7e] transition-colors"
            >
              {copy.read.nextChapter}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ALL 18 CHAPTERS OVERVIEW ---
  return (
    <div className="h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-[0.16em] text-[var(--accent-gold)]">
              {copy.read.subtitle.toUpperCase()}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold">
              {copy.read.title}
            </h1>
          </div>

          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.read.searchPlaceholder}
              aria-label="Search chapters, verses, or keywords"
              className="w-full min-h-[46px] pl-11 pr-4 py-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#D6AD69]"
            />
          </div>
        </div>

        {/* Instant Verse Search Results */}
        {normalizedQuery && matchingVerses.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--accent-gold)]">
              MATCHING VERSES ({matchingVerses.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matchingVerses.map((v) => {
                const en = v.translations.find((t) => t.language === 'en')?.text ?? '';
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      onSelectChapter(v.chapterNumber);
                    }}
                    className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#D6AD69]/60 text-left space-y-1.5 transition-colors"
                  >
                    <p className="text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                      Bhagavad Gita {v.chapterNumber}.{v.verseNumber}
                    </p>
                    <p className="font-sanskrit text-sm text-[var(--text-primary)] line-clamp-1">
                      {v.sanskrit}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{en}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 18-Chapter Grid */}
        {matchingChapters.length === 0 && matchingVerses.length === 0 ? (
          <div className="py-16 text-center text-[var(--text-muted)]">{copy.read.noResults}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {matchingChapters.map((ch) => {
              const loaded = ch.loadedVerseCount ?? verses.filter((v) => v.chapterNumber === ch.chapterNumber).length;
              const prog = calculateChapterProgress(ch.chapterNumber, Math.max(1, loaded), readVerses);

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter(ch.chapterNumber)}
                  className="group rounded-3xl p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#D6AD69]/60 text-left flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--accent-gold)] tabular-nums">
                        Chapter {String(ch.chapterNumber).padStart(2, '0')}
                      </span>
                      <span className="tabular-nums">
                        {ch.verseCount} verses · {loaded} verified
                      </span>
                    </div>

                    <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-gold)] transition-colors">
                      {appLanguage === 'hi' ? ch.titleHindi : ch.titleEnglish}
                    </h2>

                    <p className="font-sanskrit text-sm text-[var(--accent-gold)]/90">
                      {ch.titleSanskrit}
                      <span className="font-hindi text-xs text-[var(--text-muted)] ml-2">
                        {appLanguage === 'en' ? ch.titleHindi : ch.titleEnglish}
                      </span>
                    </p>

                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                      {appLanguage === 'hi' ? ch.summaryHindi : ch.summaryEnglish}
                    </p>
                  </div>

                  {/* Reading Progress */}
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                      <span>Reading progress</span>
                      <span>{prog.percentage}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D6AD69] transition-all"
                        style={{ width: `${prog.percentage}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
