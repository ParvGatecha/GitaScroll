// src/components/AskKrishnaView.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  History,
  Lock,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  AppLanguage,
  AudioVoiceName,
  ChatConversation,
  ChatMessage,
  VerseData,
} from '../types/gita.ts';
import { getCopy } from '../lib/i18n.ts';
import { authFetch } from '../lib/firebase.ts';
import { trackEvent } from '../lib/analytics.ts';
import { LiveKrishnaCallModal } from './LiveKrishnaCallModal.tsx';

interface AskKrishnaViewProps {
  appLanguage: AppLanguage;
  audioVoice: AudioVoiceName;
  conversations: ChatConversation[];
  prefillVerse: VerseData | null;
  aiUsedToday: number;
  aiDailyLimit: number;
  isPremium?: boolean;
  onConsumePrefill: () => void;
  onAudioVoiceChange: (voice: AudioVoiceName) => void;
  onOpenVerseInReader: (chapterNumber: number, verseNumber: number) => void;
  onOpenPaywall: () => void;
  onConversationsUpdated: (conversations: ChatConversation[], usedToday: number) => void;
}

const ASK_CATEGORIES: Array<{ id: string; label: string; prompts: string[] }> = [
  {
    id: 'career',
    label: 'Career & Purpose',
    prompts: [
      'How do I discover my purpose?',
      'How should I handle career uncertainty?',
      'How do I work without worrying about results?',
      'What does the Gita teach about success?',
    ],
  },
  {
    id: 'relationships',
    label: 'Relationships',
    prompts: [
      'How should I deal with expectations in relationships?',
      'How do I forgive someone who hurt me?',
      'How can I love without becoming overly attached?',
    ],
  },
  {
    id: 'overthinking',
    label: 'Fear & Overthinking',
    prompts: [
      'How do I stop overthinking and calm a restless mind?',
      'What does Krishna teach about overcoming fear?',
      'How do I stop worrying about the future?',
    ],
  },
  {
    id: 'karma',
    label: 'Karma & Actions',
    prompts: [
      'What is the true meaning of Karma Yoga?',
      'Why should I perform my duties without expecting results?',
      'How do I make the right decision in a dilemma?',
    ],
  },
  {
    id: 'discipline',
    label: 'Discipline & Focus',
    prompts: [
      'How can I build daily self-discipline?',
      'How do I control distraction and stay focused?',
      'What does the Gita say about consistent practice (abhyasa)?',
    ],
  },
  {
    id: 'peace',
    label: 'Peace & Detachment',
    prompts: [
      'How can I stay peaceful during stressful days?',
      'What does true detachment (vairagya) look like?',
      'How do I practice equanimity in ups and downs?',
    ],
  },
  {
    id: 'self',
    label: 'Self-Discovery',
    prompts: [
      'Who am I beyond my achievements and roles?',
      'How do I develop inner confidence and self-mastery?',
      'What are the three gunas and how do they shape my mind?',
    ],
  },
  {
    id: 'failure',
    label: 'Handling Failure',
    prompts: [
      'How should I deal with failure without losing hope?',
      'How do I bounce back after a major setback?',
      'Why does the Gita value effort over outcome?',
    ],
  },
];

const FOLLOW_UP_PROMPTS = [
  'Give me a practical step I can apply today.',
  'Which other verse supports this teaching?',
  'Explain this in simpler everyday language.',
];

