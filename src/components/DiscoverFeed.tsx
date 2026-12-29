// src/components/DiscoverFeed.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  MessageCircle,
  Repeat,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AppLanguage,
  AudioLanguage,
  AudioVoiceName,
  DisplayLanguage,
  FeedMode,
  TopicData,
  VerseData,
  VerseRef,
} from '../types/gita.ts';
import { ARTWORK_ASSETS } from '../lib/artwork.ts';
import { getCopy } from '../lib/i18n.ts';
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
import { resolveSavedVerseIndex, sortVersesSequentially } from '../utils/readingStats.ts';

interface DiscoverFeedProps {
  verses: VerseData[];
  dailyVerse: VerseData | null;
  topics: TopicData[];
  appLanguage: AppLanguage;
  displayLanguages: DisplayLanguage[];
  audioLanguage: AudioLanguage;
  audioVoice: AudioVoiceName;
  audioAutoScroll: boolean;
  interests: string[];
  likes: string[];
  bookmarks: string[];
  mode: FeedMode;
  savedSequentialVerse: VerseRef | null;
  savedDiscoverVerse: VerseRef | null;
  onModeChange: (mode: FeedMode) => void;
  onPositionChange: (mode: FeedMode, ref: VerseRef) => void;
  onToggleLike: (v: VerseData) => void;
  onToggleBookmark: (v: VerseData) => void;
  onVerseViewed: (v: VerseData, mode: FeedMode) => void;
  onOpenInReader: (chapterNumber: number, verseNumber: number) => void;
  onAskAboutVerse: (v: VerseData) => void;
  onShareVerse: (v: VerseData) => void;
  onToggleDisplayLanguage: (lang: DisplayLanguage) => void;
  onAudioLanguageChange: (lang: AudioLanguage) => void;
  onAudioVoiceChange: (voice: AudioVoiceName) => void;
  onAudioAutoScrollChange: (enabled: boolean) => void;
  onAudioError: (message: string) => void;
}

