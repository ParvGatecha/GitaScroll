// src/App.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  MessageCircle,
  Moon,
  RefreshCw,
  Sun,
  User,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import type {
  ChapterData,
  ChatConversation,
  DisplayLanguage,
  FeedMode,
  FeedPositionState,
  JournalEntry,
  LearningJourneyData,
  NavTab,
  TopicData,
  UserLibraryState,
  UserPreferences,
  VerseData,
  VerseRef,
} from './types/gita.ts';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { getCopy } from './lib/i18n.ts';
import { formatIsoDate } from './utils/readingStats.ts';
import { getPlanLimitsByEntitlement } from './utils/subscriptionPlans.ts';
import { trackEvent } from './lib/analytics.ts';
import { OnboardingFlow } from './components/OnboardingFlow.tsx';
import { DiscoverFeed } from './components/DiscoverFeed.tsx';
import { ReadView } from './components/ReadView.tsx';
import { AskKrishnaView } from './components/AskKrishnaView.tsx';
import { DailyWisdomView } from './components/DailyWisdomView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { ShareCardModal } from './components/ShareCardModal.tsx';
import {
  PremiumPaywallModal,
  type SubscriptionPlanItem,
} from './components/PremiumPaywallModal.tsx';
import { AdminImportModal } from './components/AdminImportModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { EditorialHeader } from './components/EditorialHeader.tsx';
import { EditorialFooter } from './components/EditorialFooter.tsx';
import { HomePage } from './components/HomePage.tsx';
import { SeoPages } from './components/SeoPages.tsx';
import { navigateTo, parseRoute, type AppRoute } from './lib/router.ts';
import { applySeoMeta, buildBreadcrumbJsonLd } from './lib/seo.ts';

const PREFS_KEY = 'gitascroll_prefs_v1';
const LIB_KEY = 'gitascroll_library_v1';
const CHATS_KEY = 'gitascroll_chats_v1';
const FEED_STATE_KEY = 'gitascroll_feed_state_v1';

const DEFAULT_FEED_STATE: FeedPositionState = {
  mode: 'sequential',
  lastSequentialVerse: { chapterNumber: 1, verseNumber: 1 },
  lastDiscoverVerse: null,
  activeTab: 'discover',
  readerChapter: null,
};

const DEFAULT_PREFS: UserPreferences = {
  appLanguage: 'en',
  displayLanguages: ['sa', 'hi', 'en'],
  audioLanguage: 'sa-en',
  audioVoice: 'Kore',
  audioAutoScroll: false,
  interests: ['karma', 'peace'],
  theme: 'dark',
  fontSize: 18,
  dailyGoal: 5,
  onboardingCompleted: true,
  notifications: {
    enabled: false,
    reminderTime: '07:00',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    dailyVerseAlert: true,
    journeyAlert: true,
  },
};

