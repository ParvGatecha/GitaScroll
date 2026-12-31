// server.ts
import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import { z } from 'zod';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { ensureDbReady } from './src/db/index.ts';
import {
  checkAndIncrementAiUsageDb,
  createJournalDb,
  deleteJournalDb,
  deleteUserAccountDb,
  getAllChapters,
  getAllLearningJourneys,
  getAllTopics,
  getAllVerses,
  getOrCreateDailyVerse,
  getOrCreateProfile,
  getUserFullState,
  importValidatedVersesDb,
  recordVerseReadDb,
  saveAiExchangeDb,
  toggleBookmarkDb,
  toggleJourneyDayDb,
  toggleLikeDb,
  updateJournalDb,
  updateProfilePreferencesDb,
  upsertSubscriptionByFirebaseUidDb,
} from './src/db/repository.ts';
import {
  GeminiQuotaError,
  generateAskKrishnaReply,
  generateVerseSpeech,
  getLiveClient,
  isQuotaExhaustedError,
  streamVerseSpeech,
} from './src/lib/gemini.ts';
import { validateScriptureDataset } from './src/utils/scriptureImport.ts';
import { formatIsoDate } from './src/utils/readingStats.ts';
import {
  buildLiveKrishnaSystemInstruction,
  normalizeLiveCallLanguage,
  normalizeLiveCallVoice,
} from './src/utils/liveCallConfig.ts';
import { checkAskKrishnaTopicScope } from './src/utils/topicGuard.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let corpusVersesCache: { data: Awaited<ReturnType<typeof getAllVerses>>; expiresAt: number } | null =
  null;

async function getCachedCorpusVerses() {
  if (corpusVersesCache && Date.now() < corpusVersesCache.expiresAt) {
    return corpusVersesCache.data;
  }
  const data = await getAllVerses();
  corpusVersesCache = { data, expiresAt: Date.now() + 5 * 60_000 };
  return data;
}

const app = express();
app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '4mb',
    verify: (req, _res, buf) => {
      // Preserve exact raw request bytes for Razorpay webhook HMAC-SHA256 verification
      (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    },
  }),
);

// Sliding-window rate limiter & guest AI daily allowance tracker
const aiRateBuckets = new Map<string, number[]>();
const guestDailyUsage = new Map<string, { date: string; count: number }>();

function checkRateLimit(key: string, maxPerMin = 12): boolean {
  const now = Date.now();
  const recent = (aiRateBuckets.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= maxPerMin) {
    aiRateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  aiRateBuckets.set(key, recent);
  return true;
}

const SUBSCRIPTION_PLANS = [
  {
    id: 'monthly',
    productId: 'gitascroll_premium_monthly',
    nameEnglish: 'Monthly Seeker',
    nameHindi: 'मासिक साधक',
    priceInr: 99,
    periodLabel: '/ month',
    savingsLabel: '',
    features: [
      'Extended Ask Krishna conversations (50 / day)',
      'Guided Sanskrit & Hindi audio recitations',
      'All 5 themed learning journeys including 18-Day Gita',
      'Additional classical commentaries & parchment themes',
      'Unlimited private reflections & cloud sync',
    ],
  },
  {
    id: 'annual',
    productId: 'gitascroll_premium_annual',
    nameEnglish: 'Annual Devotee',
    nameHindi: 'वार्षिक साधक',
    priceInr: 599,
    periodLabel: '/ year',
    savingsLabel: 'Save 50%',
    popular: true,
    features: [
      'Everything in Monthly Seeker',
      'Only ₹50/month billed annually',
      'Priority access to new commentaries & recitations',
      'Offline-ready chapter collections',
    ],
  },
  {
    id: 'lifetime',
    productId: 'gitascroll_premium_lifetime',
    nameEnglish: 'Lifetime Patron',
    nameHindi: 'आजीवन सदस्यता',
    priceInr: 1499,
    periodLabel: 'one-time',
    savingsLabel: 'Best long-term value',
    features: [
      'Permanent access to all GitaScroll Premium features',
      'Support open, verified Bhagavad Gita preservation',
      'All future journeys, audio voices & themes included',
    ],
  },
];

// --- PUBLIC SCRIPTURE ROUTES ---

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'GitaScroll',
    backend: process.env['AMPLIFY_BACKEND_BRANCH_ARN']
      ? 'amplify-gen3'
      : process.env['SQL_HOST']
        ? 'postgres'
        : 'offline-fallback',
    geminiConfigured: Boolean(process.env['GEMINI_API_KEY']),
  });
});

// Lazily connect to Amplify Gen 3 Managed Postgres (@aws-amplifygen3/db-js) before DB-backed API routes.
app.use('/api', async (req, res, next) => {
  if (
    req.path === '/health' ||
    req.path === '/subscriptions/plans' ||
    req.path === '/live-krishna/token'
  ) {
    return next();
  }
  try {
    await ensureDbReady();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(503).json({ error: 'Database temporarily unavailable. Please try again.' });
  }
});

