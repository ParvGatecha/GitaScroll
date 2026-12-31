// src/components/EditorialFooter.tsx
// Shared editorial footer with internal SEO navigation, mobile download link,
// Swapfire and Nick Launches badges (exact attributes preserved).
import React from 'react';
import { BookOpen, Download } from 'lucide-react';
import { navigateTo } from '../lib/router.ts';

const DEFAULT_APK_URL =
  'https://github.com/ParvGatecha/GitaScroll/releases/latest/download/GitaScroll.apk';
const APK_DOWNLOAD_URL = (
  (import.meta.env?.VITE_APK_DOWNLOAD_URL as string | undefined) ?? ''
).trim() || DEFAULT_APK_URL;

export const EditorialFooter: React.FC = () => {
  const linkClass =
    'text-sm text-[var(--text-secondary)] hover:text-[var(--brand-forest)] transition-colors';

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigateTo(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-hero-tint)] text-[var(--text-primary)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="inline-flex items-center gap-2.5"
            >
              <span className="w-9 h-9 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </span>
              <span className="font-display text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                GitaScroll
              </span>
            </a>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xs">
              Ancient Wisdom. Modern Experience. Explore all 18 chapters and 701 verses of the
              Bhagavad Gita in Sanskrit, Hindi, and English.
            </p>
            <a
              href={APK_DOWNLOAD_URL}
              download="GitaScroll.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
              Download Android APK
            </a>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Explore
            </h3>
            <ul className="space-y-2.5">
              <li><a href="/discover" onClick={(e) => handleLink(e, '/discover')} className={linkClass}>Discover Feed</a></li>
              <li><a href="/bhagavad-gita/chapters" onClick={(e) => handleLink(e, '/bhagavad-gita/chapters')} className={linkClass}>18 Chapters</a></li>
              <li><a href="/verse-of-the-day" onClick={(e) => handleLink(e, '/verse-of-the-day')} className={linkClass}>Verse of the Day</a></li>
              <li><a href="/verses" onClick={(e) => handleLink(e, '/verses')} className={linkClass}>Verses by Theme</a></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Guides &amp; Languages
            </h3>
            <ul className="space-y-2.5">
              <li><a href="/bhagavad-gita" onClick={(e) => handleLink(e, '/bhagavad-gita')} className={linkClass}>What is the Bhagavad Gita?</a></li>
              <li><a href="/bhagavad-gita-in-english" onClick={(e) => handleLink(e, '/bhagavad-gita-in-english')} className={linkClass}>Bhagavad Gita in English</a></li>
              <li><a href="/bhagavad-gita-in-hindi" onClick={(e) => handleLink(e, '/bhagavad-gita-in-hindi')} className={linkClass}>श्रीमद्भगवद्गीता हिंदी में</a></li>
              <li><a href="/bhagavad-gita/chapter-2/verse-47" onClick={(e) => handleLink(e, '/bhagavad-gita/chapter-2/verse-47')} className={linkClass}>BG 2.47 (Karma Yoga)</a></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Companion
            </h3>
            <ul className="space-y-2.5">
              <li><a href="/ask-krishna" onClick={(e) => handleLink(e, '/ask-krishna')} className={linkClass}>Ask Krishna AI</a></li>
              <li><a href="/daily" onClick={(e) => handleLink(e, '/daily')} className={linkClass}>Daily Wisdom &amp; Journeys</a></li>
              <li><a href="/profile" onClick={(e) => handleLink(e, '/profile')} className={linkClass}>Your Reading Journal</a></li>
              <li><a href="/about" onClick={(e) => handleLink(e, '/about')} className={linkClass}>About &amp; Sources</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
            <a href="https://swapfire.co/p/gitascroll?ref=badge" rel="sponsored noopener">
              <img src="https://swapfire.co/badge/gitascroll.svg" alt="GitaScroll on Swapfire" height="44" />
            </a>
            <a href="https://nicklaunches.com/products/gitascroll/" target="_blank" rel="noopener">
              <img src="https://nicklaunches.com/badges/featured-dark.png" alt="GitaScroll on Nick Launches" width="244" height="56" />
            </a>
          </div>
          <p className="text-xs text-[var(--text-muted)] text-center sm:text-right">
            © {new Date().getFullYear()} GitaScroll · Verified scripture text via{' '}
            <a
              href="https://bhagwadgita.info/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[var(--text-primary)]"
            >
              bhagwadgita.info
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
