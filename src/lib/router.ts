// src/lib/router.ts
// Lightweight zero-dependency History API router for GitaScroll editorial & SEO URLs.

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'discover' }
  | { kind: 'read'; chapter?: number; verse?: number }
  | { kind: 'daily' }
  | { kind: 'ask' }
  | { kind: 'profile' }
  | { kind: 'gita-guide' }
  | { kind: 'chapters' }
  | { kind: 'chapter-seo'; chapterNumber: number }
  | { kind: 'verse-seo'; chapterNumber: number; verseNumber: number }
  | { kind: 'verses-hub'; query?: string }
  | { kind: 'verse-of-day' }
  | { kind: 'lang-hub'; language: 'en' | 'hi' }
  | { kind: 'about' };

export function parseRoute(pathname: string, search = ''): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/' || clean === '/home') return { kind: 'home' };
  if (clean === '/discover' || clean === '/feed') return { kind: 'discover' };
  if (clean === '/read') {
    const ch = Number.parseInt(params.get('chapter') || '', 10);
    const v = Number.parseInt(params.get('verse') || '', 10);
    return {
      kind: 'read',
      chapter: Number.isInteger(ch) && ch >= 1 && ch <= 18 ? ch : undefined,
      verse: Number.isInteger(v) && v >= 1 && v <= 78 ? v : undefined,
    };
  }
  if (clean === '/daily') return { kind: 'daily' };
  if (clean === '/ask' || clean === '/ask-krishna') return { kind: 'ask' };
  if (clean === '/profile' || clean === '/journey') return { kind: 'profile' };
  if (clean === '/bhagavad-gita') return { kind: 'gita-guide' };
  if (clean === '/bhagavad-gita/chapters') return { kind: 'chapters' };
  if (clean === '/verses') return { kind: 'verses-hub', query: params.get('q') || undefined };
  if (clean === '/verse-of-the-day') return { kind: 'verse-of-day' };
  if (clean === '/bhagavad-gita-in-english') return { kind: 'lang-hub', language: 'en' };
  if (clean === '/bhagavad-gita-in-hindi') return { kind: 'lang-hub', language: 'hi' };
  if (clean === '/about') return { kind: 'about' };

  const verseMatch = clean.match(/^\/bhagavad-gita\/chapter-(\d{1,2})\/verse-(\d{1,2})$/);
  if (verseMatch) {
    const ch = Number.parseInt(verseMatch[1], 10);
    const v = Number.parseInt(verseMatch[2], 10);
    if (ch >= 1 && ch <= 18 && v >= 1 && v <= 78) {
      return { kind: 'verse-seo', chapterNumber: ch, verseNumber: v };
    }
  }

  const chapterMatch = clean.match(/^\/bhagavad-gita\/chapter-(\d{1,2})$/);
  if (chapterMatch) {
    const ch = Number.parseInt(chapterMatch[1], 10);
    if (ch >= 1 && ch <= 18) {
      return { kind: 'chapter-seo', chapterNumber: ch };
    }
  }

  return { kind: 'home' };
}

export function routeToPath(route: AppRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'discover':
      return '/discover';
    case 'read':
      return route.chapter
        ? route.verse
          ? `/bhagavad-gita/chapter-${route.chapter}/verse-${route.verse}`
          : `/bhagavad-gita/chapter-${route.chapter}`
        : '/read';
    case 'daily':
      return '/daily';
    case 'ask':
      return '/ask-krishna';
    case 'profile':
      return '/profile';
    case 'gita-guide':
      return '/bhagavad-gita';
    case 'chapters':
      return '/bhagavad-gita/chapters';
    case 'chapter-seo':
      return `/bhagavad-gita/chapter-${route.chapterNumber}`;
    case 'verse-seo':
      return `/bhagavad-gita/chapter-${route.chapterNumber}/verse-${route.verseNumber}`;
    case 'verses-hub':
      return route.query ? `/verses?q=${encodeURIComponent(route.query)}` : '/verses';
    case 'verse-of-day':
      return '/verse-of-the-day';
    case 'lang-hub':
      return route.language === 'hi' ? '/bhagavad-gita-in-hindi' : '/bhagavad-gita-in-english';
    case 'about':
      return '/about';
  }
}

export function navigateTo(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname + window.location.search === path) return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}