// Ephemeral token endpoint so browsers can connect directly to Gemini Live API on Amplify Hosting
// (where server-side WebSocket upgrades are not supported) without exposing GEMINI_API_KEY.
app.post('/api/live-krishna/token', optionalAuth, async (req: AuthRequest, res) => {
  const clientKey = `live-token:${req.user?.uid ?? req.ip ?? 'guest'}`;
  if (!checkRateLimit(clientKey, 6)) {
    res.status(429).json({ error: 'Please wait a moment before starting another live call.' });
    return;
  }

  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    res.status(503).json({ error: 'Voice calling is not configured on the server.' });
    return;
  }

  try {
    const lang = normalizeLiveCallLanguage(
      typeof req.body?.lang === 'string' ? req.body.lang : undefined,
    );
    const voice = normalizeLiveCallVoice(
      typeof req.body?.voice === 'string' ? req.body.voice : undefined,
    );
    const verseRef = typeof req.body?.verse === 'string' ? req.body.verse.trim() : undefined;
    let verseContext:
      | Pick<Awaited<ReturnType<typeof getAllVerses>>[number], 'chapterNumber' | 'verseNumber' | 'sanskrit' | 'translations'>
      | undefined;
    if (verseRef && /^\d+:\d+$/.test(verseRef)) {
      const [chStr, vStr] = verseRef.split(':');
      const ch = Number.parseInt(chStr, 10);
      const vn = Number.parseInt(vStr, 10);
      try {
        await ensureDbReady();
        const allVerses = await getCachedCorpusVerses();
        verseContext = allVerses.find((v) => v.chapterNumber === ch && v.verseNumber === vn);
      } catch {
        // Proceed without DB verse context if DB is still waking up
      }
    }

    const systemInstruction = buildLiveKrishnaSystemInstruction({
      language: lang,
      verseContext,
    });

    const tokenClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1alpha' },
    });
    const now = Date.now();
    const authToken = await tokenClient.authTokens.create({
      config: {
        uses: 1,
        newSessionExpireTime: new Date(now + 2 * 60_000).toISOString(),
        expireTime: new Date(now + 15 * 60_000).toISOString(),
        liveConnectConstraints: {
          model: 'models/gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
          },
        },
      },
    });

    res.json({
      token: authToken.name,
      model: 'gemini-4-live',
      voice,
      lang,
    });
  } catch (error) {
    console.error('Live Krishna ephemeral token error:', error);
    res.status(500).json({ error: 'Could not start a direct live call session right now.' });
  }
});

let bootstrapCache: {
  date: string;
  json: Buffer;
  gzip: Buffer;
} | null = null;

app.get('/api/bootstrap', async (req, res) => {
  try {
    const today = formatIsoDate();
    if (!bootstrapCache || bootstrapCache.date !== today) {
      const [chapters, verses, topics, journeys, daily] = await Promise.all([
        getAllChapters(),
        getAllVerses(),
        getAllTopics(),
        getAllLearningJourneys(),
        getOrCreateDailyVerse(today),
      ]);
      const jsonStr = JSON.stringify({
        chapters,
        verses,
        topics,
        journeys,
        daily,
        plans: SUBSCRIPTION_PLANS,
      });
      const jsonBuf = Buffer.from(jsonStr, 'utf8');
      bootstrapCache = {
        date: today,
        json: jsonBuf,
        gzip: gzipSync(jsonBuf, { level: 6 }),
      };
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'private, max-age=300');
    const acceptEnc = String(req.headers['accept-encoding'] ?? '');
    if (acceptEnc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.send(bootstrapCache.gzip);
    } else {
      res.send(bootstrapCache.json);
    }
  } catch (error) {
    console.error('Bootstrap API error:', error);
    res.status(500).json({ error: 'Unable to load scripture library right now.' });
  }
});

app.get('/api/chapters', async (_req, res) => {
  try {
    const chapters = await getAllChapters();
    res.json({ chapters });
  } catch (error) {
    console.error('Chapters API error:', error);
    res.status(500).json({ error: 'Failed to load chapters.' });
  }
});

app.get('/api/chapters/:chapterNumber/verses', async (req, res) => {
  const ch = Number.parseInt(req.params.chapterNumber, 10);
  if (!Number.isInteger(ch) || ch < 1 || ch > 18) {
    res.status(400).json({ error: 'Chapter number must be between 1 and 18.' });
    return;
  }
  try {
    const verses = await getAllVerses(ch);
    res.json({ verses });
  } catch (error) {
    console.error('Chapter verses API error:', error);
    res.status(500).json({ error: 'Failed to load chapter verses.' });
  }
});

app.get('/api/daily', async (_req, res) => {
  try {
    const daily = await getOrCreateDailyVerse(formatIsoDate());
    res.json({ daily });
  } catch (error) {
    console.error('Daily verse API error:', error);
    res.status(500).json({ error: 'Failed to load daily verse.' });
  }
});

app.get('/api/subscriptions/plans', (_req, res) => {
  const razorpayKeyId = (process.env['RAZORPAY_KEY_ID'] || '').trim();
  const razorpaySecret = (process.env['RAZORPAY_KEY_SECRET'] || '').trim();
  const configured = Boolean(razorpayKeyId && razorpaySecret);
  const mode: 'test' | 'live' | 'unconfigured' = !configured
    ? 'unconfigured'
    : razorpayKeyId.startsWith('rzp_live_')
      ? 'live'
      : 'test';
  res.json({
    currency: 'INR',
    provider: 'razorpay',
    razorpayConfigured: configured,
    razorpayKeyId: razorpayKeyId || null,
    checkout: {
      provider: 'razorpay',
      ready: configured,
      mode,
    },
    revenueCatConfigured: Boolean(process.env['REVENUECAT_SECRET_KEY']),
    plans: SUBSCRIPTION_PLANS,
  });
});

// --- AUTHENTICATED USER PROFILE & SYNC ROUTES ---

app.get('/api/user/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const state = await getUserFullState(profile.id);
    res.json(state);
  } catch (error) {
    console.error('User state API error:', error);
    res.status(500).json({ error: 'Failed to synchronize your library.' });
  }
});

const preferencesSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  appLanguage: z.enum(['en', 'hi']).optional(),
  displayLanguages: z.array(z.enum(['sa', 'hi', 'en'])).min(1).optional(),
  interests: z.array(z.string().max(40)).max(12).optional(),
  theme: z.enum(['dark', 'light', 'parchment']).optional(),
  fontSize: z.number().int().min(14).max(28).optional(),
  dailyGoal: z.number().int().min(1).max(50).optional(),
  onboardingCompleted: z.boolean().optional(),
  notifications: z
    .object({
      enabled: z.boolean(),
      reminderTime: z.string().regex(/^\d{2}:\d{2}$/),
      timezone: z.string().min(2).max(80),
      dailyVerseAlert: z.boolean(),
      journeyAlert: z.boolean(),
    })
    .optional(),
});

