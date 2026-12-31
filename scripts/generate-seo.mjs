// scripts/generate-seo.mjs
// Generates valid dist/robots.txt, dist/sitemap.xml (730+ indexable URLs),
// AND genuine crawlable static HTML pages with per-chapter / per-verse OG tags,
// canonical URLs, JSON-LD, and <noscript> content — zero compute cost on Amplify CDN!
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://gitascroll.amplify.app';
const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const corpusPath = path.join(rootDir, 'src', 'data', 'bhagwadgitaCorpus.json');
const indexTemplatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(distDir) || !fs.existsSync(indexTemplatePath)) {
  throw new Error('dist/index.html missing — run vite build first.');
}

const rawCorpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
const baseHtml = fs.readFileSync(indexTemplatePath, 'utf8');
const today = new Date().toISOString().slice(0, 10);

function escAttr(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function writeSeoHtml(routePath, { title, description, canonical, ogType = 'article', bodyHtml = '', jsonLd }) {
  const fullUrl = `${SITE_URL}${canonical}`;
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escAttr(description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${escAttr(fullUrl)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escAttr(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escAttr(description)}" />`)
    .replace(/<meta property="og:type" content="[^"]*"\s*\/>/, `<meta property="og:type" content="${escAttr(ogType)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${escAttr(fullUrl)}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escAttr(title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escAttr(description)}" />`);

  if (jsonLd) {
    html = html.replace(
      /<script type="application\/ld\+json" id="gitascroll-static-ld">[\s\S]*?<\/script>/,
      `<script type="application/ld+json" id="gitascroll-static-ld">${JSON.stringify(jsonLd)}</script>`,
    );
  }
  if (bodyHtml) {
    html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript>${bodyHtml}</noscript>`);
  }

  const outDir = path.join(distDir, routePath.replace(/^\/+/, ''));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

// 1. Static hub pages
const staticUrls = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/bhagavad-gita', changefreq: 'weekly', priority: '0.95', title: 'What is the Bhagavad Gita? Complete Guide | GitaScroll', desc: 'Learn what the Bhagavad Gita is, how many verses it contains, its teaching on Karma Yoga, and how to apply it daily.' },
  { loc: '/bhagavad-gita/chapters', changefreq: 'weekly', priority: '0.9', title: 'All 18 Chapters of the Bhagavad Gita | GitaScroll', desc: 'Browse all 18 chapters and 701 verses of the Bhagavad Gita in Sanskrit, Hindi, and English.' },
  { loc: '/verses', changefreq: 'weekly', priority: '0.9', title: 'Search Bhagavad Gita Verses by Theme | GitaScroll', desc: 'Find Bhagavad Gita verses on overthinking, karma, attachment, failure, peace, and purpose.' },
  { loc: '/verse-of-the-day', changefreq: 'daily', priority: '0.9', title: 'Bhagavad Gita Verse of the Day | GitaScroll', desc: 'Read today’s Bhagavad Gita verse with Sanskrit, Hindi, English, reflection, and shareable wisdom card.' },
  { loc: '/bhagavad-gita-in-english', changefreq: 'weekly', priority: '0.85', title: 'Bhagavad Gita in English — All 18 Chapters | GitaScroll', desc: 'Read all 18 chapters and 701 verses of the Bhagavad Gita in clear modern English.' },
  { loc: '/bhagavad-gita-in-hindi', changefreq: 'weekly', priority: '0.85', title: 'श्रीमद्भगवद्गीता हिंदी में — सभी 18 अध्याय | GitaScroll', desc: 'सभी 18 अध्याय और 701 श्लोक मूल संस्कृत, सरल हिंदी अनुवाद और व्याख्या के साथ पढ़ें।' },
  { loc: '/ask-krishna', changefreq: 'weekly', priority: '0.9', title: 'Ask Krishna AI — Bhagavad Gita Guidance | GitaScroll', desc: 'Ask life questions and explore answers inspired by authentic Bhagavad Gita verses.' },
  { loc: '/discover', changefreq: 'daily', priority: '0.85' },
  { loc: '/daily', changefreq: 'daily', priority: '0.8' },
  { loc: '/about', changefreq: 'monthly', priority: '0.6', title: 'About GitaScroll — Sources & Philosophy', desc: 'Learn about GitaScroll’s verified scripture sources, design philosophy, and AI principles.' },
];

for (const u of staticUrls) {
  if (u.loc !== '/' && u.title) {
    writeSeoHtml(u.loc, {
      title: u.title,
      description: u.desc,
      canonical: u.loc,
      ogType: 'website',
    });
  }
}

// 2. Chapter SEO HTML pages (18 chapters)
const chapterUrls = [];
for (let ch = 1; ch <= 18; ch++) {
  const chVerses = rawCorpus.filter((v) => v.chapterNumber === ch);
  const loc = `/bhagavad-gita/chapter-${ch}`;
  chapterUrls.push({ loc, changefreq: 'monthly', priority: '0.85' });
  const previewLinks = chVerses
    .slice(0, 12)
    .map((v) => `<li><a href="/bhagavad-gita/chapter-${ch}/verse-${v.verseNumber}">BG ${ch}.${v.verseNumber}: ${escAttr((v.enModern || '').slice(0, 90))}</a></li>`)
    .join('');
  writeSeoHtml(loc, {
    title: `Bhagavad Gita Chapter ${ch} — All ${chVerses.length} Verses | GitaScroll`,
    description: `Read all ${chVerses.length} verses of Bhagavad Gita Chapter ${ch} in Sanskrit, Hindi, and English with meanings and reflections.`,
    canonical: loc,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Chapters', item: `${SITE_URL}/bhagavad-gita/chapters` },
        { '@type': 'ListItem', position: 3, name: `Chapter ${ch}`, item: `${SITE_URL}${loc}` },
      ],
    },
    bodyHtml: `<main style="max-width:720px;margin:40px auto;padding:24px;font-family:Georgia,serif;"><h1>Bhagavad Gita Chapter ${ch} (${chVerses.length} Verses)</h1><ul>${previewLinks}</ul></main>`,
  });
}

// 3. Individual Verse SEO HTML pages (701 verses with exact OG tags & crawlable Sanskrit/EN/HI!)
const verseUrls = rawCorpus.map((v) => {
  const loc = `/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`;
  const enShort = (v.enModern || '').slice(0, 145).replace(/\s+/g, ' ').trim();
  const title = `Bhagavad Gita ${v.chapterNumber}.${v.verseNumber} — Meaning & Reflection | GitaScroll`;
  const description = `BG ${v.chapterNumber}.${v.verseNumber}: ${enShort}`;
  writeSeoHtml(loc, {
    title,
    description,
    canonical: loc,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: `Chapter ${v.chapterNumber}`, item: `${SITE_URL}/bhagavad-gita/chapter-${v.chapterNumber}` },
            { '@type': 'ListItem', position: 3, name: `Verse ${v.verseNumber}`, item: `${SITE_URL}${loc}` },
          ],
        },
        {
          '@type': 'Article',
          headline: `Bhagavad Gita ${v.chapterNumber}.${v.verseNumber} Meaning & Reflection`,
          description,
          inLanguage: ['en', 'hi', 'sa'],
        },
      ],
    },
    bodyHtml: `<main style="max-width:720px;margin:40px auto;padding:24px;font-family:Georgia,serif;"><h1>Bhagavad Gita ${v.chapterNumber}.${v.verseNumber}</h1><p>${escAttr(v.sanskrit)}</p><p><em>${escAttr(v.transliteration)}</em></p><p>${escAttr(v.enModern)}</p><p>${escAttr(v.hiModern)}</p><p><a href="/bhagavad-gita/chapter-${v.chapterNumber}">Back to Chapter ${v.chapterNumber}</a></p></main>`,
  });
  return { loc, changefreq: 'yearly', priority: '0.7' };
});

const allUrls = [...staticUrls, ...chapterUrls, ...verseUrls];
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...allUrls.map(
    (u) =>
      `  <url>\n    <loc>${SITE_URL}${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
  ),
  '</urlset>',
  '',
].join('\n');

fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');

const robots = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /api/',
  'Disallow: /profile',
  '',
  `Sitemap: ${SITE_URL}/sitemap.xml`,
  '',
].join('\n');

fs.writeFileSync(path.join(distDir, 'robots.txt'), robots, 'utf8');
console.log(`Generated ${allUrls.length} sitemap URLs, robots.txt, and ${chapterUrls.length + verseUrls.length + 8} crawlable static HTML SEO pages in dist/`);
