// scripts/generate-seo.mjs
// Generates valid dist/robots.txt and dist/sitemap.xml (730+ indexable URLs:
// homepage, hubs, all 18 chapters, and all 701 verses) at build time.
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://gitascroll.amplify.app';
const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const corpusPath = path.join(rootDir, 'src', 'data', 'bhagwadgitaCorpus.json');

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

const rawCorpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
const today = new Date().toISOString().slice(0, 10);

const staticUrls = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/bhagavad-gita', changefreq: 'weekly', priority: '0.95' },
  { loc: '/bhagavad-gita/chapters', changefreq: 'weekly', priority: '0.9' },
  { loc: '/verses', changefreq: 'weekly', priority: '0.9' },
  { loc: '/verse-of-the-day', changefreq: 'daily', priority: '0.9' },
  { loc: '/bhagavad-gita-in-english', changefreq: 'weekly', priority: '0.85' },
  { loc: '/bhagavad-gita-in-hindi', changefreq: 'weekly', priority: '0.85' },
  { loc: '/ask-krishna', changefreq: 'weekly', priority: '0.9' },
  { loc: '/discover', changefreq: 'daily', priority: '0.85' },
  { loc: '/daily', changefreq: 'daily', priority: '0.8' },
  { loc: '/about', changefreq: 'monthly', priority: '0.6' },
];

const chapterUrls = Array.from({ length: 18 }, (_, i) => ({
  loc: `/bhagavad-gita/chapter-${i + 1}`,
  changefreq: 'monthly',
  priority: '0.85',
}));

const verseUrls = rawCorpus.map((v) => ({
  loc: `/bhagavad-gita/chapter-${v.chapterNumber}/verse-${v.verseNumber}`,
  changefreq: 'yearly',
  priority: '0.7',
}));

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
console.log(`Generated sitemap.xml (${allUrls.length} URLs) and robots.txt in dist/`);