app.patch('/api/user/preferences', requireAuth, async (req: AuthRequest, res) => {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences payload.', details: parsed.error.flatten() });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await updateProfilePreferencesDb(profile.id, parsed.data);
    res.json({ ok: true });
  } catch (error) {
    console.error('Preferences update API error:', error);
    res.status(500).json({ error: 'Failed to save preferences.' });
  }
});

const verseActionSchema = z.object({
  chapterNumber: z.number().int().min(1).max(18),
  verseNumber: z.number().int().min(1).max(78),
  mode: z.string().max(30).optional(),
});

app.post('/api/bookmarks/toggle', requireAuth, async (req: AuthRequest, res) => {
  const parsed = verseActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chapter or verse reference.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const result = await toggleBookmarkDb(
      profile.id,
      parsed.data.chapterNumber,
      parsed.data.verseNumber,
    );
    res.json(result);
  } catch (error) {
    console.error('Bookmark API error:', error);
    res.status(500).json({ error: 'Failed to update bookmark.' });
  }
});

app.post('/api/likes/toggle', requireAuth, async (req: AuthRequest, res) => {
  const parsed = verseActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chapter or verse reference.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const result = await toggleLikeDb(
      profile.id,
      parsed.data.chapterNumber,
      parsed.data.verseNumber,
    );
    res.json(result);
  } catch (error) {
    console.error('Like API error:', error);
    res.status(500).json({ error: 'Failed to update like.' });
  }
});

app.post('/api/progress/read', requireAuth, async (req: AuthRequest, res) => {
  const parsed = verseActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reading progress payload.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await recordVerseReadDb(
      profile.id,
      parsed.data.chapterNumber,
      parsed.data.verseNumber,
      parsed.data.mode ?? 'discover',
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Reading progress API error:', error);
    res.status(500).json({ error: 'Failed to save reading progress.' });
  }
});

const journalSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  content: z.string().trim().min(1, 'Reflection text is required').max(4000),
  mood: z.string().trim().min(1).max(40).default('Reflective'),
  verseRef: z.string().max(40).nullable().optional(),
});

app.post('/api/journals', requireAuth, async (req: AuthRequest, res) => {
  const parsed = journalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a title and reflection note.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const entry = await createJournalDb(profile.id, parsed.data);
    res.status(201).json({ entry });
  } catch (error) {
    console.error('Journal create API error:', error);
    res.status(500).json({ error: 'Failed to save journal entry.' });
  }
});

app.put('/api/journals/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    res.status(400).json({ error: 'Invalid journal entry identifier.' });
    return;
  }
  const parsed = journalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a title and reflection note.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const entry = await updateJournalDb(profile.id, id, parsed.data);
    if (!entry) {
      res.status(404).json({ error: 'Reflection not found.' });
      return;
    }
    res.json({ entry });
  } catch (error) {
    console.error('Journal update API error:', error);
    res.status(500).json({ error: 'Failed to update reflection.' });
  }
});

app.delete('/api/journals/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    res.status(400).json({ error: 'Invalid journal entry identifier.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await deleteJournalDb(profile.id, id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Journal delete API error:', error);
    res.status(500).json({ error: 'Failed to delete journal entry.' });
  }
});

const journeyToggleSchema = z.object({
  slug: z.string().min(2).max(80),
  day: z.number().int().min(1).max(30),
});

app.post('/api/journeys/toggle-day', requireAuth, async (req: AuthRequest, res) => {
  const parsed = journeyToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid learning journey day.' });
    return;
  }
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    const completedDays = await toggleJourneyDayDb(profile.id, parsed.data.slug, parsed.data.day);
    res.json({ completedDays });
  } catch (error) {
    console.error('Journey progress API error:', error);
    res.status(500).json({ error: 'Failed to update journey progress.' });
  }
});

app.delete('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await deleteUserAccountDb(profile.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Account deletion API error:', error);
    res.status(500).json({ error: 'Failed to delete account data.' });
  }
});

// --- RAZORPAY BILLING (ORDERS, SIGNATURE VERIFICATION & WEBHOOK) ---

function getRazorpayCredentials() {
  const keyId = (process.env['RAZORPAY_KEY_ID'] || '').trim();
  const keySecret = (process.env['RAZORPAY_KEY_SECRET'] || '').trim();
  if (!keyId || !keySecret) return null;
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  return { keyId, keySecret, authHeader };
}