const DEFAULT_LIBRARY: UserLibraryState = {
  bookmarks: ['2:47'],
  likes: [],
  readVerses: [],
  readingDates: [formatIsoDate()],
  journeyCompletedDays: {},
  journals: [],
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function readLocalArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  // Scripture corpus from PostgreSQL
  const [chapters, setChapters] = useState<ChapterData[]>([]);
  const [verses, setVerses] = useState<VerseData[]>([]);
  const [topics, setTopics] = useState<TopicData[]>([]);
  const [journeys, setJourneys] = useState<LearningJourneyData[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [daily, setDaily] = useState<{
    date: string;
    verse: VerseData;
    reflectionEnglish: string;
    reflectionHindi: string;
    applicationEnglish: string;
    applicationHindi: string;
  } | null>(null);

  // Auth & Profile
  const [user, setUser] = useState<{
    uid: string;
    email: string;
    displayName: string;
    role?: string;
  } | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [aiDailyLimit, setAiDailyLimit] = useState(3);
  const [aiUsedToday, setAiUsedToday] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Persistent Preferences & Library
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const stored = readLocal(PREFS_KEY, DEFAULT_PREFS);
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return { ...stored, onboardingCompleted: true };
    }
    return stored;
  });
  const [library, setLibrary] = useState<UserLibraryState>(() =>
    readLocal(LIB_KEY, DEFAULT_LIBRARY),
  );
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    readLocalArray<ChatConversation>(CHATS_KEY),
  );

  const [feedState, setFeedState] = useState<FeedPositionState>(() =>
    readLocal(FEED_STATE_KEY, DEFAULT_FEED_STATE),
  );

  // URL Route (History API) — powers editorial homepage, app views, and 730+ SEO pages
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined'
      ? parseRoute(window.location.pathname, window.location.search)
      : { kind: 'home' },
  );

  useEffect(() => {
    const onPop = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Active Navigation & Modals (restored from persisted feedState)
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (route.kind === 'discover') return 'discover';
    if (route.kind === 'read') return 'read';
    if (route.kind === 'daily') return 'daily';
    if (route.kind === 'ask') return 'ask';
    if (route.kind === 'profile') return 'profile';
    return feedState.activeTab || 'discover';
  });
  const [readerChapter, setReaderChapter] = useState<number | null>(() =>
    route.kind === 'read' && route.chapter ? route.chapter : feedState.readerChapter ?? null,
  );
  const [readerHighlightVerse, setReaderHighlightVerse] = useState<number | null>(() =>
    route.kind === 'read' && route.verse ? route.verse : null,
  );

  // Sync tab when URL changes via History API
  useEffect(() => {
    if (route.kind === 'discover') setActiveTab('discover');
    else if (route.kind === 'read') {
      setActiveTab('read');
      if (route.chapter) setReaderChapter(route.chapter);
      if (route.verse) setReaderHighlightVerse(route.verse);
    } else if (route.kind === 'daily') setActiveTab('daily');
    else if (route.kind === 'ask') setActiveTab('ask');
    else if (route.kind === 'profile') setActiveTab('profile');
  }, [route]);

  // Dynamic SEO metadata + canonical + JSON-LD per route
  useEffect(() => {
    if (route.kind === 'home') {
      applySeoMeta({
        title: 'Sarathi — Living by the Gita | Wisdom of the Bhagavad Gita',
        description:
          'Explore all 701 verses of the Bhagavad Gita across 18 chapters in Sanskrit, Hindi, and English. Daily wisdom, distraction-free reading, reflection journal, and Ask Krishna AI.',
        canonicalPath: '/',
      });
    } else if (route.kind === 'gita-guide') {
      applySeoMeta({
        title: 'What is the Bhagavad Gita? Complete Guide | Sarathi',
        description:
          'Learn what the Bhagavad Gita is, how many verses it contains, its core teaching on Karma Yoga, and how to apply its wisdom in everyday modern life.',
        canonicalPath: '/bhagavad-gita',
        type: 'article',
        jsonLd: [
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Bhagavad Gita Guide', path: '/bhagavad-gita' },
          ]),
          {
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'What is the Bhagavad Gita?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'The Bhagavad Gita is a 701-verse Sanskrit dialogue between Prince Arjuna and Lord Krishna exploring dharma, karma yoga, bhakti, and clarity of mind.',
                },
              },
              {
                '@type': 'Question',
                name: 'How many verses are in the Bhagavad Gita?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'The classical recension on Sarathi contains 18 chapters and 701 verses in Sanskrit, Hindi, and English.',
                },
              },
            ],
          },
        ],
      });
    } else if (route.kind === 'chapters') {
      applySeoMeta({
        title: 'All 18 Chapters of the Bhagavad Gita | Sarathi',
        description:
          'Browse all 18 chapters of the Bhagavad Gita with Sanskrit names, English summaries, verse counts, and progress tracking.',
        canonicalPath: '/bhagavad-gita/chapters',
        jsonLd: buildBreadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Bhagavad Gita', path: '/bhagavad-gita' },
          { name: '18 Chapters', path: '/bhagavad-gita/chapters' },
        ]),
      });
    } else if (route.kind === 'chapter-seo') {
      const ch = chapters.find((c) => c.chapterNumber === route.chapterNumber);
      applySeoMeta({
        title: ch
          ? `Bhagavad Gita Chapter ${ch.chapterNumber}: ${ch.titleEnglish} | Sarathi`
          : `Bhagavad Gita Chapter ${route.chapterNumber} | Sarathi`,
        description:
          ch?.summaryEnglish?.slice(0, 160) ||
          `Read all verses of Bhagavad Gita Chapter ${route.chapterNumber} in Sanskrit, Hindi, and English with meanings and reflections.`,
        canonicalPath: `/bhagavad-gita/chapter-${route.chapterNumber}`,
        type: 'article',
        jsonLd: buildBreadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Chapters', path: '/bhagavad-gita/chapters' },
          {
            name: `Chapter ${route.chapterNumber}`,
            path: `/bhagavad-gita/chapter-${route.chapterNumber}`,
          },
        ]),
      });
    } else if (route.kind === 'verse-seo') {
      const v = verses.find(
        (item) =>
          item.chapterNumber === route.chapterNumber &&
          item.verseNumber === route.verseNumber,
      );
      const en = v?.translations.find((t) => t.language === 'en')?.text ?? '';
      applySeoMeta({
        title: `Bhagavad Gita ${route.chapterNumber}.${route.verseNumber} — Meaning & Reflection | Sarathi`,
        description: en
          ? `BG ${route.chapterNumber}.${route.verseNumber}: ${en.slice(0, 140)}`
          : `Read Bhagavad Gita Chapter ${route.chapterNumber}, Verse ${route.verseNumber} in Sanskrit, Hindi, and English.`,
        canonicalPath: `/bhagavad-gita/chapter-${route.chapterNumber}/verse-${route.verseNumber}`,
        type: 'article',
        jsonLd: [
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            {
              name: `Chapter ${route.chapterNumber}`,
              path: `/bhagavad-gita/chapter-${route.chapterNumber}`,
            },
            {
              name: `Verse ${route.verseNumber}`,
              path: `/bhagavad-gita/chapter-${route.chapterNumber}/verse-${route.verseNumber}`,
            },
          ]),
          {
            '@type': 'Article',
            headline: `Bhagavad Gita ${route.chapterNumber}.${route.verseNumber} Meaning & Reflection`,
            inLanguage: ['en', 'hi', 'sa'],
          },
        ],
      });
    } else if (route.kind === 'verse-of-day') {
      applySeoMeta({
        title: 'Bhagavad Gita Verse of the Day | Sarathi',
        description:
          'Read today’s Bhagavad Gita verse with original Sanskrit, Hindi and English translations, reflection, and a shareable wisdom card.',
        canonicalPath: '/verse-of-the-day',
      });
    } else if (route.kind === 'verses-hub') {
      applySeoMeta({
        title: 'Search Bhagavad Gita Verses by Theme | Sarathi',
        description:
          'Explore Bhagavad Gita verses about overthinking, karma, failure, attachment, peace, purpose, and emotions.',
        canonicalPath: '/verses',
      });
    } else if (route.kind === 'lang-hub') {
      applySeoMeta({
        title:
          route.language === 'hi'
            ? 'श्रीमद्भगवद्गीता हिंदी में — सभी 18 अध्याय | Sarathi'
            : 'Bhagavad Gita in English — All 18 Chapters | Sarathi',
        description:
          route.language === 'hi'
            ? 'सभी 18 अध्याय और 701 श्लोक मूल संस्कृत, सरल हिंदी अर्थ और व्याख्या के साथ।'
            : 'Read all 18 chapters and 701 verses of the Bhagavad Gita in clear English with Sanskrit and practical reflections.',
        canonicalPath:
          route.language === 'hi' ? '/bhagavad-gita-in-hindi' : '/bhagavad-gita-in-english',
      });
    } else if (route.kind === 'ask') {
      applySeoMeta({
        title: 'Ask Krishna AI — Bhagavad Gita Guidance | Sarathi',
        description:
          'Ask life questions and explore answers inspired by authentic Bhagavad Gita verses via calm chat or live voice conversation.',
        canonicalPath: '/ask-krishna',
      });
    } else if (route.kind === 'about') {
      applySeoMeta({
        title: 'About Sarathi — Sources & Philosophy',
        description:
          'Learn how Sarathi brings together verified Bhagavad Gita translations, calm editorial reading, and retrieval-grounded AI reflection.',
        canonicalPath: '/about',
      });
    } else if (route.kind === 'discover') {
      applySeoMeta({
        title: 'Discover Verses — Sarathi',
        description:
          'Scroll through all 701 Bhagavad Gita verses sequentially or by theme with audio recitation in Sanskrit, Hindi, and English.',
        canonicalPath: '/discover',
      });
    } else if (route.kind === 'read') {
      applySeoMeta({
        title: 'Chapter Reader — Sarathi',
        description:
          'Distraction-free Bhagavad Gita chapter reader with adjustable typography, light/dark/parchment themes, and audio playback.',
        canonicalPath: '/read',
      });
    } else if (route.kind === 'daily') {
      applySeoMeta({
        title: 'Daily Wisdom & Reading Journeys — Sarathi',
        description:
          'Build a calm daily Bhagavad Gita reading rhythm with curated journeys, streaks, and daily verses.',
        canonicalPath: '/daily',
      });
    }
  }, [route, chapters, verses]);
  const [askPrefillVerse, setAskPrefillVerse] = useState<VerseData | null>(null);
  const [shareModalVerse, setShareModalVerse] = useState<VerseData | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);
  const [showAdminImport, setShowAdminImport] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Apply reading theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'parchment');
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else if (preferences.theme === 'parchment') {
      root.classList.add('parchment');
    }
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    window.localStorage.setItem(LIB_KEY, JSON.stringify(library));
  }, [library]);

  useEffect(() => {
    window.localStorage.setItem(CHATS_KEY, JSON.stringify(conversations.slice(0, 12)));
  }, [conversations]);

  useEffect(() => {
    const nextState: FeedPositionState = {
      ...feedState,
      activeTab,
      readerChapter,
    };
    window.localStorage.setItem(FEED_STATE_KEY, JSON.stringify(nextState));
  }, [feedState, activeTab, readerChapter]);

  // Load canonical scripture bootstrap data from server, falling back seamlessly to the
  // bundled 701-verse corpus for offline/standalone mobile APK installs.
  const loadBootstrap = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch('/api/bootstrap', { signal: controller.signal });
      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Bootstrap API unavailable.');
      }
      const data = await res.json();
      if (!Array.isArray(data.verses) || data.verses.length === 0) {
        throw new Error('Empty scripture payload.');
      }
      setChapters(data.chapters ?? []);
      setVerses(data.verses ?? []);
      setTopics(data.topics ?? []);
      setJourneys(data.journeys ?? []);
      setDaily(data.daily ?? null);
      setPlans(data.plans ?? []);
    } catch {
      try {
        const { loadLocalBootstrapData } = await import('./data/localBootstrap.ts');
        const fallback = await loadLocalBootstrapData();
        setChapters(fallback.chapters);
        setVerses(fallback.verses);
        setTopics(fallback.topics);
        setJourneys(fallback.journeys);
        setDaily(fallback.daily);
      } catch {
        setBootError('Unable to reach the Sarathi scripture server. Please retry.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Listen for Firebase Auth state & sync PostgreSQL user state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setIsPremium(false);
        return;
      }

      setUser({
        uid: fbUser.uid,
        email: fbUser.email ?? '',
        displayName: fbUser.displayName ?? 'Seeker',
      });

      try {
        const res = await authFetch('/api/user/state');
        if (!res.ok) return;
        const data = await res.json();
        if (data.profile) {
          setUser({
            uid: fbUser.uid,
            email: data.profile.email,
            displayName: data.profile.displayName,
            role: data.profile.role,
          });
          setPreferences((prev) => ({
            ...prev,
            appLanguage: data.profile.appLanguage === 'hi' ? 'hi' : 'en',
            displayLanguages:
              Array.isArray(data.profile.displayLanguages) && data.profile.displayLanguages.length > 0
                ? data.profile.displayLanguages
                : prev.displayLanguages,
            interests: Array.isArray(data.profile.interests) ? data.profile.interests : prev.interests,
            theme:
              data.profile.theme === 'light' || data.profile.theme === 'parchment'
                ? data.profile.theme
                : 'dark',
            fontSize: data.profile.fontSize ?? prev.fontSize,
            dailyGoal: data.profile.dailyGoal ?? prev.dailyGoal,
            onboardingCompleted: true,
            notifications: data.notifications ?? prev.notifications,
          }));
        }

        const activePremium =
          data.subscription?.tier === 'premium' &&
          data.subscription?.status === 'active' &&
          (!data.subscription?.expiresAt ||
            new Date(data.subscription.expiresAt) > new Date());
        const limits = getPlanLimitsByEntitlement(
          activePremium,
          data.subscription?.entitlementId,
        );
        setIsPremium(activePremium);
        setAiDailyLimit(limits.aiDailyLimit);
        setAiUsedToday(data.aiQuestionsUsedToday ?? 0);

        setLibrary((prev) => ({
          bookmarks: Array.from(new Set([...(data.bookmarks ?? []), ...prev.bookmarks])),
          likes: Array.from(new Set([...(data.likes ?? []), ...prev.likes])),
          readVerses: Array.from(new Set([...(data.readVerses ?? []), ...prev.readVerses])),
          readingDates: Array.from(
            new Set([...(data.readingDates ?? []), ...prev.readingDates, formatIsoDate()]),
          ),
          journeyCompletedDays: {
            ...prev.journeyCompletedDays,
            ...(data.journeyCompletedDays ?? {}),
          },
          journals: data.journals ?? prev.journals,
        }));

        if (Array.isArray(data.conversations) && data.conversations.length > 0) {
          setConversations(data.conversations);
        }

        if (data.lastSequentialVerse?.chapterNumber && data.lastSequentialVerse?.verseNumber) {
          setFeedState((prev) => {
            const isAtInitialDefault =
              !prev.lastSequentialVerse ||
              (prev.lastSequentialVerse.chapterNumber === 1 &&
                prev.lastSequentialVerse.verseNumber === 1);
            if (!isAtInitialDefault) return prev;
            return {
              ...prev,
              lastSequentialVerse: {
                chapterNumber: data.lastSequentialVerse.chapterNumber,
                verseNumber: data.lastSequentialVerse.verseNumber,
              },
            };
          });
        }
      } catch {
        // Keep local state usable if sync fails transiently
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in and syncing your Sarathi sanctuary.');
      trackEvent('user_signed_in');
    } catch {
      showToast('Sign-in was cancelled or blocked by popup settings.');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    showToast('Signed out. You can continue reading in guest mode.');
  };

  const updatePreferences = useCallback(
    (partial: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...partial };
        if (auth.currentUser) {
          void authFetch('/api/user/preferences', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(partial),
          });
        }
        return next;
      });
    },
    [],
  );

  const toggleDisplayLanguage = useCallback(
    (lang: DisplayLanguage) => {
      setPreferences((prev) => {
        const exists = prev.displayLanguages.includes(lang);
        const nextLangs = exists
          ? prev.displayLanguages.length > 1
            ? prev.displayLanguages.filter((l) => l !== lang)
            : prev.displayLanguages
          : [...prev.displayLanguages, lang];
        const next = { ...prev, displayLanguages: nextLangs };
        if (auth.currentUser) {
          void authFetch('/api/user/preferences', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ displayLanguages: nextLangs }),
          });
        }
        return next;
      });
    },
    [],
  );

  const handleToggleLike = useCallback((v: VerseData) => {
    const key = `${v.chapterNumber}:${v.verseNumber}`;
    setLibrary((prev) => {
      const exists = prev.likes.includes(key);
      return {
        ...prev,
        likes: exists ? prev.likes.filter((k) => k !== key) : [...prev.likes, key],
      };
    });
    if (auth.currentUser) {
      void authFetch('/api/likes/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterNumber: v.chapterNumber, verseNumber: v.verseNumber }),
      });
    }
  }, []);

  const handleToggleBookmark = useCallback(
    (v: VerseData) => {
      const key = `${v.chapterNumber}:${v.verseNumber}`;
      setLibrary((prev) => {
        const exists = prev.bookmarks.includes(key);
        showToast(exists ? 'Removed from saved verses.' : `Saved Bhagavad Gita ${v.chapterNumber}.${v.verseNumber}.`);
        return {
          ...prev,
          bookmarks: exists ? prev.bookmarks.filter((k) => k !== key) : [key, ...prev.bookmarks],
        };
      });
      if (auth.currentUser) {
        void authFetch('/api/bookmarks/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chapterNumber: v.chapterNumber, verseNumber: v.verseNumber }),
        });
      }
    },
    [showToast],
  );

  const handleRecordRead = useCallback((v: VerseData, mode: FeedMode | 'reader' = 'reader') => {
    const key = `${v.chapterNumber}:${v.verseNumber}`;
    const today = formatIsoDate();
    setLibrary((prev) => ({
      ...prev,
      readVerses: prev.readVerses.includes(key) ? prev.readVerses : [...prev.readVerses, key],
      readingDates: prev.readingDates.includes(today)
        ? prev.readingDates
        : [...prev.readingDates, today],
    }));
    if (auth.currentUser) {
      void authFetch('/api/progress/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterNumber: v.chapterNumber,
          verseNumber: v.verseNumber,
          mode,
        }),
      });
    }
  }, []);

  const handleFeedModeChange = useCallback((nextMode: FeedMode) => {
    setFeedState((prev) => ({ ...prev, mode: nextMode }));
  }, []);

  const handleFeedPositionChange = useCallback((mode: FeedMode, ref: VerseRef) => {
    setFeedState((prev) => {
      if (mode === 'sequential') {
        if (
          prev.lastSequentialVerse?.chapterNumber === ref.chapterNumber &&
          prev.lastSequentialVerse?.verseNumber === ref.verseNumber
        ) {
          return prev;
        }
        return { ...prev, lastSequentialVerse: ref };
      }
      if (mode === 'discover') {
        if (
          prev.lastDiscoverVerse?.chapterNumber === ref.chapterNumber &&
          prev.lastDiscoverVerse?.verseNumber === ref.verseNumber
        ) {
          return prev;
        }
        return { ...prev, lastDiscoverVerse: ref };
      }
      return prev;
    });
  }, []);

  const handleOpenInReader = useCallback((chapterNumber: number, verseNumber: number) => {
    setReaderChapter(chapterNumber);
    setReaderHighlightVerse(verseNumber);
    setActiveTab('read');
  }, []);

  const handleAskAboutVerse = useCallback((v: VerseData) => {
    setAskPrefillVerse(v);
    setActiveTab('ask');
  }, []);

  const handleAddJournal = useCallback(
    async (entry: { title: string; content: string; mood: string; verseRef?: string }) => {
      if (auth.currentUser) {
        const res = await authFetch('/api/journals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
        });
        if (res.ok) {
          const data = await res.json();
          setLibrary((prev) => ({ ...prev, journals: [data.entry, ...prev.journals] }));
          showToast('Reflection saved to your cloud journal.');
          return;
        }
      }

      const localEntry: JournalEntry = {
        id: `local-${Date.now()}`,
        title: entry.title,
        content: entry.content,
        mood: entry.mood,
        verseRef: entry.verseRef ?? null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setLibrary((prev) => ({ ...prev, journals: [localEntry, ...prev.journals] }));
      showToast('Reflection saved locally.');
    },
    [showToast],
  );

  const handleEditJournal = useCallback(
    async (
      id: string,
      entry: { title: string; content: string; mood: string; verseRef?: string },
    ) => {
      setLibrary((prev) => ({
        ...prev,
        journals: prev.journals.map((j) =>
          j.id === id
            ? {
                ...j,
                title: entry.title,
                content: entry.content,
                mood: entry.mood,
                verseRef: entry.verseRef ?? null,
              }
            : j,
        ),
      }));
      if (user && !id.startsWith('local-')) {
        try {
          const res = await authFetch(`/api/journals/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry),
          });
          if (!res.ok) {
            showToast('Updated locally; cloud sync will retry later.');
            return;
          }
        } catch {
          showToast('Updated locally; cloud sync unavailable.');
          return;
        }
      }
      showToast('Reflection updated.');
    },
    [user, showToast],
  );

  const handleDeleteJournal = useCallback(
    async (id: string) => {
      setLibrary((prev) => ({
        ...prev,
        journals: prev.journals.filter((j) => j.id !== id),
      }));
      if (auth.currentUser && /^[0-9a-f-]{36}$/i.test(id)) {
        await authFetch(`/api/journals/${id}`, { method: 'DELETE' });
      }
      showToast('Reflection deleted.');
    },
    [showToast],
  );

  const handleToggleJourneyDay = useCallback((slug: string, day: number) => {
    setLibrary((prev) => {
      const current = prev.journeyCompletedDays[slug] ?? [];
      const nextDays = current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day].sort((a, b) => a - b);
      return {
        ...prev,
        journeyCompletedDays: { ...prev.journeyCompletedDays, [slug]: nextDays },
      };
    });
    if (auth.currentUser) {
      void authFetch('/api/journeys/toggle-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, day }),
      });
    }
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    if (!auth.currentUser) return;
    const res = await authFetch('/api/profile', { method: 'DELETE' });
    if (res.ok) {
      await logOut();
      window.localStorage.removeItem(LIB_KEY);
      window.localStorage.removeItem(CHATS_KEY);
      setLibrary(DEFAULT_LIBRARY);
      setConversations([]);
      showToast('Your cloud account data has been permanently removed.');
    }
  }, [showToast]);

  const copy = getCopy(preferences.appLanguage);

  // Loading & Error States
  if (bootLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--brand-forest)] border-t-transparent animate-spin" />
        <p className="font-display text-2xl text-[var(--brand-forest)]">Sarathi</p>
        <p className="text-xs text-[var(--text-muted)]">Opening timeless wisdom...</p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 text-center gap-4">
        <h1 className="font-display text-2xl font-semibold">Unable to Load Scripture Library</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-md">{bootError}</p>
        <button
          type="button"
          onClick={() => void loadBootstrap()}
          className="min-h-[46px] px-6 py-2.5 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] font-semibold text-sm flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    );
  }

  const isEditorialPage =
    route.kind === 'home' ||
    route.kind === 'gita-guide' ||
    route.kind === 'chapters' ||
    route.kind === 'chapter-seo' ||
    route.kind === 'verse-seo' ||
    route.kind === 'verses-hub' ||
    route.kind === 'verse-of-day' ||
    route.kind === 'lang-hub' ||
    route.kind === 'about';

  // Full-screen scrollable Editorial Homepage & Indexable SEO / AEO Pages
  if (isEditorialPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <EditorialHeader
          currentPath={typeof window !== 'undefined' ? window.location.pathname : '/'}
          theme={preferences.theme}
          isSignedIn={Boolean(user)}
          onToggleTheme={() =>
            updatePreferences({
              theme: preferences.theme === 'dark' ? 'light' : 'dark',
            })
          }
          onSignIn={() => void handleSignIn()}
        />

        <main className="flex-1">
          {route.kind === 'home' ? (
            <HomePage
              chapters={chapters}
              verses={verses}
              daily={daily}
              bookmarks={library.bookmarks}
              readVerses={library.readVerses}
              readingDates={library.readingDates}
              journalsCount={library.journals.length}
              dailyGoal={preferences.dailyGoal}
              onToggleBookmark={handleToggleBookmark}
              onShareVerse={(v) => setShareModalVerse(v)}
              onAskQuestion={(q) => {
                const synthVerse: VerseData = {
                  id: 'prompt-seed',
                  chapterNumber: 2,
                  verseNumber: 47,
                  canonicalIndex: 94,
                  sanskrit: '',
                  transliteration: '',
                  speaker: 'Krishna',
                  artworkKey: 'flute',
                  reviewStatus: 'verified',
                  sourceAttribution: 'Sarathi',
                  translations: [{ language: 'en', translator: '', text: q, license: '', isDefault: true }],
                  explanations: [],
                  topics: [],
                };
                setAskPrefillVerse(synthVerse);
                navigateTo('/ask-krishna');
              }}
            />
          ) : (
            <SeoPages
              route={route}
              chapters={chapters}
              verses={verses}
              daily={daily}
              bookmarks={library.bookmarks}
              readVerses={library.readVerses}
              audioLanguage={preferences.audioLanguage}
              audioVoice={preferences.audioVoice}
              onToggleBookmark={handleToggleBookmark}
              onMarkRead={(v) => handleRecordRead(v, 'reader')}
              onShareVerse={(v) => setShareModalVerse(v)}
              onAskAboutVerse={(v) => {
                handleAskAboutVerse(v);
                navigateTo('/ask-krishna');
              }}
              onAudioError={showToast}
            />
          )}
        </main>

        <EditorialFooter />

        {shareModalVerse && (
          <ShareCardModal
            verse={shareModalVerse}
            appLanguage={preferences.appLanguage}
            defaultVoice={preferences.audioVoice}
            onClose={() => setShareModalVerse(null)}
          />
        )}

        {showPaywall && (
          <PremiumPaywallModal
            plans={plans}
            isSignedIn={Boolean(user)}
            isPremium={isPremium}
            userEmail={user?.email}
            userName={user?.displayName}
            onSignIn={() => void handleSignIn()}
            onSubscriptionVerified={(active) => {
              setIsPremium(active);
              setAiDailyLimit((prev) => (active ? Math.max(prev, 30) : 3));
            }}
            onClose={() => setShowPaywall(false)}
          />
        )}

        <OfflineIndicator />

        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-xl bg-[var(--brand-forest)] text-[#FAF7F0] shadow-xl text-xs font-medium max-w-xs"
          >
            {toastMsg}
          </div>
        )}
      </div>
    );
  }

  // Onboarding Screen Flow (only inside app workspace if explicitly unset)
  if (!preferences.onboardingCompleted) {
    return (
      <OnboardingFlow
        initialPreferences={preferences}
        topics={topics}
        onComplete={(completedPrefs) => {
          updatePreferences(completedPrefs);
          trackEvent('onboarding_completed', { language: completedPrefs.appLanguage });
        }}
      />
    );
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'discover', label: copy.nav.discover, icon: Compass },
    { id: 'read', label: copy.nav.read, icon: BookOpen },
    { id: 'daily', label: copy.nav.daily, icon: Sun },
    { id: 'ask', label: copy.nav.ask, icon: MessageCircle },
    { id: 'profile', label: copy.nav.profile, icon: User },
  ];

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Persistent Sidebar Rail */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 h-full">
        <div className="space-y-8">
          <div className="px-3">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-lg bg-[var(--brand-forest)] flex items-center justify-center text-[#FAF7F0] shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap">
                Sarathi
              </span>
            </button>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    const targetPath =
                      item.id === 'ask' ? '/ask-krishna' : `/${item.id}`;
                    navigateTo(targetPath);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--brand-forest)] text-[#FAF7F0] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3 px-1">
          <PWAInstallButton variant="sidebar" appLanguage={preferences.appLanguage} />

          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  appLanguage: preferences.appLanguage === 'en' ? 'hi' : 'en',
                })
              }
              className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              {preferences.appLanguage === 'en' ? 'हिंदी में पढ़ें' : 'Switch to EN'}
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  theme: preferences.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label="Toggle reading theme"
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#D6AD69]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>

          <footer className="flex flex-col items-center gap-2 pt-1">
            <a href="https://swapfire.co/p/gitascroll?ref=badge" rel="sponsored noopener">
              <img src="https://swapfire.co/badge/gitascroll.svg" alt="GitaScroll on Swapfire" height="44" />
            </a>
            <a href="https://nicklaunches.com/products/gitascroll/" target="_blank" rel="noopener">
              <img src="https://nicklaunches.com/badges/featured-dark.png" alt="GitaScroll on Nick Launches" width="244" height="56" />
            </a>
          </footer>
        </div>
      </aside>

      {/* Main Content Area — Viewport-Locked Container */}
      <main className="flex-1 min-w-0 h-[calc(100dvh-64px)] lg:h-[100dvh] overflow-hidden">
        {activeTab === 'discover' && (
          <DiscoverFeed
            verses={verses}
            dailyVerse={daily?.verse ?? null}
            topics={topics}
            appLanguage={preferences.appLanguage}
            displayLanguages={preferences.displayLanguages}
            audioLanguage={preferences.audioLanguage}
            audioVoice={preferences.audioVoice}
            audioAutoScroll={preferences.audioAutoScroll}
            interests={preferences.interests}
            likes={library.likes}
            bookmarks={library.bookmarks}
            mode={feedState.mode}
            savedSequentialVerse={feedState.lastSequentialVerse}
            savedDiscoverVerse={feedState.lastDiscoverVerse}
            onModeChange={handleFeedModeChange}
            onPositionChange={handleFeedPositionChange}
            onToggleLike={handleToggleLike}
            onToggleBookmark={handleToggleBookmark}
            onVerseViewed={(v, m) => handleRecordRead(v, m)}
            onOpenInReader={handleOpenInReader}
            onAskAboutVerse={handleAskAboutVerse}
            onShareVerse={(v) => setShareModalVerse(v)}
            onToggleDisplayLanguage={toggleDisplayLanguage}
            onAudioLanguageChange={(audioLanguage) => updatePreferences({ audioLanguage })}
            onAudioVoiceChange={(audioVoice) => updatePreferences({ audioVoice })}
            onAudioAutoScrollChange={(audioAutoScroll) => updatePreferences({ audioAutoScroll })}
            onAudioError={showToast}
          />
        )}

        {activeTab === 'read' && (
          <ReadView
            chapters={chapters}
            verses={verses}
            selectedChapter={readerChapter}
            highlightVerse={readerHighlightVerse}
            appLanguage={preferences.appLanguage}
            displayLanguages={preferences.displayLanguages}
            audioLanguage={preferences.audioLanguage}
            audioVoice={preferences.audioVoice}
            audioAutoScroll={preferences.audioAutoScroll}
            fontSize={preferences.fontSize}
            bookmarks={library.bookmarks}
            readVerses={library.readVerses}
            onSelectChapter={(ch) => {
              setReaderChapter(ch);
              setReaderHighlightVerse(null);
            }}
            onFontSizeChange={(size) => updatePreferences({ fontSize: size })}
            onToggleDisplayLanguage={toggleDisplayLanguage}
            onAudioLanguageChange={(audioLanguage) => updatePreferences({ audioLanguage })}
            onAudioVoiceChange={(audioVoice) => updatePreferences({ audioVoice })}
            onAudioAutoScrollChange={(audioAutoScroll) => updatePreferences({ audioAutoScroll })}
            onAudioError={showToast}
            onToggleBookmark={handleToggleBookmark}
            onMarkRead={(v) => handleRecordRead(v, 'reader')}
            onShareVerse={(v) => setShareModalVerse(v)}
            onAskAboutVerse={handleAskAboutVerse}
          />
        )}

        {activeTab === 'daily' && (
          <DailyWisdomView
            daily={daily}
            journeys={journeys}
            appLanguage={preferences.appLanguage}
            bookmarks={library.bookmarks}
            readVerses={library.readVerses}
            readingDates={library.readingDates}
            dailyGoal={preferences.dailyGoal}
            journeyCompletedDays={library.journeyCompletedDays}
            isPremium={isPremium}
            onToggleBookmark={handleToggleBookmark}
            onShareVerse={(v) => setShareModalVerse(v)}
            onOpenVerseInReader={handleOpenInReader}
            onToggleJourneyDay={handleToggleJourneyDay}
            onOpenPaywall={() => setShowPaywall(true)}
          />
        )}

        {activeTab === 'ask' && (
          <AskKrishnaView
            appLanguage={preferences.appLanguage}
            audioVoice={preferences.audioVoice}
            conversations={conversations}
            prefillVerse={askPrefillVerse}
            aiUsedToday={aiUsedToday}
            aiDailyLimit={aiDailyLimit}
            isPremium={isPremium}
            onConsumePrefill={() => setAskPrefillVerse(null)}
            onAudioVoiceChange={(audioVoice) => updatePreferences({ audioVoice })}
            onOpenVerseInReader={handleOpenInReader}
            onOpenPaywall={() => setShowPaywall(true)}
            onConversationsUpdated={(nextConvs, used) => {
              setConversations(nextConvs);
              setAiUsedToday(used);
            }}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            preferences={preferences}
            verses={verses}
            bookmarks={library.bookmarks}
            likes={library.likes}
            readVerses={library.readVerses}
            readingDates={library.readingDates}
            journals={library.journals}
            isPremium={isPremium}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onUpdatePreferences={updatePreferences}
            onOpenVerseInReader={handleOpenInReader}
            onShareVerse={(v) => setShareModalVerse(v)}
            onAddJournal={handleAddJournal}
            onEditJournal={handleEditJournal}
            onDeleteJournal={handleDeleteJournal}
            onOpenPaywall={() => setShowPaywall(true)}
            onOpenAdminImport={() => setShowAdminImport(true)}
            onDeleteAccount={handleDeleteAccount}
          />
        )}
      </main>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[var(--accent-gold)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight truncate max-w-[70px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {shareModalVerse && (
        <ShareCardModal
          verse={shareModalVerse}
          appLanguage={preferences.appLanguage}
          defaultVoice={preferences.audioVoice}
          onClose={() => setShareModalVerse(null)}
        />
      )}

      {showPaywall && (
        <PremiumPaywallModal
          plans={plans}
          isSignedIn={Boolean(user)}
          isPremium={isPremium}
          userEmail={user?.email}
          userName={user?.displayName}
          onSignIn={() => void handleSignIn()}
          onSubscriptionVerified={(active) => setIsPremium(active)}
          onClose={() => setShowPaywall(false)}
        />
      )}

      {showAdminImport && (
        <AdminImportModal
          onImportSuccess={() => void loadBootstrap()}
          onClose={() => setShowAdminImport(false)}
        />
      )}

      {/* Mobile PWA Install Banner & Offline Status Indicator */}
      <PWAInstallButton variant="mobile-banner" appLanguage={preferences.appLanguage} />
      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-2xl bg-[#182640] text-[#F9F5ED] border border-[#D6AD69]/40 shadow-xl text-xs font-medium max-w-xs"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
