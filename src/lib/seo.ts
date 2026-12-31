// src/lib/seo.ts
// Dynamic document head manager for unique titles, descriptions, canonicals,
// Open Graph, Twitter/X cards, and JSON-LD structured data per route.

export const SITE_URL = 'https://gitascroll.amplify.app';

export interface SeoMetaInput {
  title: string;
  description: string;
  canonicalPath: string;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applySeoMeta(meta: SeoMetaInput): void {
  if (typeof document === 'undefined') return;

  const fullUrl = meta.canonicalPath.startsWith('http')
    ? meta.canonicalPath
    : `${SITE_URL}${meta.canonicalPath.startsWith('/') ? '' : '/'}${meta.canonicalPath}`;

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertCanonical(fullUrl);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', fullUrl);
  upsertMeta('property', 'og:type', meta.type ?? 'website');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  const ldId = 'gitascroll-dynamic-ld';
  let script = document.getElementById(ldId) as HTMLScriptElement | null;
  if (meta.jsonLd) {
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    const payload = Array.isArray(meta.jsonLd)
      ? { '@context': 'https://schema.org', '@graph': meta.jsonLd }
      : { '@context': 'https://schema.org', ...meta.jsonLd };
    script.textContent = JSON.stringify(payload);
  } else if (script) {
    script.remove();
  }
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