function computePlanExpiryIso(planId: string): string | null {
  if (planId === 'lifetime') return null;
  const days = planId === 'annual' ? 365 : 30;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function timingSafeHexEqual(expectedHex: string, providedHex: string): boolean {
  const a = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  const b = Buffer.from(providedHex.toLowerCase(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

const processedWebhookEvents = new Set<string>();
function markWebhookEventSeen(eventId: string): boolean {
  if (!eventId) return false;
  if (processedWebhookEvents.has(eventId)) return true;
  if (processedWebhookEvents.size >= 1000) {
    const oldest = processedWebhookEvents.values().next().value;
    if (oldest) processedWebhookEvents.delete(oldest);
  }
  processedWebhookEvents.add(eventId);
  return false;
}

app.post('/api/payments/razorpay/create-order', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(`payments:orders:${req.user!.uid}`, 12)) {
    res.status(429).json({ error: 'Too many payment attempts. Please wait a minute and retry.' });
    return;
  }

  const creds = getRazorpayCredentials();
  if (!creds) {
    res.status(503).json({
      configured: false,
      error:
        'Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable live UPI & Card payments.',
    });
    return;
  }

  const planId = typeof req.body?.planId === 'string' ? req.body.planId : '';
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  if (!plan) {
    res.status(400).json({ error: 'Invalid subscription plan selected.' });
    return;
  }

  const amountPaise = Math.round(plan.priceInr * 100);
  const receipt = `gs_${plan.id}_${Date.now().toString(36)}`.slice(0, 40);

  try {
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: creds.authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          firebaseUid: req.user!.uid,
          planId: plan.id,
          productId: plan.productId,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    const data = (await rzpRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };
    if (!rzpRes.ok || !data.id) {
      console.error('Razorpay order creation failed:', data);
      res.status(502).json({
        configured: true,
        error: data.error?.description || 'Unable to create Razorpay order right now.',
      });
      return;
    }

    res.json({
      configured: true,
      keyId: creds.keyId,
      orderId: data.id,
      amount: data.amount ?? amountPaise,
      currency: data.currency ?? 'INR',
      plan: {
        id: plan.id,
        nameEnglish: plan.nameEnglish,
        priceInr: plan.priceInr,
        periodLabel: plan.periodLabel,
      },
    });
  } catch (error) {
    console.error('Razorpay create-order error:', error);
    res.status(500).json({ configured: true, error: 'Payment initialization failed.' });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(`payments:verify:${req.user!.uid}`, 20)) {
    res.status(429).json({ active: false, error: 'Too many verification requests. Please wait a moment.' });
    return;
  }

  const creds = getRazorpayCredentials();
  if (!creds) {
    res.status(503).json({ configured: false, active: false, error: 'Razorpay is not configured.' });
    return;
  }

  const orderId = typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id.trim() : '';
  const paymentId = typeof req.body?.razorpay_payment_id === 'string' ? req.body.razorpay_payment_id.trim() : '';
  const signature = typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature.trim() : '';
  const planId = typeof req.body?.planId === 'string' ? req.body.planId : '';

  if (!orderId || !paymentId || !signature) {
    res.status(400).json({ active: false, error: 'Missing Razorpay payment confirmation fields.' });
    return;
  }

  const expectedSig = crypto
    .createHmac('sha256', creds.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  if (!timingSafeHexEqual(expectedSig, signature)) {
    res.status(400).json({ active: false, error: 'Payment signature verification failed.' });
    return;
  }

  try {
    // Double-check authoritative payment & order details with Razorpay REST API
    const payRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: creds.authHeader },
      signal: AbortSignal.timeout(10000),
    });
    if (!payRes.ok) {
      res.status(502).json({ active: false, error: 'Unable to confirm payment with Razorpay.' });
      return;
    }

    const payment = (await payRes.json()) as {
      order_id?: string;
      status?: string;
      amount?: number;
      currency?: string;
      notes?: Record<string, string>;
    };

    const resolvedPlanId = payment.notes?.['planId'] || planId;
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === resolvedPlanId);
    const expectedPaise = plan ? Math.round(plan.priceInr * 100) : 0;

    if (
      !plan ||
      payment.order_id !== orderId ||
      payment.currency !== 'INR' ||
      payment.amount !== expectedPaise ||
      (payment.status !== 'captured' && payment.status !== 'authorized')
    ) {
      res.status(400).json({ active: false, error: 'Payment amount or status did not match plan.' });
      return;
    }

    if (payment.notes?.['firebaseUid'] && payment.notes['firebaseUid'] !== req.user!.uid) {
      res.status(403).json({ active: false, error: 'Payment does not belong to this account.' });
      return;
    }

    const expiresAt = computePlanExpiryIso(plan.id);
    await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await upsertSubscriptionByFirebaseUidDb(req.user!.uid, {
      active: true,
      entitlementId: plan.productId,
      expiresAt,
      provider: 'razorpay',
    });

    res.json({
      configured: true,
      active: true,
      provider: 'razorpay',
      planId: plan.id,
      expiresAt,
    });
  } catch (error) {
    console.error('Razorpay verify error:', error);
    res.status(500).json({ active: false, error: 'Failed to verify payment.' });
  }
});

// Record cancelled/failed checkout attempts (ported from ERA pattern)
app.post('/api/payments/razorpay/fail', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(`payments:fail:${req.user!.uid}`, 20)) {
    res.status(429).json({ updated: false });
    return;
  }
  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.slice(0, 80) : '';
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 300) : 'Cancelled at checkout';
  if (orderId) {
    console.info(`Razorpay checkout incomplete: uid=${req.user!.uid} order=${orderId} reason=${reason}`);
  }
  res.json({ updated: Boolean(orderId) });
});