const SUGGESTED_QUESTIONS: Record<AppLanguage, string[]> = {
  en: [
    'I am confused about my career. What does the Gita teach?',
    'How do I stop overthinking and calm a restless mind?',
    'How should I deal with failure without losing confidence?',
    'What does Krishna teach about attachment and letting go?',
    'How can I become more disciplined in daily life?',
    'How should I handle heartbreak or emotional pain?',
    'What is the true meaning of karma?',
    'Why should I perform my duties without expecting results?',
  ],
  hi: [
    'मैं अपने करियर को लेकर उलझन में हूँ। गीता क्या सिखाती है?',
    'अतिचिंतन (ओवरथिंकिंग) को कैसे रोकें और मन शांत करें?',
    'असफलता का सामना धैर्य के साथ कैसे करें?',
    'आसक्ति और मोह से मुक्त होने के बारे में गीता क्या कहती है?',
    'दैनिक जीवन में आत्म-अनुशासन कैसे बढ़ाएँ?',
    'दिल टूटने या भावनात्मक पीड़ा से कैसे उबरें?',
    'कर्मयोग का वास्तविक अर्थ क्या है?',
    'बिना फल की अपेक्षा किए कर्तव्य क्यों करना चाहिए?',
  ],
};

export const AskKrishnaView: React.FC<AskKrishnaViewProps> = ({
  appLanguage,
  audioVoice,
  conversations,
  prefillVerse,
  aiUsedToday,
  aiDailyLimit,
  isPremium = false,
  onConsumePrefill,
  onAudioVoiceChange,
  onOpenVerseInReader,
  onOpenPaywall,
  onConversationsUpdated,
}) => {
  const copy = getCopy(appLanguage);
  const [activeConvId, setActiveConvId] = useState<string | null>(conversations[0]?.id ?? null);
  const [expandedVersesByMsg, setExpandedVersesByMsg] = useState<Record<string, boolean>>({});
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [contextVerse, setContextVerse] = useState<VerseData | null>(null);
  const [liveCallOpen, setLiveCallOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('career');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? null;
  const messages = activeConversation?.messages ?? [];

  useEffect(() => {
    if (prefillVerse) {
      setContextVerse(prefillVerse);
      setInput(
        appLanguage === 'hi'
          ? `कृपया भगवद्गीता ${prefillVerse.chapterNumber}.${prefillVerse.verseNumber} का अर्थ और इसे आज के जीवन में लागू करने का तरीका समझाएँ।`
          : `Can you explain Bhagavad Gita ${prefillVerse.chapterNumber}.${prefillVerse.verseNumber} and how I can apply it in daily life?`,
      );
      onConsumePrefill();
    }
  }, [prefillVerse, appLanguage, onConsumePrefill]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const startNewChat = () => {
    setActiveConvId(null);
    setContextVerse(null);
    setErrorMsg(null);
    setShowHistoryMobile(false);
  };

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    setLimitReached(false);
    setLastFailedQuestion(null);
    setInput('');
    setLoading(true);

    const tempUserMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      citedVerses: [],
      createdAt: new Date().toISOString(),
    };

    const existingConv = activeConversation;
    const optimisticConvId = existingConv?.id ?? `local-conv-${Date.now()}`;
    const optimisticMessages = [...messages, tempUserMsg];

    const updatedOptimistic: ChatConversation = existingConv
      ? { ...existingConv, messages: optimisticMessages, updatedAt: new Date().toISOString() }
      : {
          id: optimisticConvId,
          title: trimmed.length > 52 ? `${trimmed.slice(0, 50)}...` : trimmed,
          language: appLanguage,
          messages: optimisticMessages,
          updatedAt: new Date().toISOString(),
        };

    const nextList = existingConv
      ? conversations.map((c) => (c.id === existingConv.id ? updatedOptimistic : c))
      : [updatedOptimistic, ...conversations];

    setActiveConvId(optimisticConvId);
    onConversationsUpdated(nextList, aiUsedToday);

    try {
      const isServerUuid =
        existingConv?.id && /^[0-9a-f-]{36}$/i.test(existingConv.id)
          ? existingConv.id
          : undefined;

      const res = await authFetch('/api/ask-krishna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          preferredLanguage: appLanguage,
          conversationId: isServerUuid,
          verseRef: contextVerse
            ? {
                chapterNumber: contextVerse.chapterNumber,
                verseNumber: contextVerse.verseNumber,
              }
            : undefined,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.limitReached) {
          setLimitReached(true);
        }
        setErrorMsg(data.error || 'Unable to receive guidance right now.');
        setLastFailedQuestion(trimmed);
        // Revert optimistic user message on error
        onConversationsUpdated(conversations, data.used ?? aiUsedToday);
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        citedVerses: data.citedVerses ?? [],
        createdAt: new Date().toISOString(),
      };

      const finalConvId = data.conversationId || optimisticConvId;
      const finalConv: ChatConversation = {
        ...updatedOptimistic,
        id: finalConvId,
        messages: [...optimisticMessages, assistantMsg],
        updatedAt: new Date().toISOString(),
      };

      const committedList = nextList.map((c) => (c.id === optimisticConvId ? finalConv : c));
      setActiveConvId(finalConvId);
      setContextVerse(null);
      onConversationsUpdated(committedList, data.usage?.used ?? aiUsedToday + 1);
      trackEvent('ask_krishna_question', { language: appLanguage });
    } catch {
      setErrorMsg('Network interruption. Please check your connection and try again.');
      setLastFailedQuestion(trimmed);
      onConversationsUpdated(conversations, aiUsedToday);
    } finally {
      setLoading(false);
    }
  };

  const remaining = Math.max(0, aiDailyLimit - aiUsedToday);

  return (
    <div className="h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] flex overflow-hidden">
      {/* Desktop Conversation History Sidebar */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="p-4 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={startNewChat}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#e4be7e] transition-colors"
          >
            <Plus className="w-4 h-4" />
            {copy.ask.newChat}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {conversations.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] px-3 py-6 text-center">
              Your reflective conversations will appear here.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl text-left text-sm truncate transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]/60'
                }`}
              >
                {conv.title}
              </button>
            ))
          )}
        </div>

        <div className="p-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] space-y-2">
          <div className="flex items-center justify-between tabular-nums">
            <span>Daily allowance</span>
            <span className="font-semibold text-[var(--accent-gold)]">
              {remaining} / {aiDailyLimit} left
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPaywall}
            className="w-full min-h-[38px] rounded-xl border border-[#D6AD69]/35 text-[var(--accent-gold)] font-medium hover:bg-[#D6AD69]/10 transition-colors"
          >
            Unlock Extended Ask Krishna
          </button>
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="px-4 sm:px-8 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 backdrop-blur-md">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-semibold truncate">
                  {copy.ask.title}
                </h1>
                <span className="text-xs text-[var(--accent-gold)] hidden sm:inline">
                  · {copy.ask.subtitle}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                {copy.ask.disclaimer}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!isPremium) {
                    onOpenPaywall();
                    return;
                  }
                  setLiveCallOpen(true);
                }}
                data-testid="open-live-call-btn"
                title={
                  isPremium
                    ? 'Start Live Voice Call with Krishna'
                    : 'Live Voice Call is included in Sarathi Premium (from ₹49/mo)'
                }
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D6AD69] text-[#101B30] font-semibold text-xs sm:text-sm flex items-center gap-1.5 hover:bg-[#e5c182] transition-colors shadow-sm whitespace-nowrap"
              >
                {isPremium ? (
                  <Phone className="w-4 h-4 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{appLanguage === 'hi' ? 'लाइव कॉल' : 'Live Call'}</span>
              </button>

              <div className="flex items-center gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => setShowHistoryMobile((v) => !v)}
                  aria-label="Toggle chat history"
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border-subtle)] flex items-center justify-center"
                >
                  <History className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={startNewChat}
                  aria-label="Start new chat"
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border-subtle)] flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {showHistoryMobile && (
            <div className="lg:hidden mt-3 pt-3 border-t border-[var(--border-subtle)] max-h-44 overflow-y-auto space-y-1">
              {conversations.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No saved chats yet.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(c.id);
                      setShowHistoryMobile(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--bg-surface-elevated)] truncate"
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          )}
        </header>

        {/* Scrollable Messages or Viewport-Fit Empty Prompt Screen */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-4 sm:py-5">
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.length === 0 ? (
              <div className="py-1 sm:py-3 space-y-5">
                <div className="text-center space-y-2 max-w-lg mx-auto">
                  <div className="w-10 h-10 rounded-xl bg-[var(--brand-forest-soft)] text-[var(--brand-forest)] flex items-center justify-center mx-auto">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-balance">
                    {appLanguage === 'hi'
                      ? 'आज आपके मन में क्या चल रहा है?'
                      : "What's on your mind today?"}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {appLanguage === 'hi'
                      ? 'एक विषय चुनें या हिंदी/अंग्रेज़ी में प्रश्न पूछें। प्रत्येक उत्तर सत्यापित गीता श्लोकों पर आधारित होता है।'
                      : 'Explore life’s questions through the timeless wisdom of the Bhagavad Gita.'}
                  </p>
                </div>

                {/* 8 Interactive Life Categories */}
                <div className="flex flex-wrap justify-center gap-2">
                  {ASK_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        selectedCategory === cat.id
                          ? 'bg-[var(--brand-forest)] text-[#FAF7F0] border-[var(--brand-forest)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--accent-gold)] text-center">
                    {appLanguage === 'hi'
                      ? copy.ask.suggestedTitle.toUpperCase()
                      : (ASK_CATEGORIES.find((c) => c.id === selectedCategory)?.label ?? 'SUGGESTED').toUpperCase()}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(appLanguage === 'hi'
                      ? SUGGESTED_QUESTIONS.hi.slice(0, 4)
                      : ASK_CATEGORIES.find((c) => c.id === selectedCategory)?.prompts ??
                        SUGGESTED_QUESTIONS.en.slice(0, 4)
                    ).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendQuestion(q)}
                        className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-left text-xs sm:text-sm text-[var(--text-primary)] transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-5 py-4 space-y-3 ${
                      msg.role === 'user'
                        ? 'bg-[var(--brand-forest)] text-[#FAF7F0] font-medium'
                        : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--accent-gold)] font-medium">
                        <span className="flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5" />
                          Ask Krishna · AI Reflection
                        </span>
                        <span className="text-[10px] font-normal text-[var(--text-muted)]">
                          Inspired by the Gita · Not a substitute for teachers
                        </span>
                      </div>
                    )}
                    <div className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </div>
                  </div>

                  {/* Collapsible Verified Cited Verse Cards (closed by default) */}
                  {msg.role === 'assistant' && msg.citedVerses.length > 0 && (() => {
                    const isExpanded = Boolean(expandedVersesByMsg[msg.id]);
                    const refSummary = msg.citedVerses
                      .map((cv) => `BG ${cv.chapterNumber}.${cv.verseNumber}`)
                      .join(', ');
                    return (
                      <div className="mt-2.5 w-full max-w-[90%] sm:max-w-[82%] space-y-2">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedVersesByMsg((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D6AD69]/30 bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span className="tabular-nums">
                            {msg.citedVerses.length === 1
                              ? `Grounded verse · ${refSummary}`
                              : `${msg.citedVerses.length} grounded verses · ${refSummary}`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {isExpanded && (
                          <div className="space-y-2.5 pt-0.5">
                            {msg.citedVerses.map((cv) => (
                              <div
                                key={`${cv.chapterNumber}.${cv.verseNumber}`}
                                className="rounded-2xl p-4 bg-[var(--bg-surface)] border border-[#D6AD69]/25 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[var(--accent-gold)] tabular-nums">
                                    Bhagavad Gita {cv.chapterNumber}.{cv.verseNumber}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenVerseInReader(cv.chapterNumber, cv.verseNumber)
                                    }
                                    className="text-xs font-medium text-[var(--accent-gold)] hover:underline flex items-center gap-1"
                                  >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    Open Verse
                                  </button>
                                </div>
                                <p className="font-sanskrit text-base text-[var(--text-primary)] whitespace-pre-line">
                                  {cv.sanskrit}
                                </p>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                                  {appLanguage === 'hi' && cv.hindi ? cv.hindi : cv.english}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Assistant copy & follow-up actions */}
                  {msg.role === 'assistant' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 max-w-[90%] sm:max-w-[82%]">
                      <button
                        type="button"
                        onClick={() => {
                          const citeText = msg.citedVerses
                            .map((cv) => `BG ${cv.chapterNumber}.${cv.verseNumber}`)
                            .join(', ');
                          const shareable = `${msg.content}${citeText ? `\n\nReferenced: ${citeText}` : ''}\n— Reflection via Sarathi (https://gitascroll.amplify.app/ask-krishna)`;
                          void navigator.clipboard?.writeText(shareable);
                          setCopiedMsgId(msg.id);
                          window.setTimeout(() => setCopiedMsgId(null), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                      >
                        {copiedMsgId === msg.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        {copiedMsgId === msg.id ? 'Copied insight' : 'Copy insight'}
                      </button>
                      {messages[messages.length - 1]?.id === msg.id &&
                        !loading &&
                        msg.citedVerses.length > 0 &&
                        FOLLOW_UP_PROMPTS.map((fp) => (
                          <button
                            key={fp}
                            type="button"
                            onClick={() => void sendQuestion(fp)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-secondary)] hover:border-[var(--brand-forest)] hover:text-[var(--brand-forest)]"
                          >
                            {fp}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {/* Typing / Loading State */}
            {loading && (
              <div className="flex items-start">
                <div className="rounded-3xl px-5 py-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-muted)] flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full border-2 border-[#D6AD69] border-t-transparent animate-spin" />
                  <span>Listening...</span>
                </div>
              </div>
            )}

            {/* Error & Retry State */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl p-4 bg-[#A65D43]/15 border border-[#A65D43]/40 text-sm text-[var(--text-primary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <p>{errorMsg}</p>
                <div className="flex items-center gap-2 shrink-0">
                  {limitReached ? (
                    <button
                      type="button"
                      onClick={onOpenPaywall}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D6AD69] text-[#101B30] text-xs font-semibold"
                    >
                      View Premium Plans
                    </button>
                  ) : (
                    lastFailedQuestion && (
                      <button
                        type="button"
                        onClick={() => void sendQuestion(lastFailedQuestion)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="px-4 sm:px-8 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="max-w-3xl mx-auto space-y-2">
            {contextVerse && (
              <div className="flex items-center justify-between text-xs text-[var(--accent-gold)] px-1">
                <span>
                  Asking about Bhagavad Gita {contextVerse.chapterNumber}.{contextVerse.verseNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setContextVerse(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.ask.placeholder}
                aria-label="Ask Krishna a question"
                disabled={loading}
                className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#D6AD69]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label={copy.ask.send}
                className="min-h-[48px] px-5 rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 hover:bg-[#e5c182] transition-colors whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{copy.ask.send}</span>
              </button>
            </div>

            <p className="text-[11px] text-[var(--text-muted)] flex items-center justify-between px-1 tabular-nums">
              <span>Grounded in verified Gita verses · Text &amp; Live Voice</span>
              <span>
                {remaining} {copy.ask.questionsLeft}
              </span>
            </p>
          </div>
        </form>
      </div>

      {/* Real-time Multilingual Voice Call Modal (Gemini 4 Live) */}
      <LiveKrishnaCallModal
        open={liveCallOpen}
        appLanguage={appLanguage}
        defaultVoice={audioVoice}
        contextVerse={contextVerse}
        onVoiceChange={onAudioVoiceChange}
        onOpenPaywall={() => {
          setLiveCallOpen(false);
          onOpenPaywall();
        }}
        onClose={() => setLiveCallOpen(false)}
      />
    </div>
  );
};