export const DiscoverFeed: React.FC<DiscoverFeedProps> = ({
  verses,
  dailyVerse,
  topics,
  appLanguage,
  displayLanguages,
  audioLanguage,
  audioVoice,
  audioAutoScroll,
  interests,
  likes,
  bookmarks,
  mode,
  savedSequentialVerse,
  savedDiscoverVerse,
  onModeChange,
  onPositionChange,
  onToggleLike,
  onToggleBookmark,
  onVerseViewed,
  onOpenInReader,
  onAskAboutVerse,
  onShareVerse,
  onToggleDisplayLanguage,
  onAudioLanguageChange,
  onAudioVoiceChange,
  onAudioAutoScrollChange,
  onAudioError,
}) => {
  const copy = getCopy(appLanguage);
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [jumpMenuOpen, setJumpMenuOpen] = useState(false);
  const [jumpChapter, setJumpChapter] = useState<number>(1);
  const [playingVerseKey, setPlayingVerseKey] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [doubleTapHeart, setDoubleTapHeart] = useState(false);

  const lastTapRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);
  const audioAutoScrollRef = useRef<boolean>(audioAutoScroll);
  const audioLanguageRef = useRef<AudioLanguage>(audioLanguage);
  const audioVoiceRef = useRef<AudioVoiceName>(audioVoice);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);
  const prevModeTopicRef = useRef<string>(`${mode}:${selectedTopic}`);

  audioAutoScrollRef.current = audioAutoScroll;
  audioLanguageRef.current = audioLanguage;
  audioVoiceRef.current = audioVoice;

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    pendingAutoPlayRef.current = false;
  };

  const feedVerses = useMemo(() => {
    if (mode === 'daily') {
      return dailyVerse ? [dailyVerse] : verses.slice(0, 1);
    }
    if (mode === 'sequential') {
      return sortVersesSequentially(verses);
    }
    let filtered = verses;
    if (selectedTopic !== 'all') {
      filtered = verses.filter((v) => v.topics.includes(selectedTopic));
    }
    return [...filtered].sort((a, b) => {
      const a247 = a.chapterNumber === 2 && a.verseNumber === 47 ? 100 : 0;
      const b247 = b.chapterNumber === 2 && b.verseNumber === 47 ? 100 : 0;
      const aMatch = a.topics.filter((t) => interests.includes(t)).length;
      const bMatch = b.topics.filter((t) => interests.includes(t)).length;
      return b247 + bMatch - (a247 + aMatch) || a.canonicalIndex - b.canonicalIndex;
    });
  }, [verses, dailyVerse, mode, selectedTopic, interests]);

  const feedVersesRef = useRef<VerseData[]>(feedVerses);
  feedVersesRef.current = feedVerses;

  const savedRefForMode =
    mode === 'sequential'
      ? savedSequentialVerse
      : mode === 'discover'
        ? savedDiscoverVerse
        : null;

  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    resolveSavedVerseIndex(feedVerses, savedRefForMode),
  );
  const currentIndexRef = useRef<number>(currentIndex);
  currentIndexRef.current = currentIndex;

  // Sync restored position when switching modes, changing topic, or hydrating verses from Cloud SQL
  useEffect(() => {
    const modeTopicKey = `${mode}:${selectedTopic}`;
    const modeOrTopicChanged = prevModeTopicRef.current !== modeTopicKey;
    prevModeTopicRef.current = modeTopicKey;

    const nextResolved =
      mode === 'discover' && selectedTopic !== 'all'
        ? 0
        : resolveSavedVerseIndex(feedVerses, savedRefForMode);

    if (modeOrTopicChanged) {
      clearAutoAdvance();
      stopRecitation();
      setPlayingVerseKey(null);
      setAudioStatus('idle');
      setReflectionOpen(false);
      setAudioMenuOpen(false);
      currentIndexRef.current = nextResolved;
      setCurrentIndex(nextResolved);
      return;
    }

    // Avoid stopping active/auto-scrolled audio when savedRefForMode simply echoes our own navigation
    if (nextResolved !== currentIndexRef.current) {
      currentIndexRef.current = nextResolved;
      setCurrentIndex(nextResolved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedTopic, verses.length, savedRefForMode?.chapterNumber, savedRefForMode?.verseNumber]);

  const safeIndex = Math.min(currentIndex, Math.max(0, feedVerses.length - 1));
  const activeVerse = feedVerses[safeIndex];

  const preloadVerseAt = (idx: number, lang: AudioLanguage, voice: AudioVoiceName) => {
    const target = feedVersesRef.current[idx];
    if (!target) return;
    const segments = buildRecitationSegments(target, lang);
    const script = buildRecitationScript(target, lang);
    if (!script || segments.length === 0) return;
    preloadVerseRecitation({
      text: script,
      segments,
      audioLanguage: lang,
      voiceName: voice,
      verseKey: `${target.chapterNumber}:${target.verseNumber}`,
    });
  };

  const startPlaybackForVerse = (
    targetVerse: VerseData,
    idxAtPlay: number,
    lang: AudioLanguage = audioLanguageRef.current,
    voice: AudioVoiceName = audioVoiceRef.current,
  ) => {
    clearAutoAdvance();
    const targetKey = `${targetVerse.chapterNumber}:${targetVerse.verseNumber}`;
    const segments = buildRecitationSegments(targetVerse, lang);
    const script = buildRecitationScript(targetVerse, lang);
    setPlayingVerseKey(targetKey);

    // Only warm up the next verse while actively playing with Auto-Scroll ON (preserves TTS quota)
    if (audioAutoScrollRef.current) {
      preloadVerseAt(idxAtPlay + 1, lang, voice);
    }

    void playVerseRecitation({
      text: script,
      segments,
      audioLanguage: lang,
      voiceName: voice,
      verseKey: targetKey,
      onLoading: () => {
        setPlayingVerseKey(targetKey);
        setAudioStatus('loading');
      },
      onStart: () => {
        setPlayingVerseKey(targetKey);
        setAudioStatus('playing');
      },
      onEnd: () => {
        setPlayingVerseKey(null);
        setAudioStatus('idle');
        const nextIdx = getNextAutoScrollIndex(
          idxAtPlay,
          feedVersesRef.current.length,
          audioAutoScrollRef.current,
        );
        if (nextIdx !== null) {
          autoAdvanceTimerRef.current = setTimeout(() => {
            autoAdvanceTimerRef.current = null;
            const nextVerse = feedVersesRef.current[nextIdx];
            if (!nextVerse || !audioAutoScrollRef.current) return;
            pendingAutoPlayRef.current = true;
            currentIndexRef.current = nextIdx;
            setReflectionOpen(false);
            setAudioMenuOpen(false);
            setCurrentIndex(nextIdx);
            if (mode === 'sequential' || (mode === 'discover' && selectedTopic === 'all')) {
              onPositionChange(mode, {
                chapterNumber: nextVerse.chapterNumber,
                verseNumber: nextVerse.verseNumber,
              });
            }
          }, 450);
        }
      },
      onError: (msg) => {
        clearAutoAdvance();
        setPlayingVerseKey(null);
        setAudioStatus('idle');
        onAudioError(msg);
      },
    });
  };

  useEffect(() => {
    if (activeVerse) {
      onVerseViewed(activeVerse, mode);
      if (mode === 'sequential' || (mode === 'discover' && selectedTopic === 'all')) {
        onPositionChange(mode, {
          chapterNumber: activeVerse.chapterNumber,
          verseNumber: activeVerse.verseNumber,
        });
      }
      if (pendingAutoPlayRef.current) {
        pendingAutoPlayRef.current = false;
        startPlaybackForVerse(
          activeVerse,
          safeIndex,
          audioLanguageRef.current,
          audioVoiceRef.current,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVerse?.id, mode]);

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      stopRecitation();
    };
  }, []);

  const navigateToIndex = (nextIdx: number) => {
    const target = feedVerses[nextIdx];
    if (!target) return;
    clearAutoAdvance();
    stopRecitation();
    setPlayingVerseKey(null);
    setAudioStatus('idle');
    setReflectionOpen(false);
    setAudioMenuOpen(false);
    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);
    if (mode === 'sequential' || (mode === 'discover' && selectedTopic === 'all')) {
      onPositionChange(mode, {
        chapterNumber: target.chapterNumber,
        verseNumber: target.verseNumber,
      });
    }
  };

  const goNext = () => {
    if (safeIndex < feedVerses.length - 1) {
      navigateToIndex(safeIndex + 1);
    }
  };

  const goPrev = () => {
    if (safeIndex > 0) {
      navigateToIndex(safeIndex - 1);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (reflectionOpen) setReflectionOpen(false);
        if (audioMenuOpen) setAudioMenuOpen(false);
        if (jumpMenuOpen) setJumpMenuOpen(false);
        return;
      }
      if (reflectionOpen || audioMenuOpen || jumpMenuOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activeVerse) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-center">
        <p className="text-[var(--text-muted)]">No verses available for this topic yet.</p>
      </div>
    );
  }

  const verseKey = `${activeVerse.chapterNumber}:${activeVerse.verseNumber}`;
  const isLiked = likes.includes(verseKey);
  const isBookmarked = bookmarks.includes(verseKey);
  const isPlaying = playingVerseKey === verseKey && audioStatus === 'playing';
  const isAudioLoading = playingVerseKey === verseKey && audioStatus === 'loading';
  const activeAudioLangOption =
    AUDIO_LANGUAGE_OPTIONS.find((o) => o.id === audioLanguage) ?? AUDIO_LANGUAGE_OPTIONS[3];
  const artwork = ARTWORK_ASSETS[activeVerse.artworkKey] ?? ARTWORK_ASSETS.flute;

  const enTranslation =
    activeVerse.translations.find((t) => t.language === 'en' && t.isDefault)?.text ??
    activeVerse.translations.find((t) => t.language === 'en')?.text ??
    '';
  const hiTranslation =
    activeVerse.translations.find((t) => t.language === 'hi' && t.isDefault)?.text ??
    activeVerse.translations.find((t) => t.language === 'hi')?.text ??
    '';

  const explanation =
    activeVerse.explanations.find((e) => e.language === appLanguage) ??
    activeVerse.explanations[0];

  // Adaptive density so every shloka + languages + meaning fits cleanly on 100dvh without inner scrolling
  const sanskritLineCount = activeVerse.sanskrit.split('\n').length;
  const totalChars =
    (displayLanguages.includes('sa') ? activeVerse.sanskrit.length + activeVerse.transliteration.length : 0) +
    (displayLanguages.includes('en') ? enTranslation.length : 0) +
    (displayLanguages.includes('hi') ? hiTranslation.length : 0) +
    (explanation?.meaning.length ?? 0);
  const isDense = sanskritLineCount >= 3 || totalChars > 410;

  const overlayOpen = reflectionOpen || audioMenuOpen || jumpMenuOpen;

  const handleCardTap = () => {
    if (overlayOpen) return;
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (!isLiked) onToggleLike(activeVerse);
      setDoubleTapHeart(true);
      setTimeout(() => setDoubleTapHeart(false), 650);
    }
    lastTapRef.current = now;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (overlayOpen) return;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (overlayOpen || touchStartYRef.current === null) return;
    const delta = touchStartYRef.current - e.changedTouches[0].clientY;
    touchStartYRef.current = null;
    if (Math.abs(delta) > 50) {
      if (delta > 0) goNext();
      else goPrev();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (overlayOpen) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 400) return;
    if (Math.abs(e.deltaY) > 40) {
      wheelLockRef.current = now;
      if (e.deltaY > 0) goNext();
      else goPrev();
    }
  };

  const startPlayback = (lang: AudioLanguage = audioLanguage, voice: AudioVoiceName = audioVoice) => {
    startPlaybackForVerse(activeVerse, safeIndex, lang, voice);
  };

  const handleToggleAudio = () => {
    if (isPlaying || isAudioLoading) {
      clearAutoAdvance();
      stopRecitation();
      setPlayingVerseKey(null);
      setAudioStatus('idle');
      return;
    }
    startPlayback(audioLanguage, audioVoice);
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0E172A] text-[#F9F5ED] select-none flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      data-testid="discover-feed"
      data-feed-mode={mode}
      data-active-verse={`${activeVerse.chapterNumber}.${activeVerse.verseNumber}`}
    >
      {/* Full-bleed Devotional Artwork Background with Measured Contrast Scrim */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeVerse.id}-bg`}
          initial={{ opacity: 0.45 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.45 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 overflow-hidden pointer-events-none"
        >
          <img
            src={artwork.src}
            alt={artwork.alt}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover object-center ${artwork.scaleClass ?? ''}`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0C1426]/82 via-[#101B30]/68 to-[#0B1324]/92" />
        </motion.div>
      </AnimatePresence>

      {/* Top Mode Bar & Language Controls */}
      <div className="relative z-20 shrink-0 px-3.5 sm:px-8 pt-3 sm:pt-4 pb-1.5 flex flex-col gap-2 w-full max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-2">
          {/* Feed Mode Segmented Tabs — Sequential First as Primary */}
          <div
            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#0D1628]/78 backdrop-blur-md border border-[#D6AD69]/22"
            role="tablist"
            aria-label="Feed mode"
          >
            {(['sequential', 'discover', 'daily'] as FeedMode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => onModeChange(m)}
                className={`min-h-[34px] px-3 sm:px-3.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                    : 'text-[#D4CFC5] hover:text-[#F9F5ED]'
                }`}
              >
                {copy.discover.modes[m]}
              </button>
            ))}
          </div>

          {/* Inline Verse Script Toggles */}
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#0D1628]/78 backdrop-blur-md border border-[#D6AD69]/22">
            {(
              [
                { id: 'sa', label: 'सं' },
                { id: 'hi', label: 'हिं' },
                { id: 'en', label: 'EN' },
              ] as Array<{ id: DisplayLanguage; label: string }>
            ).map((l) => {
              const active = displayLanguages.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onToggleDisplayLanguage(l.id)}
                  aria-pressed={active}
                  aria-label={`Toggle ${l.id.toUpperCase()} display`}
                  className={`min-h-[32px] min-w-[32px] px-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#263B59] text-[#D6AD69]'
                      : 'text-[#9BA7BC] hover:text-[#F9F5ED]'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Topic Filter Strip (Discover Mode Only) */}
        {mode === 'discover' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedTopic('all')}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedTopic === 'all'
                  ? 'bg-[#F9F5ED] text-[#101B30]'
                  : 'bg-[#0D1628]/60 text-[#D4CFC5] hover:bg-[#1A2B45]'
              }`}
            >
              {copy.discover.allTopics}
            </button>
            {topics.map((topic) => (
              <button
                key={topic.slug}
                type="button"
                onClick={() => setSelectedTopic(topic.slug)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedTopic === topic.slug
                    ? 'bg-[#F9F5ED] text-[#101B30]'
                    : 'bg-[#0D1628]/60 text-[#D4CFC5] hover:bg-[#1A2B45]'
                }`}
              >
                {appLanguage === 'hi' ? topic.nameHindi : topic.nameEnglish}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Verse Canvas + Right Action Rail — Fits 100% Without Internal Scrolling */}
      <div
        className="relative z-10 flex-1 min-h-0 w-full max-w-5xl mx-auto px-3.5 sm:px-8 pb-3 sm:pb-5 flex items-center justify-between gap-2.5 sm:gap-5 overflow-hidden"
        onClick={handleCardTap}
      >
        {/* Double-Tap Heart Animation */}
        <AnimatePresence>
          {doubleTapHeart && (
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1.15 }}
              exit={{ opacity: 0, scale: 1.4 }}
              transition={{ duration: 0.35 }}
              className="pointer-events-none fixed inset-0 flex items-center justify-center z-30"
            >
              <Heart className="w-20 h-20 text-[#D6AD69] fill-[#D6AD69] drop-shadow-2xl" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Center-Left Editorial Verse Content (No-Scroll Fit) */}
        <AnimatePresence mode="wait">
          <motion.article
            key={activeVerse.id}
            data-testid="active-verse-card"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`flex-1 min-w-0 max-w-2xl max-h-full overflow-hidden flex flex-col justify-center ${
              isDense ? 'gap-2 sm:gap-3.5' : 'gap-2.5 sm:gap-4'
            }`}
          >
            {/* Reference Header (click to jump to any Chapter / Verse in full 701-verse corpus) */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium tracking-[0.14em] text-[#D6AD69]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setJumpChapter(activeVerse.chapterNumber);
                  setJumpMenuOpen(true);
                }}
                data-testid="jump-verse-btn"
                aria-label="Jump to any chapter or verse"
                className="inline-flex items-center gap-1.5 hover:text-[#f0cd90] transition-colors cursor-pointer"
              >
                <span>CHAPTER {activeVerse.chapterNumber}</span>
                <span aria-hidden="true">·</span>
                <span>VERSE {activeVerse.verseNumber}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span className="text-[#D4CFC5] tracking-normal font-normal">
                {activeVerse.speaker}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#9BA7BC] tracking-normal font-normal tabular-nums">
                {safeIndex + 1} / {feedVerses.length}
              </span>
            </div>

            {/* Sanskrit Shloka & Transliteration */}
            {displayLanguages.includes('sa') && (
              <div className="space-y-1 sm:space-y-1.5">
                <p
                  className={`font-sanskrit font-semibold text-[#F9F5ED] whitespace-pre-line drop-shadow-sm ${
                    isDense
                      ? 'text-[17px] sm:text-2xl lg:text-[1.8rem] leading-[1.42] sm:leading-snug'
                      : 'text-[19px] sm:text-3xl lg:text-[2rem] leading-[1.45] sm:leading-relaxed'
                  }`}
                >
                  {activeVerse.sanskrit}
                </p>
                <p
                  className={`font-display italic text-[#D6AD69]/90 whitespace-pre-line ${
                    isDense
                      ? 'text-[11px] sm:text-sm leading-snug'
                      : 'text-[12px] sm:text-base leading-snug sm:leading-relaxed'
                  }`}
                >
                  {activeVerse.transliteration}
                </p>
              </div>
            )}

            {/* English Translation */}
            {displayLanguages.includes('en') && enTranslation && (
              <p
                className={`text-[#F9F5ED] max-w-prose ${
                  isDense
                    ? 'text-[13px] sm:text-base leading-snug sm:leading-relaxed'
                    : 'text-[14px] sm:text-lg leading-snug sm:leading-relaxed'
                }`}
              >
                {enTranslation}
              </p>
            )}

            {/* Hindi Translation */}
            {displayLanguages.includes('hi') && hiTranslation && (
              <p
                className={`font-hindi text-[#E7DFD1] max-w-prose ${
                  isDense
                    ? 'text-[12px] sm:text-[15px] leading-snug sm:leading-relaxed'
                    : 'text-[13px] sm:text-base leading-snug sm:leading-relaxed'
                }`}
              >
                {hiTranslation}
              </p>
            )}

            {/* Compact Meaning Card — Fits Fully Above Bottom Nav */}
            {explanation && (
              <div className="rounded-2xl bg-[#101B30]/78 backdrop-blur-md border border-[#D6AD69]/24 px-3.5 py-2.5 sm:p-4.5 space-y-1.5 sm:space-y-2.5">
                <div>
                  <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69] mb-0.5 sm:mb-1">
                    {copy.discover.theMeaning.toUpperCase()}
                  </p>
                  <p
                    className={`text-[#F9F5ED]/95 ${
                      isDense
                        ? 'text-[12px] sm:text-sm leading-snug sm:leading-relaxed line-clamp-3 sm:line-clamp-4'
                        : 'text-[12.5px] sm:text-sm leading-snug sm:leading-relaxed line-clamp-3 sm:line-clamp-4'
                    }`}
                  >
                    {explanation.meaning}
                  </p>
                </div>

                {/* Single-Row Compact Action Links */}
                <div className="flex items-center gap-3.5 sm:gap-5 pt-0.5 flex-nowrap overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReflectionOpen(true);
                    }}
                    className="min-h-[32px] text-xs font-medium text-[#D6AD69] hover:text-[#f0cd90] transition-colors whitespace-nowrap"
                  >
                    {copy.discover.expand}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenInReader(activeVerse.chapterNumber, activeVerse.verseNumber);
                    }}
                    className="min-h-[32px] text-xs font-medium text-[#D4CFC5] hover:text-[#F9F5ED] flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    {copy.discover.openChapter}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAskAboutVerse(activeVerse);
                    }}
                    className="min-h-[32px] text-xs font-medium text-[#D4CFC5] hover:text-[#F9F5ED] flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    {copy.discover.askAboutVerse}
                  </button>
                </div>
              </div>
            )}
          </motion.article>
        </AnimatePresence>

        {/* Right Vertical Action & Swipe Navigation Rail */}
        <div
          className="flex flex-col items-center gap-1.5 sm:gap-2.5 shrink-0"
          data-testid="discover-right-rail"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Prev / Next Verse Controls */}
          {feedVerses.length > 1 && (
            <div className="flex flex-col items-center gap-1.5 mb-0.5">
              <button
                type="button"
                onClick={goPrev}
                disabled={safeIndex === 0}
                aria-label={copy.discover.prevVerse}
                className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] rounded-full bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/25 flex items-center justify-center text-[#F9F5ED] disabled:opacity-30 hover:border-[#D6AD69] transition-colors"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={safeIndex >= feedVerses.length - 1}
                aria-label={copy.discover.nextVerse}
                className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] rounded-full bg-[#D6AD69] text-[#101B30] flex items-center justify-center disabled:opacity-30 hover:bg-[#e5c182] transition-colors shadow-lg"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Like */}
          <button
            type="button"
            onClick={() => onToggleLike(activeVerse)}
            aria-label={isLiked ? 'Unlike verse' : 'Like verse'}
            aria-pressed={isLiked}
            className="min-h-[40px] min-w-[40px] sm:min-h-[46px] sm:min-w-[46px] rounded-full bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/20 flex flex-col items-center justify-center hover:border-[#D6AD69]/60 transition-colors"
          >
            <Heart
              className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                isLiked ? 'text-[#D6AD69] fill-[#D6AD69]' : 'text-[#F9F5ED]'
              }`}
            />
          </button>

          {/* Bookmark */}
          <button
            type="button"
            onClick={() => onToggleBookmark(activeVerse)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark verse'}
            aria-pressed={isBookmarked}
            className="min-h-[40px] min-w-[40px] sm:min-h-[46px] sm:min-w-[46px] rounded-full bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/20 flex items-center justify-center hover:border-[#D6AD69]/60 transition-colors"
          >
            <Bookmark
              className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                isBookmarked ? 'text-[#D6AD69] fill-[#D6AD69]' : 'text-[#F9F5ED]'
              }`}
            />
          </button>

          {/* Audio Recitation + Language Selector + Auto-Scroll Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={handleToggleAudio}
              data-testid="discover-audio-btn"
              aria-label={
                isAudioLoading
                  ? 'Loading audio recitation'
                  : isPlaying
                    ? copy.discover.stopAudio
                    : `${copy.discover.listen} (${activeAudioLangOption.label})`
              }
              aria-pressed={isPlaying}
              className={`min-h-[40px] min-w-[40px] sm:min-h-[46px] sm:min-w-[46px] rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                isPlaying || isAudioLoading
                  ? 'bg-[#D6AD69] text-[#101B30] border-[#D6AD69]'
                  : 'bg-[#101B30]/75 text-[#F9F5ED] border-[#D6AD69]/20 hover:border-[#D6AD69]/60'
              }`}
            >
              {isAudioLoading ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
              ) : isPlaying ? (
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAudioMenuOpen(true)}
              data-testid="discover-audio-lang-btn"
              aria-label="Choose audio language and voice"
              className="px-2 py-0.5 rounded-md bg-[#101B30]/82 border border-[#D6AD69]/35 text-[10px] font-semibold text-[#D6AD69] hover:border-[#D6AD69] transition-colors whitespace-nowrap"
            >
              {activeAudioLangOption.shortLabel}
            </button>

            <button
              type="button"
              onClick={() => onAudioAutoScrollChange(!audioAutoScroll)}
              data-testid="discover-autoscroll-btn"
              aria-label="Toggle auto-scroll continuous audio"
              aria-pressed={audioAutoScroll}
              title={audioAutoScroll ? 'Auto-scroll audio ON' : 'Auto-scroll audio OFF'}
              className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                audioAutoScroll
                  ? 'bg-[#D6AD69] text-[#101B30] border-[#D6AD69]'
                  : 'bg-[#101B30]/82 text-[#9BA7BC] border-[#D6AD69]/25 hover:border-[#D6AD69]/60 hover:text-[#F9F5ED]'
              }`}
            >
              <Repeat className="w-2.5 h-2.5 shrink-0" />
              <span>Auto</span>
            </button>
          </div>

          {/* Ask Krishna */}
          <button
            type="button"
            onClick={() => onAskAboutVerse(activeVerse)}
            aria-label={`Ask Krishna about Chapter ${activeVerse.chapterNumber} Verse ${activeVerse.verseNumber}`}
            className="min-h-[40px] min-w-[40px] sm:min-h-[46px] sm:min-w-[46px] rounded-full bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/20 flex items-center justify-center text-[#F9F5ED] hover:border-[#D6AD69]/60 transition-colors"
          >
            <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Share Card */}
          <button
            type="button"
            onClick={() => onShareVerse(activeVerse)}
            aria-label="Share verse card"
            className="min-h-[40px] min-w-[40px] sm:min-h-[46px] sm:min-w-[46px] rounded-full bg-[#101B30]/75 backdrop-blur-md border border-[#D6AD69]/20 flex items-center justify-center text-[#F9F5ED] hover:border-[#D6AD69]/60 transition-colors"
          >
            <Share2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Expanded Reflection Overlay Sheet (never pushes main shloka off-screen) */}
      <AnimatePresence>
        {reflectionOpen && explanation && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 bg-[#080F1E]/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setReflectionOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl bg-[#14223B] border border-[#D6AD69]/30 p-5 sm:p-7 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                    CHAPTER {activeVerse.chapterNumber} · VERSE {activeVerse.verseNumber}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F9F5ED]">
                    Reflection &amp; Life Practice
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setReflectionOpen(false)}
                  aria-label="Close reflection"
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D6AD69]/25 flex items-center justify-center text-[#D4CFC5] hover:text-[#F9F5ED]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                  {copy.discover.theMeaning.toUpperCase()}
                </p>
                <p className="text-sm text-[#F9F5ED]/95 leading-relaxed">{explanation.meaning}</p>
              </div>

              <div className="pt-3 border-t border-[#D6AD69]/15 space-y-1.5">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                  {copy.discover.practicalApp.toUpperCase()}
                </p>
                <p className="text-sm text-[#E5DEC9] leading-relaxed">
                  {explanation.practicalApplication}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9BA7BC]">
                <span>Source: {activeVerse.sourceAttribution}</span>
                <button
                  type="button"
                  onClick={() => {
                    setReflectionOpen(false);
                    onAskAboutVerse(activeVerse);
                  }}
                  className="text-xs font-medium text-[#D6AD69] hover:underline"
                >
                  Discuss with Ask Krishna →
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Audio Language & Natural Voice Overlay Sheet */}
      <AnimatePresence>
        {audioMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 bg-[#080F1E]/78 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setAudioMenuOpen(false)}
          >
            <motion.div
              data-testid="audio-settings-sheet"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#14223B] border border-[#D6AD69]/30 p-5 sm:p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                    NATURAL RECITATION AUDIO
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F9F5ED]">
                    Language &amp; Voice
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setAudioMenuOpen(false)}
                  aria-label="Close audio settings"
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D6AD69]/25 flex items-center justify-center text-[#D4CFC5] hover:text-[#F9F5ED]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Audio Languages */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#9BA7BC]">
                  AUDIO LANGUAGE
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {AUDIO_LANGUAGE_OPTIONS.map((opt) => {
                    const selected = audioLanguage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onAudioLanguageChange(opt.id);
                          if (isPlaying || isAudioLoading) {
                            startPlayback(opt.id, audioVoice);
                          }
                        }}
                        className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[#F9F5ED]'
                            : 'border-[#D6AD69]/18 bg-[#0E182C]/60 text-[#D4CFC5] hover:border-[#D6AD69]/45'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-medium">{opt.label}</p>
                          <p className="text-[11px] text-[#9BA7BC]">{opt.description}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#D6AD69] shrink-0">
                          {opt.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Narrator Voices */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#9BA7BC]">
                  NARRATOR VOICE
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {AUDIO_VOICE_OPTIONS.map((vOpt) => {
                    const selected = audioVoice === vOpt.id;
                    return (
                      <button
                        key={vOpt.id}
                        type="button"
                        onClick={() => {
                          onAudioVoiceChange(vOpt.id);
                          if (isPlaying || isAudioLoading) {
                            startPlayback(audioLanguage, vOpt.id);
                          }
                        }}
                        className={`px-3 py-2.5 rounded-2xl border text-left transition-colors ${
                          selected
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[#F9F5ED]'
                            : 'border-[#D6AD69]/18 bg-[#0E182C]/60 text-[#D4CFC5] hover:border-[#D6AD69]/45'
                        }`}
                      >
                        <p className="text-sm font-medium">{vOpt.label}</p>
                        <p className="text-[11px] text-[#9BA7BC]">{vOpt.tone}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-Scroll Continuous Audio Toggle */}
              <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border border-[#D6AD69]/22 bg-[#0E182C]/65">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-[#F9F5ED] flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-[#D6AD69]" />
                    Auto-Scroll Continuous Audio
                  </p>
                  <p className="text-[11px] text-[#9BA7BC]">
                    Automatically advance and recite the next verse when finished
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={audioAutoScroll}
                  aria-label="Auto-Scroll Continuous Audio"
                  data-testid="sheet-autoscroll-switch"
                  onClick={() => onAudioAutoScrollChange(!audioAutoScroll)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    audioAutoScroll ? 'bg-[#D6AD69]' : 'bg-[#263B59]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-[#101B30] transition-transform ${
                      audioAutoScroll ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Play Action */}
              <button
                type="button"
                onClick={() => {
                  setAudioMenuOpen(false);
                  startPlayback(audioLanguage, audioVoice);
                }}
                className="w-full min-h-[46px] rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#e5c182] transition-colors"
              >
                <Volume2 className="w-4 h-4" />
                Listen to BG {activeVerse.chapterNumber}.{activeVerse.verseNumber} ({activeAudioLangOption.label})
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Jump to Any Chapter & Verse Overlay Sheet */}
      <AnimatePresence>
        {jumpMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 bg-[#080F1E]/78 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setJumpMenuOpen(false)}
          >
            <motion.div
              data-testid="jump-verse-sheet"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#14223B] border border-[#D6AD69]/30 p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                    ALL 18 CHAPTERS · {verses.length} VERSES
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F9F5ED]">
                    Jump to Shloka
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setJumpMenuOpen(false)}
                  aria-label="Close jump sheet"
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D6AD69]/25 flex items-center justify-center text-[#D4CFC5] hover:text-[#F9F5ED]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#9BA7BC]">
                  CHAPTER
                </p>
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: 18 }, (_, i) => i + 1).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setJumpChapter(ch)}
                      className={`min-h-[36px] rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        jumpChapter === ch
                          ? 'bg-[#D6AD69] text-[#101B30]'
                          : 'bg-[#0E182C]/70 text-[#D4CFC5] border border-[#D6AD69]/18 hover:border-[#D6AD69]/50'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#9BA7BC]">
                  VERSE IN CHAPTER {jumpChapter}
                </p>
                <div className="grid grid-cols-6 sm:grid-cols-7 gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {feedVerses
                    .map((v, idx) => ({ v, idx }))
                    .filter(({ v }) => v.chapterNumber === jumpChapter)
                    .map(({ v, idx }) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setJumpMenuOpen(false);
                          navigateToIndex(idx);
                        }}
                        className={`min-h-[34px] rounded-lg text-xs font-medium tabular-nums transition-colors ${
                          v.chapterNumber === activeVerse.chapterNumber &&
                          v.verseNumber === activeVerse.verseNumber
                            ? 'bg-[#D6AD69] text-[#101B30] font-semibold'
                            : 'bg-[#0E182C]/65 text-[#F9F5ED] border border-[#D6AD69]/15 hover:border-[#D6AD69]/60'
                        }`}
                      >
                        {v.verseNumber}
                      </button>
                    ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