// Razorpay webhook: set URL to https://gitascroll.amplify.app/api/webhooks/razorpay
// and Secret to RAZORPAY_WEBHOOK_SECRET in Razorpay Dashboard → Settings → Webhooks.
app.post('/api/webhooks/razorpay', async (req, res) => {
  const webhookSecret = (
    process.env['RAZORPAY_WEBHOOK_SECRET'] ||
    process.env['PAYMENT_WEBHOOK_SECRET'] ||
    ''
  ).trim();
  if (!webhookSecret) {
    res.status(503).json({ error: 'Razorpay webhook is not configured.' });
    return;
  }

  const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
  const providedSig = String(req.headers['x-razorpay-signature'] || '');
  if (!rawBody || !providedSig) {
    res.status(401).json({ error: 'Missing Razorpay webhook signature.' });
    return;
  }

  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  if (!timingSafeHexEqual(expectedSig, providedSig)) {
    res.status(401).json({ error: 'Invalid Razorpay webhook signature.' });
    return;
  }

  const eventType = String(req.body?.event || '');
  const paymentEntity = req.body?.payload?.payment?.entity as
    | { notes?: Record<string, string>; id?: string; error_description?: string }
    | undefined;
  const orderEntity = req.body?.payload?.order?.entity as
    | { notes?: Record<string, string>; id?: string }
    | undefined;

  const eventId = String(req.headers['x-razorpay-event-id'] || '');
  const dedupKey = eventId || `${eventType}:${orderEntity?.id || 'no-order'}:${paymentEntity?.id || 'no-pay'}`;
  if (markWebhookEventSeen(dedupKey)) {
    res.status(200).json({ received: true, duplicateIgnored: true });
    return;
  }

  const notes = paymentEntity?.notes || orderEntity?.notes || {};
  const firebaseUid = notes['firebaseUid'];
  const planId = notes['planId'];
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);

  if (!firebaseUid) {
    res.status(200).json({ ignored: true });
    return;
  }

  if (eventType === 'payment.failed') {
    console.info(
      `Razorpay payment failed: uid=${firebaseUid} payment=${paymentEntity?.id || 'n/a'} reason=${paymentEntity?.error_description?.slice(0, 200) || 'unknown'}`,
    );
    res.status(200).json({ received: true, status: 'failed' });
    return;
  }

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (!plan) {
        res.status(200).json({ ignored: true, reason: 'unknown_plan' });
        return;
      }
      const sync = await upsertSubscriptionByFirebaseUidDb(firebaseUid, {
        active: true,
        entitlementId: plan.productId,
        expiresAt: computePlanExpiryIso(plan.id),
        provider: 'razorpay',
      });
      res.status(200).json({ ok: true, updated: sync.updated, active: true });
      return;
    }

    if (eventType === 'refund.processed' || eventType === 'subscription.cancelled' || eventType === 'subscription.halted') {
      const sync = await upsertSubscriptionByFirebaseUidDb(firebaseUid, {
        active: false,
        entitlementId: plan?.productId ?? 'gitascroll_premium',
        expiresAt: new Date().toISOString(),
        provider: 'razorpay',
      });
      res.status(200).json({ ok: true, updated: sync.updated, active: false });
      return;
    }

    res.status(200).json({ ignored: true, event: eventType });
  } catch (error) {
    console.error('Razorpay webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

// --- SUBSCRIPTION SERVER-SIDE ENTITLEMENT VALIDATION (REVENUECAT) ---

const REVENUECAT_ENTITLEMENT_ID = (process.env['REVENUECAT_ENTITLEMENT_ID'] || 'premium').trim();

async function fetchRevenueCatEntitlement(firebaseUid: string, apiKey: string) {
  const uid = encodeURIComponent(firebaseUid);
  const rcRes = await fetch(`https://api.revenuecat.com/v1/subscribers/${uid}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!rcRes.ok) {
    return { ok: false as const, status: rcRes.status };
  }
  const payload = (await rcRes.json()) as {
    subscriber?: { entitlements?: Record<string, { expires_date?: string | null }> };
  };
  const ent = payload.subscriber?.entitlements?.[REVENUECAT_ENTITLEMENT_ID];
  const expiresAt = ent?.expires_date ?? null;
  const active = Boolean(ent && (!expiresAt || new Date(expiresAt) > new Date()));
  return { ok: true as const, active, entitlementId: REVENUECAT_ENTITLEMENT_ID, expiresAt };
}

function timingSafeBearerMatch(headerValue: string | undefined, expectedSecret: string): boolean {
  if (!headerValue) return false;
  const provided = headerValue.startsWith('Bearer ')
    ? headerValue.slice('Bearer '.length).trim()
    : headerValue.trim();
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

app.post('/api/subscriptions/verify', requireAuth, async (req: AuthRequest, res) => {
  const revenueCatKey = process.env['REVENUECAT_SECRET_KEY'];
  if (!revenueCatKey) {
    res.status(503).json({
      configured: false,
      active: false,
      error:
        'Native store billing via RevenueCat is not connected yet. Configure REVENUECAT_SECRET_KEY and store products to enable live purchases.',
    });
    return;
  }

  try {
    const result = await fetchRevenueCatEntitlement(req.user!.uid, revenueCatKey);
    if (!result.ok) {
      res.status(502).json({
        configured: true,
        active: false,
        error: 'Unable to verify RevenueCat entitlement.',
      });
      return;
    }

    // Ensure profile exists, then persist the verified entitlement in Postgres
    await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );
    await upsertSubscriptionByFirebaseUidDb(req.user!.uid, {
      active: result.active,
      entitlementId: result.entitlementId,
      expiresAt: result.expiresAt,
    });

    res.json({
      configured: true,
      active: result.active,
      entitlementId: result.entitlementId,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    console.error('RevenueCat entitlement check failed:', error);
    res.status(500).json({ configured: true, active: false, error: 'Subscription check failed.' });
  }
});

// RevenueCat webhook: configure URL https://gitascroll.amplify.app/api/webhooks/revenuecat
// and Authorization header "Bearer <REVENUECAT_WEBHOOK_AUTH>" in the RevenueCat Dashboard.
app.post('/api/webhooks/revenuecat', async (req, res) => {
  const webhookAuth = process.env['REVENUECAT_WEBHOOK_AUTH'];
  const revenueCatKey = process.env['REVENUECAT_SECRET_KEY'];
  if (!webhookAuth || !revenueCatKey) {
    res.status(503).json({ error: 'RevenueCat webhook is not configured.' });
    return;
  }
  if (!timingSafeBearerMatch(req.headers.authorization, webhookAuth)) {
    res.status(401).json({ error: 'Unauthorized webhook request.' });
    return;
  }

  const event = req.body?.event as
    | { app_user_id?: string; original_app_user_id?: string; type?: string }
    | undefined;
  const appUserId = event?.app_user_id || event?.original_app_user_id;
  if (!appUserId || typeof appUserId !== 'string' || appUserId.startsWith('$RCAnonymousID:')) {
    res.status(200).json({ ignored: true });
    return;
  }

  try {
    // Re-fetch authoritative state from RevenueCat REST API rather than trusting raw event payload
    const result = await fetchRevenueCatEntitlement(appUserId, revenueCatKey);
    if (!result.ok) {
      res.status(502).json({ error: 'Failed to sync subscriber from RevenueCat.' });
      return;
    }
    const sync = await upsertSubscriptionByFirebaseUidDb(appUserId, {
      active: result.active,
      entitlementId: result.entitlementId,
      expiresAt: result.expiresAt,
    });
    res.status(200).json({
      ok: true,
      updated: sync.updated,
      active: result.active,
      entitlementId: result.entitlementId,
    });
  } catch (error) {
    console.error('RevenueCat webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

// --- ASK KRISHNA AI COMPANION (GEMINI + RAG + CITATION GROUNDING) ---

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please write a question').max(1200),
  preferredLanguage: z.enum(['en', 'hi']).optional(),
  conversationId: z.string().uuid().optional(),
  verseRef: z
    .object({
      chapterNumber: z.number().int().min(1).max(18),
      verseNumber: z.number().int().min(1).max(78),
    })
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(3000),
      }),
    )
    .max(12)
    .optional(),
});

app.post('/api/ask-krishna', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a clear question (2–1200 characters).' });
    return;
  }

  const rateKey = req.user?.uid ?? req.ip ?? 'guest';
  if (!checkRateLimit(rateKey, 12)) {
    res.status(429).json({
      error: 'You are sending messages too quickly. Please pause for a calm breath and try again in a moment.',
    });
    return;
  }

  try {
    let profileId: string | null = null;
    let usageInfo = { used: 0, limit: 3, isPremium: false };
    const today = formatIsoDate();
    const guestKey = req.ip ?? 'guest-local';

    if (req.user) {
      const profile = await getOrCreateProfile(
        req.user.uid,
        req.user.email ?? `${req.user.uid}@gitascroll.local`,
        req.user.name,
      );
      profileId = profile.id;
    } else {
      const entry = guestDailyUsage.get(guestKey);
      const count = entry && entry.date === today ? entry.count : 0;
      if (count >= 3) {
        res.status(429).json({
          limitReached: true,
          used: count,
          limit: 3,
          error:
            'You have used your 3 free daily guest questions. Sign in to sync your journey or return tomorrow.',
        });
        return;
      }
      usageInfo = { used: count, limit: 3, isPremium: false };
    }

    // Deterministic Bhagavad Gita-only guardrail (blocks coding/homework/off-topic requests before hitting Gemini)
    const scopeCheck = checkAskKrishnaTopicScope(
      parsed.data.question,
      parsed.data.preferredLanguage ?? 'en',
    );
    if (!scopeCheck.allowed && scopeCheck.refusalMessage) {
      res.json({
        conversationId: parsed.data.conversationId,
        answer: scopeCheck.refusalMessage,
        citedVerses: [],
        language: parsed.data.preferredLanguage ?? 'en',
        offTopicBlocked: true,
        usage: usageInfo,
      });
      return;
    }

    const corpus = await getCachedCorpusVerses();
    const verseContext = parsed.data.verseRef
      ? corpus.find(
          (v) =>
            v.chapterNumber === parsed.data.verseRef!.chapterNumber &&
            v.verseNumber === parsed.data.verseRef!.verseNumber,
        ) ?? null
      : null;

    if (profileId) {
      const allowance = await checkAndIncrementAiUsageDb(profileId);
      if (!allowance.allowed) {
        res.status(429).json({
          limitReached: true,
          used: allowance.used,
          limit: allowance.limit,
          error:
            'You have used your 3 free daily Ask Krishna questions. Return tomorrow or explore GitaScroll Premium for extended conversations.',
        });
        return;
      }
      usageInfo = { used: allowance.used, limit: allowance.limit, isPremium: allowance.isPremium };
    }

    const reply = await generateAskKrishnaReply({
      question: parsed.data.question,
      preferredLanguage: parsed.data.preferredLanguage,
      history: parsed.data.history,
      verseContext,
      corpus,
    });

    if (!profileId) {
      const nextCount = usageInfo.used + 1;
      guestDailyUsage.set(guestKey, { date: today, count: nextCount });
      usageInfo = { used: nextCount, limit: 3, isPremium: false };
    }

    let conversationId = parsed.data.conversationId;
    if (profileId) {
      conversationId = await saveAiExchangeDb(
        profileId,
        conversationId,
        parsed.data.question,
        reply.answer,
        reply.citedVerses,
        reply.language,
      );
    }

    res.json({
      conversationId,
      answer: reply.answer,
      citedVerses: reply.citedVerses,
      language: reply.language,
      usage: usageInfo,
    });
  } catch (error) {
    if (error instanceof GeminiQuotaError || isQuotaExhaustedError(error)) {
      console.warn('Ask Krishna quota exhausted on free tier.');
      res.status(429).json({
        code: 'QUOTA_EXHAUSTED',
        error:
          error instanceof GeminiQuotaError
            ? error.message
            : 'Free-tier Ask Krishna quota reached. Add a billing-enabled Gemini API key in Settings > Secrets for higher limits, or try again later.',
      });
      return;
    }
    console.error('Ask Krishna API error:', error);
    const rawMsg = error instanceof Error ? error.message : 'Unable to reach Ask Krishna right now.';
    const errStatus = (error as { status?: number })?.status;
    const isUnavailable =
      errStatus === 503 ||
      rawMsg.includes('API_KEY') ||
      rawMsg.includes('GEMINI_API_KEY') ||
      rawMsg.includes('503') ||
      rawMsg.includes('UNAVAILABLE');
    res.status(isUnavailable ? 503 : 500).json({
      error: rawMsg.includes('GEMINI_API_KEY')
        ? 'Ask Krishna requires a configured Gemini API key on the server.'
        : 'Ask Krishna is temporarily busy. Please tap Retry in a moment.',
    });
  }
});

// --- NATURAL NEURAL AUDIO RECITATION (GEMINI 3.8 TTS) ---

const ttsSegmentSchema = z.object({
  text: z.string().trim().min(1).max(900),
  delivery: z.enum(['chant', 'speak']),
  language: z.enum(['sa', 'hi', 'en']),
});

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(1600),
  audioLanguage: z.enum(['sa', 'hi', 'en', 'sa-en', 'sa-hi']).default('sa-en'),
  voiceName: z.enum(['Kore', 'Charon', 'Zephyr', 'Puck']).default('Kore'),
  verseKey: z.string().max(32).optional(),
  segments: z.array(ttsSegmentSchema).max(8).optional(),
});

app.post('/api/tts', async (req, res) => {
  const parsed = ttsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audio recitation request.' });
    return;
  }

  const ip = req.ip || 'guest';
  if (!checkRateLimit(`tts:${ip}`, 60)) {
    res.status(429).json({ error: 'Please wait a moment before starting another recitation.' });
    return;
  }

  try {
    const wavBuffer = await generateVerseSpeech({
      text: parsed.data.text,
      audioLanguage: parsed.data.audioLanguage,
      voiceName: parsed.data.voiceName,
      cacheKey: parsed.data.verseKey,
      segments: parsed.data.segments,
    });

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wavBuffer.length));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(wavBuffer);
  } catch (error) {
    if (error instanceof GeminiQuotaError || isQuotaExhaustedError(error)) {
      console.warn('Gemini TTS quota exhausted on free tier.');
      res.status(429).json({
        code: 'QUOTA_EXHAUSTED',
        retryAfterSeconds: error instanceof GeminiQuotaError ? error.retryAfterSeconds : undefined,
        error:
          error instanceof GeminiQuotaError
            ? error.message
            : 'Daily free-tier natural voice quota reached. Add a billing-enabled Gemini API key in Settings > Secrets for unlimited recitations.',
      });
      return;
    }
    const rawMsg = error instanceof Error ? error.message : 'Unable to generate recitation audio.';
    const isTimeout = rawMsg.includes('timed out') || (error as { name?: string })?.name === 'AbortError';
    if (isTimeout) {
      console.warn(`Gemini TTS request timed out: ${rawMsg}`);
      res.status(504).json({
        code: 'TTS_TIMEOUT',
        error: 'Natural voice recitation took too long to respond. Please try again in a moment.',
      });
      return;
    }
    console.error('Gemini TTS API error:', error);
    const errStatus = (error as { status?: number })?.status;
    const isUnavailable =
      errStatus === 503 ||
      rawMsg.includes('GEMINI_API_KEY') ||
      rawMsg.includes('503') ||
      rawMsg.includes('UNAVAILABLE');
    res.status(isUnavailable ? 503 : 500).json({
      error: rawMsg.includes('GEMINI_API_KEY')
        ? 'Natural voice recitation requires a configured Gemini API key on the server.'
        : 'Natural voice recitation is temporarily busy. Please try again in a moment.',
    });
  }
});

app.post('/api/tts/stream', async (req, res) => {
  const parsed = ttsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audio stream request.' });
    return;
  }

  const ip = req.ip || 'guest';
  if (!checkRateLimit(`tts:${ip}`, 60)) {
    res.status(429).json({ error: 'Please wait a moment before starting another recitation.' });
    return;
  }

  let headersSent = false;
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  try {
    for await (const pcmChunk of streamVerseSpeech({
      text: parsed.data.text,
      audioLanguage: parsed.data.audioLanguage,
      voiceName: parsed.data.voiceName,
      cacheKey: parsed.data.verseKey,
      segments: parsed.data.segments,
    })) {
      if (clientClosed) break;
      if (!headersSent) {
        res.setHeader('Content-Type', 'audio/pcm');
        res.setHeader('X-Audio-Sample-Rate', '24000');
        res.setHeader('X-Audio-Channels', '1');
        res.setHeader('X-Audio-Bit-Depth', '16');
        res.setHeader('Cache-Control', 'no-store');
        res.flushHeaders();
        headersSent = true;
      }
      res.write(pcmChunk);
    }

    if (!headersSent && !clientClosed) {
      res.status(500).json({ error: 'Unable to stream recitation audio.' });
      return;
    }
    if (!clientClosed) {
      res.end();
    }
  } catch (error) {
    if (error instanceof GeminiQuotaError || isQuotaExhaustedError(error)) {
      console.warn('Gemini TTS stream quota exhausted on free tier.');
      if (!headersSent) {
        res.status(429).json({
          code: 'QUOTA_EXHAUSTED',
          retryAfterSeconds: error instanceof GeminiQuotaError ? error.retryAfterSeconds : undefined,
          error:
            error instanceof GeminiQuotaError
              ? error.message
              : 'Daily free-tier natural voice quota reached. Add a billing-enabled Gemini API key in Settings > Secrets for unlimited recitations.',
        });
      } else if (!clientClosed) {
        res.end();
      }
      return;
    }
    const rawMsg = error instanceof Error ? error.message : 'Unable to stream recitation audio.';
    const isTimeout = rawMsg.includes('timed out') || (error as { name?: string })?.name === 'AbortError';
    if (isTimeout) {
      console.warn(`Gemini TTS stream timed out: ${rawMsg}`);
      if (!headersSent) {
        res.status(504).json({
          code: 'TTS_TIMEOUT',
          error: 'Natural voice recitation took too long to respond. Please try again in a moment.',
        });
      } else if (!clientClosed) {
        res.end();
      }
      return;
    }
    console.error('Gemini TTS stream API error:', error);
    if (!headersSent) {
      const errStatus = (error as { status?: number })?.status;
      const isUnavailable =
        errStatus === 503 ||
        rawMsg.includes('GEMINI_API_KEY') ||
        rawMsg.includes('503') ||
        rawMsg.includes('UNAVAILABLE');
      res.status(isUnavailable ? 503 : 500).json({
        error: rawMsg.includes('GEMINI_API_KEY')
          ? 'Natural voice recitation requires a configured Gemini API key on the server.'
          : 'Natural voice recitation is temporarily busy. Please try again in a moment.',
      });
    } else if (!clientClosed) {
      res.end();
    }
  }
});

// --- PROTECTED CONTENT ADMINISTRATION & SCRIPTURE IMPORT PIPELINE ---

const importSchema = z.object({
  format: z.enum(['json', 'csv']),
  payload: z.string().min(5).max(3_500_000),
  dryRun: z.boolean().optional().default(true),
});

app.post('/api/admin/import', requireAuth, async (req: AuthRequest, res) => {
  const parsed = importSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid import request payload.' });
    return;
  }

  try {
    const profile = await getOrCreateProfile(
      req.user!.uid,
      req.user!.email ?? `${req.user!.uid}@gitascroll.local`,
      req.user!.name,
    );

    if (profile.role !== 'admin') {
      res.status(403).json({
        error: 'Administrator privileges are required to import verified scripture datasets.',
      });
      return;
    }

    const validation = validateScriptureDataset(parsed.data.payload, parsed.data.format);
    if (parsed.data.dryRun || !validation.valid) {
      res.json({ dryRun: true, validation });
      return;
    }

    const { importedCount } = await importValidatedVersesDb(validation.parsedVerses);
    bootstrapCache = null;
    corpusVersesCache = null;
    res.json({
      dryRun: false,
      importedCount,
      validation,
    });
  } catch (error) {
    console.error('Admin import API error:', error);
    res.status(500).json({ error: 'Scripture import failed.' });
  }
});

// --- LIVE CALL WITH KRISHNA (GEMINI 4 LIVE API WEBSOCKET BRIDGE) ---

function attachLiveKrishnaWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '';
    if (!reqUrl.startsWith('/api/live-krishna')) {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', async (clientWs, request) => {
    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const parsedUrl = new URL(request.url || '/api/live-krishna', 'http://localhost');
    const language = normalizeLiveCallLanguage(parsedUrl.searchParams.get('lang'));
    const voiceName = normalizeLiveCallVoice(parsedUrl.searchParams.get('voice'));
    const verseParam = parsedUrl.searchParams.get('verse') || '';

    let verseContext: Awaited<ReturnType<typeof getAllVerses>>[number] | null = null;
    const verseMatch = verseParam.match(/^(\d{1,2})[:.](\d{1,2})$/);
    if (verseMatch) {
      try {
        const corpus = await getCachedCorpusVerses();
        const ch = Number(verseMatch[1]);
        const vs = Number(verseMatch[2]);
        verseContext =
          corpus.find((v) => v.chapterNumber === ch && v.verseNumber === vs) ?? null;
      } catch {
        // Optional context
      }
    }

    const systemInstruction = buildLiveKrishnaSystemInstruction({ language, verseContext });

    let liveSession: Awaited<ReturnType<ReturnType<typeof getLiveClient>['live']['connect']>> | null =
      null;
    let isClosing = false;

    const cleanup = () => {
      if (isClosing) return;
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    };

    try {
      const liveAi = getLiveClient();
      liveSession = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              sendJson({ inputTranscript: content.inputTranscription.text });
            }
            if (content.outputTranscription?.text) {
              sendJson({ outputTranscript: content.outputTranscription.text });
            }
            if (content.interrupted) {
              sendJson({ interrupted: true });
            }
            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson({ audio: part.inlineData.data });
              }
            }
            if (content.turnComplete) {
              sendJson({ turnComplete: true });
            }
          },
          onerror: (err: unknown) => {
            const msg =
              err instanceof Error ? err.message : 'Live call connection interrupted.';
            if (isQuotaExhaustedError(err)) {
              console.warn('Gemini Live quota exhausted.');
              sendJson({
                error:
                  'Live Call quota reached on the Free Tier. Add a billing-enabled Gemini API key in Settings > Secrets for higher limits.',
                code: 'QUOTA_EXHAUSTED',
              });
            } else {
              console.warn('Gemini Live session error:', msg);
              sendJson({ error: 'Live voice session encountered an interruption. Please reconnect.' });
            }
          },
          onclose: () => {
            sendJson({ closed: true });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      if (isClosing || clientWs.readyState !== WebSocket.OPEN) {
        cleanup();
        return;
      }

      sendJson({ ready: true, language, voice: voiceName });
    } catch (err) {
      if (isQuotaExhaustedError(err)) {
        console.warn('Gemini Live connect quota exhausted.');
        sendJson({
          error:
            'Live Call quota reached on the Free Tier. Add a billing-enabled Gemini API key in Settings > Secrets to continue.',
          code: 'QUOTA_EXHAUSTED',
        });
      } else {
        console.warn('Gemini Live connect error:', err instanceof Error ? err.message : err);
        sendJson({
          error: 'Unable to start Live Call right now. Please try again in a moment.',
        });
      }
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || isClosing) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
          updateLanguage?: string;
        };
        if (typeof msg.audio === 'string' && msg.audio.length > 0) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (typeof msg.text === 'string' && msg.text.trim().length > 0) {
          const textInput = msg.text.trim();
          const scopeCheck = checkAskKrishnaTopicScope(
            textInput,
            language === 'hi' ? 'hi' : 'en',
          );
          if (!scopeCheck.allowed) {
            liveSession.sendRealtimeInput({
              text: 'The caller asked an off-topic technical or general-assistant question (such as writing code or homework). Politely decline in 1–2 calm sentences in the active call language, explain that you only offer Bhagavad Gita wisdom and personal reflection, and invite a life or Gita question instead.',
            });
          } else {
            liveSession.sendRealtimeInput({
              text: textInput,
            });
          }
        } else if (typeof msg.updateLanguage === 'string') {
          const nextLang = normalizeLiveCallLanguage(msg.updateLanguage);
          const nextInstruction = buildLiveKrishnaSystemInstruction({
            language: nextLang,
            verseContext,
          });
          liveSession.sendContextUpdate({ systemInstruction: nextInstruction });
          sendJson({ languageUpdated: nextLang });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });
}

// --- VITE DEV MIDDLEWARE / PRODUCTION STATIC SERVING ---

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const host = process.env['HOST'] || '0.0.0.0';
  const isAmplifyRuntime = Boolean(
    process.env['AMPLIFY_APP_NAME'] || process.env['AMPLIFY_DEPLOYMENT_ID'],
  );
  const isProd = process.env['NODE_ENV'] === 'production' || isAmplifyRuntime;

  if (!isProd) {
    if (process.env['ENABLE_HMR'] !== 'true') {
      process.env['DISABLE_HMR'] = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env['ENABLE_HMR'] === 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (!isAmplifyRuntime) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  if (!isAmplifyRuntime) {
    attachLiveKrishnaWebSocket(server);
  }

  server.listen(port, host, () => {
    console.log(`GitaScroll server running on http://${host}:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GitaScroll server:', err);
  process.exit(1);
});
