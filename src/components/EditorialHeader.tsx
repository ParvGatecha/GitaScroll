// src/components/EditorialHeader.tsx
// Calm, responsive editorial navigation bar shared across the homepage and SEO pages.
import React, { useState } from 'react';
import { BookOpen, Menu, Moon, Sun, User, X } from 'lucide-react';
import { navigateTo } from '../lib/router.ts';
import type { ReadingTheme } from '../types/gita.ts';

interface EditorialHeaderProps {
  currentPath: string;
  theme: ReadingTheme;
  isSignedIn: boolean;
  onToggleTheme: () => void;
  onSignIn: () => void;
}

const NAV_LINKS = [
  { label: 'Discover', path: '/discover' },
  { label: 'Chapters', path: '/bhagavad-gita/chapters' },
  { label: 'Daily', path: '/verse-of-the-day' },
  { label: 'Ask Krishna', path: '/ask-krishna' },
  { label: 'Guide', path: '/bhagavad-gita' },
];

export const EditorialHeader: React.FC<EditorialHeaderProps> = ({
  currentPath,
  theme,
  isSignedIn,
  onToggleTheme,
  onSignIn,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    setMenuOpen(false);
    navigateTo(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/72 backdrop-blur-xl backdrop-saturate-150 shadow-[var(--glass-highlight)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => go(e, '/')}
          className="inline-flex items-center gap-2.5 shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Sarathi
            </span>
            <span className="text-[10px] tracking-[0.12em] uppercase text-[var(--accent-gold)] mt-0.5">
              Living by the Gita
            </span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '/bhagavad-gita/chapters' && currentPath.startsWith('/bhagavad-gita/chapter-'));
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => go(e, item.path)}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--brand-forest)] bg-[var(--brand-forest-soft)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light ivory theme' : 'Switch to dark forest theme'}
            className="h-9 w-9 rounded-lg border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#D6AD69]" /> : <Moon className="w-4 h-4" />}
          </button>

          {isSignedIn ? (
            <a
              href="/profile"
              onClick={(e) => go(e, '/profile')}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] transition-colors"
            >
              <User className="w-4 h-4 text-[var(--accent-gold)]" />
              Journal
            </a>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden sm:inline-flex items-center h-9 px-4 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium hover:bg-[var(--brand-forest-hover)] transition-colors whitespace-nowrap"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="md:hidden h-9 w-9 rounded-lg border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)]"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 space-y-1">
          {NAV_LINKS.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => go(e, item.path)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              {item.label}
            </a>
          ))}
          <a
            href="/profile"
            onClick={(e) => go(e, '/profile')}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            My Reading Journey
          </a>
          {!isSignedIn && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onSignIn();
              }}
              className="mt-2 w-full h-11 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-medium"
            >
              Sign In with Google
            </button>
          )}
        </div>
      )}
    </header>
  );
};
