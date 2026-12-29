// src/components/OnboardingFlow.tsx
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Bell, BookOpen, Check, Languages } from 'lucide-react';
import type { AppLanguage, DisplayLanguage, TopicData, UserPreferences } from '../types/gita.ts';
import { ARTWORK_ASSETS } from '../lib/artwork.ts';
import { getCopy } from '../lib/i18n.ts';

interface OnboardingFlowProps {
  initialPreferences: UserPreferences;
  topics: TopicData[];
  onComplete: (prefs: UserPreferences) => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialPreferences,
  topics,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [appLanguage, setAppLanguage] = useState<AppLanguage>(initialPreferences.appLanguage);
  const [displayLanguages, setDisplayLanguages] = useState<DisplayLanguage[]>(
    initialPreferences.displayLanguages,
  );
  const [interests, setInterests] = useState<string[]>(initialPreferences.interests);
  const [dailyGoal, setDailyGoal] = useState<number>(initialPreferences.dailyGoal);
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    initialPreferences.notifications.enabled,
  );
  const [reminderTime, setReminderTime] = useState<string>(
    initialPreferences.notifications.reminderTime,
  );

  const copy = getCopy(appLanguage);

  const toggleDisplayLang = (lang: DisplayLanguage) => {
    setDisplayLanguages((prev) => {
      if (prev.includes(lang)) {
        return prev.length > 1 ? prev.filter((l) => l !== lang) : prev;
      }
      return [...prev, lang];
    });
  };

  const toggleInterest = (slug: string) => {
    setInterests((prev) =>
      prev.includes(slug) ? prev.filter((i) => i !== slug) : [...prev, slug],
    );
  };

  const finishOnboarding = () => {
    onComplete({
      ...initialPreferences,
      appLanguage,
      displayLanguages,
      interests: interests.length > 0 ? interests : ['peace', 'karma'],
      dailyGoal,
      onboardingCompleted: true,
      notifications: {
        ...initialPreferences.notifications,
        enabled: reminderEnabled,
        reminderTime,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      },
    });
  };

  // Screen 1: Cinematic Full-Presence Welcome (fits 100dvh without scrolling)
  if (step === 1) {
    return (
      <div className="h-[100dvh] w-full bg-[#101B30] text-[#F9F5ED] flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
        {/* Left / Top artwork panel */}
        <div className="relative h-[34dvh] shrink-0 lg:h-full lg:col-span-6 overflow-hidden">
          <img
            src={ARTWORK_ASSETS.flute.src}
            alt={ARTWORK_ASSETS.flute.alt}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101B30] via-[#101B30]/35 to-[#101B30]/30 lg:bg-gradient-to-r lg:from-transparent lg:via-[#101B30]/30 lg:to-[#101B30]" />
        </div>

        {/* Right / Bottom brand & CTA */}
        <div className="flex-1 min-h-0 lg:col-span-6 flex flex-col justify-between px-5 sm:px-12 lg:px-16 py-5 sm:py-10 lg:py-14 bg-[#101B30]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#D6AD69]/15 border border-[#D6AD69]/40 flex items-center justify-center text-[#D6AD69]">
                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#F9F5ED]">
                GitaScroll
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1A2B45]">
              <button
                type="button"
                onClick={() => setAppLanguage('en')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  appLanguage === 'en' ? 'bg-[#D6AD69] text-[#101B30]' : 'text-[#D4CFC5]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setAppLanguage('hi')}
                className={`px-3 py-1 rounded-lg text-xs font-medium font-hindi transition-colors ${
                  appLanguage === 'hi' ? 'bg-[#D6AD69] text-[#101B30]' : 'text-[#D4CFC5]'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          <div className="max-w-lg space-y-3.5 sm:space-y-5">
            <p className="text-[11px] sm:text-xs font-medium tracking-[0.2em] text-[#D6AD69]">
              BHAGAVAD GITA · 18 CHAPTERS · 700 VERSES
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.12] text-balance text-[#F9F5ED]">
              {copy.tagline}
            </h1>
            <p className="text-sm sm:text-base text-[#D4CFC5] leading-relaxed">
              {appLanguage === 'hi'
                ? 'संस्कृत श्लोक, हिंदी व अंग्रेज़ी अनुवाद, क्रमबद्ध वर्स फ़ीड और Ask Krishna के साथ भगवद्गीता को आधुनिक जीवन में उतारें।'
                : 'Experience the Bhagavad Gita through a peaceful sequential verse feed, traditional 18-chapter reader, daily reflections, and Ask Krishna—in Sanskrit, Hindi, and English.'}
            </p>

            <div className="pt-1 flex flex-col sm:flex-row gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-[#e2be81] transition-colors whitespace-nowrap"
              >
                {copy.onboarding.startReading}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={finishOnboarding}
                className="min-h-[48px] px-5 py-3 rounded-2xl border border-[#D6AD69]/35 text-[#F9F5ED] font-medium text-sm hover:bg-[#1C2E4A] transition-colors whitespace-nowrap"
              >
                {copy.onboarding.skipGuest}
              </button>
            </div>
          </div>

          <p className="text-[11px] sm:text-xs text-[#9BA7BC]">
            No account required to read · Verified canonical scripture · Free forever
          </p>
        </div>
      </div>
    );
  }

  // Screens 2–5: Guided Personalization (fit cleanly in 100dvh)
  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#101B30] text-[#F9F5ED] flex flex-col items-center justify-center px-4 sm:px-5 py-4 sm:py-8">
      <div className="w-full max-w-xl flex flex-col max-h-full">
        {/* Progress Indicator */}
        <div className="flex items-center justify-between mb-4 sm:mb-6 shrink-0">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-sm text-[#D4CFC5] hover:text-[#F9F5ED] flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {copy.onboarding.back}
          </button>

          <div className="flex items-center gap-2" aria-label={`Step ${step} of 5`}>
            {[2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx <= step ? 'w-8 bg-[#D6AD69]' : 'w-4 bg-[#263B59]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={finishOnboarding}
            className="min-h-[40px] px-3 py-1.5 text-xs text-[#9BA7BC] hover:text-[#F9F5ED] transition-colors"
          >
            Skip
          </button>
        </div>

        <div className="rounded-3xl bg-[#182640] border border-[#D6AD69]/20 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 overflow-y-auto no-scrollbar">
          {step === 2 && (
            <>
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-[#D6AD69]/15 text-[#D6AD69] flex items-center justify-center mb-4">
                  <Languages className="w-5 h-5" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-balance">
                  {copy.onboarding.stepLangTitle}
                </h2>
                <p className="text-sm text-[#D4CFC5] leading-relaxed">
                  {copy.onboarding.stepLangSub}
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    id: 'sa' as DisplayLanguage,
                    title: 'Sanskrit · संस्कृत',
                    sub: 'Original Devanagari shlokas with IAST transliteration',
                  },
                  {
                    id: 'hi' as DisplayLanguage,
                    title: 'Hindi · हिंदी',
                    sub: 'Clear Hindi Bhavartha translations & reflections',
                  },
                  {
                    id: 'en' as DisplayLanguage,
                    title: 'English',
                    sub: 'Accessible contemporary English & classical translations',
                  },
                ].map((item) => {
                  const active = displayLanguages.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleDisplayLang(item.id)}
                      className={`w-full min-h-[68px] p-4 rounded-2xl border text-left flex items-center justify-between gap-4 transition-colors ${
                        active
                          ? 'border-[#D6AD69] bg-[#D6AD69]/12'
                          : 'border-[#2B4163] bg-[#142238] hover:border-[#D6AD69]/40'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-base text-[#F9F5ED]">{item.title}</p>
                        <p className="text-xs text-[#9BA7BC] mt-0.5">{item.sub}</p>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[#D6AD69] text-[#101B30]'
                            : 'border border-[#475F82] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-balance">
                  {copy.onboarding.stepTopicsTitle}
                </h2>
                <p className="text-sm text-[#D4CFC5] leading-relaxed">
                  {copy.onboarding.stepTopicsSub}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {topics.map((topic) => {
                  const active = interests.includes(topic.slug);
                  return (
                    <button
                      key={topic.slug}
                      type="button"
                      onClick={() => toggleInterest(topic.slug)}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left flex flex-col justify-between transition-colors ${
                        active
                          ? 'border-[#D6AD69] bg-[#D6AD69]/12'
                          : 'border-[#2B4163] bg-[#142238] hover:border-[#D6AD69]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#F9F5ED]">
                          {appLanguage === 'hi' ? topic.nameHindi : topic.nameEnglish}
                        </span>
                        {active && <Check className="w-4 h-4 text-[#D6AD69] shrink-0" />}
                      </div>
                      <p className="text-xs text-[#9BA7BC] mt-1.5 line-clamp-2">
                        {topic.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-[#D6AD69]/15 text-[#D6AD69] flex items-center justify-center mb-4">
                  <Bell className="w-5 h-5" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-balance">
                  {copy.onboarding.stepReminderTitle}
                </h2>
                <p className="text-sm text-[#D4CFC5] leading-relaxed">
                  {copy.onboarding.stepReminderSub}
                </p>
              </div>

              <div className="space-y-6">
                <div>
                  <p className="text-xs font-medium text-[#9BA7BC] mb-2.5">Daily Verse Goal</p>
                  <div className="grid grid-cols-3 gap-3">
                    {[3, 5, 10].map((goal) => (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => setDailyGoal(goal)}
                        className={`min-h-[56px] rounded-2xl border text-center transition-colors ${
                          dailyGoal === goal
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[#F9F5ED]'
                            : 'border-[#2B4163] bg-[#142238] text-[#D4CFC5]'
                        }`}
                      >
                        <span className="block text-lg font-semibold tabular-nums">{goal}</span>
                        <span className="text-[11px] text-[#9BA7BC]">verses / day</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#142238] border border-[#2B4163] space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#F9F5ED]">Daily Wisdom Reminder</p>
                      <p className="text-xs text-[#9BA7BC]">
                        “Your daily wisdom is waiting.” Only sent if you enable it.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={reminderEnabled}
                      aria-label="Enable daily reminder"
                      onClick={() => setReminderEnabled((v) => !v)}
                      className={`w-12 h-7 rounded-full transition-colors p-0.5 ${
                        reminderEnabled ? 'bg-[#D6AD69]' : 'bg-[#2B4163]'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-[#101B30] transition-transform ${
                          reminderEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {reminderEnabled && (
                    <div className="flex items-center justify-between pt-3 border-t border-[#2B4163]">
                      <label htmlFor="onb-reminder-time" className="text-xs text-[#D4CFC5]">
                        Preferred time
                      </label>
                      <input
                        id="onb-reminder-time"
                        type="time"
                        value={reminderTime}
                        onChange={(e) => setReminderTime(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-[#101B30] border border-[#D6AD69]/35 text-sm text-[#F9F5ED]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {step === 5 && (
            <div className="space-y-6 text-center py-2">
              <div className="relative h-44 rounded-2xl overflow-hidden">
                <img
                  src={ARTWORK_ASSETS.lamp.src}
                  alt={ARTWORK_ASSETS.lamp.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#182640] via-transparent to-transparent" />
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-3xl font-semibold text-balance">
                  {copy.onboarding.stepReadyTitle}
                </h2>
                <p className="text-sm text-[#D4CFC5] max-w-md mx-auto leading-relaxed">
                  {copy.onboarding.stepReadySub}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#D6AD69]">
                <span>Languages: {displayLanguages.map((l) => l.toUpperCase()).join(' · ')}</span>
                <span aria-hidden="true">·</span>
                <span>Goal: {dailyGoal} verses/day</span>
                <span aria-hidden="true">·</span>
                <span>Guest Ready</span>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="pt-2">
            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="w-full min-h-[52px] rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#e1bc7d] transition-colors"
              >
                {copy.onboarding.next}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finishOnboarding}
                className="w-full min-h-[52px] rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#e1bc7d] transition-colors"
              >
                {copy.onboarding.enterApp}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
