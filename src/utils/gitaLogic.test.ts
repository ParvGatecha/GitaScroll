// src/utils/gitaLogic.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_CHAPTER_VERSE_COUNTS,
  SEED_CHAPTERS,
  SEED_JOURNEYS,
  SEED_VERSES,
  computeCanonicalIndex,
} from '../data/gitaSeed.ts';
import { validateScriptureDataset } from './scriptureImport.ts';
import {
  detectQueryLanguage,
  retrieveRelevantVerses,
  validateAndGroundCitations,
} from './ragRetrieval.ts';
import {
  calculateChapterProgress,
  calculateReadingStreak,
  selectDailyVerse,
} from './readingStats.ts';
import type { VerseData } from '../types/gita.ts';

const corpusAsVerseData: VerseData[] = SEED_VERSES.map((v, idx) => ({
  id: `seed-${idx}`,
  chapterNumber: v.chapterNumber,
  verseNumber: v.verseNumber,
  canonicalIndex: computeCanonicalIndex(v.chapterNumber, v.verseNumber),
  sanskrit: v.sanskrit,
  transliteration: v.transliteration,
  speaker: v.speaker,
  artworkKey: v.artworkKey,
  reviewStatus: 'verified',
  sourceAttribution: v.sourceAttribution,
  translations: v.translations,
  explanations: v.explanations,
  topics: v.topics,
}));

test('Canonical Bhagavad Gita structure has 18 chapters summing to 701 verses (complete bhagwadgita.info recension)', () => {
  assert.equal(SEED_CHAPTERS.length, 18);
  const sum = Object.values(CANONICAL_CHAPTER_VERSE_COUNTS).reduce((acc, n) => acc + n, 0);
  assert.equal(sum, 701);
  const chapterSum = SEED_CHAPTERS.reduce((acc, ch) => acc + ch.verseCount, 0);
  assert.equal(chapterSum, 701);
  assert.equal(computeCanonicalIndex(2, 47), 47 + 47);
  assert.equal(computeCanonicalIndex(18, 78), 701);
});

test('Seed verses span all 18 chapters with verified Devanagari Sanskrit and translations', () => {
  const coveredChapters = new Set(SEED_VERSES.map((v) => v.chapterNumber));
  assert.equal(coveredChapters.size, 18);
  for (const v of SEED_VERSES) {
    assert.match(v.sanskrit, /[\u0900-\u097F]/);
    assert.ok(v.translations.some((t) => t.language === 'en'));
    assert.ok(v.translations.some((t) => t.language === 'hi'));
  }
  assert.equal(SEED_JOURNEYS.length, 5);
});

test('Scripture import validator accepts valid JSON and CSV and rejects invalid/duplicate records', () => {
  const validJson = JSON.stringify([
    {
      chapterNumber: 2,
      verseNumber: 47,
      sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।',
      transliteration: 'karmaṇy-evādhikāras te mā phaleṣu kadācana',
      englishTranslation: 'You have a right to action alone, never to its fruits.',
      hindiTranslation: 'तुम्हारा अधिकार केवल कर्म करने में है, फल में नहीं।',
      license: 'Public Domain',
    },
  ]);
  const resValid = validateScriptureDataset(validJson, 'json');
  assert.equal(resValid.valid, true);
  assert.equal(resValid.validRows, 1);

  const invalidCsv = [
    'chapter_number,verse_number,sanskrit,transliteration,english,hindi',
    '19,1,NoDevanagari,test,English text,Hindi without devanagari',
    '2,47,कर्मण्येवाधिकारस्ते,karma,Right to action,कर्म करने का अधिकार',
    '2,47,कर्मण्येवाधिकारस्ते,karma,Duplicate verse,दोहराया गया श्लोक',
  ].join('\n');
  const resInvalid = validateScriptureDataset(invalidCsv, 'csv');
  assert.equal(resInvalid.valid, false);
  assert.equal(resInvalid.duplicateCount, 1);
  assert.ok(resInvalid.issues.some((i) => i.field === 'chapterNumber'));
  assert.ok(resInvalid.issues.some((i) => i.field === 'sanskrit'));
  assert.ok(resInvalid.issues.some((i) => i.field === 'reference'));
});

test('RAG retrieval matches English & Hindi queries and blocks hallucinated citations', () => {
  assert.equal(detectQueryLanguage('मैं अपने करियर को लेकर चिंतित हूँ'), 'hi');
  assert.equal(detectQueryLanguage('I am worried about my career and results'), 'en');

  const careerVerses = retrieveRelevantVerses(
    'I work hard in my career but worry about results and failure',
    corpusAsVerseData,
    3,
  );
  assert.ok(careerVerses.some((v) => v.chapterNumber === 2 && v.verseNumber === 47));

  const grounded = validateAndGroundCitations(
    'Reflect on Bhagavad Gita 2.47 and also imagined verse 9.99.',
    careerVerses,
    corpusAsVerseData,
  );
  assert.equal(grounded.verifiedCitations.length, 1);
  assert.equal(grounded.verifiedCitations[0].chapterNumber, 2);
  assert.equal(grounded.verifiedCitations[0].verseNumber, 47);

  // Greeting/opening mode skips fallback verse attachment when no verse is mentioned
  const greetingGrounded = validateAndGroundCitations(
    'Aare, aa gaya tu! Bata, kya haal hai?',
    careerVerses,
    corpusAsVerseData,
    false,
  );
  assert.equal(greetingGrounded.verifiedCitations.length, 0);
});

test('Ask Krishna detects conversation mode and Hinglish script style for personal replies', async () => {
  const { detectConversationMode, detectQueryScriptStyle } = await import('./ragRetrieval.ts');

  assert.equal(detectConversationMode('Hi'), 'greeting');
  assert.equal(detectConversationMode('Radhe Radhe'), 'greeting');
  assert.equal(detectConversationMode('I have many questions'), 'opening');
  assert.equal(detectConversationMode('What to do in life I feel lost'), 'substantive');

  assert.equal(detectQueryScriptStyle('yaar bahut pareshan hoon aaj'), 'hinglish');
  assert.equal(detectQueryScriptStyle('मैं बहुत परेशान हूँ'), 'hi');
  assert.equal(detectQueryScriptStyle('I feel lost in life'), 'en');
});

test('Reading streak, chapter progress, and daily verse selection are deterministic', () => {
  const streak = calculateReadingStreak(['2026-12-12', '2026-12-13', '2026-12-14'], '2026-12-14');
  assert.equal(streak, 3);

  const brokenStreak = calculateReadingStreak(['2026-12-10', '2026-12-11'], '2026-12-14');
  assert.equal(brokenStreak, 0);

  const progress = calculateChapterProgress(2, 5, ['2:14', '2:47', '3:19']);
  assert.equal(progress.readCount, 2);
  assert.equal(progress.percentage, 40);

  const d1 = selectDailyVerse(corpusAsVerseData, '2026-12-14');
  const d2 = selectDailyVerse(corpusAsVerseData, '2026-12-14');
  assert.ok(d1);
  assert.equal(d1?.canonicalIndex, d2?.canonicalIndex);
});

test('Sequential feed strictly starts at Chapter 1 Verse 1 then 1.2..1.5 and restores saved state', async () => {
  const { sortVersesSequentially, resolveSavedVerseIndex } = await import('./readingStats.ts');
  const seq = sortVersesSequentially(corpusAsVerseData);

  assert.equal(seq[0].chapterNumber, 1);
  assert.equal(seq[0].verseNumber, 1);
  assert.equal(seq[1].chapterNumber, 1);
  assert.equal(seq[1].verseNumber, 2);
  assert.equal(seq[2].chapterNumber, 1);
  assert.equal(seq[2].verseNumber, 3);
  assert.equal(seq[3].chapterNumber, 1);
  assert.equal(seq[3].verseNumber, 4);
  assert.equal(seq[4].chapterNumber, 1);
  assert.equal(seq[4].verseNumber, 5);

  // Default with no saved state starts at 1.1 (index 0)
  assert.equal(resolveSavedVerseIndex(seq, null), 0);

  // Saved state at 1.2 restores exact index 1
  const idx12 = resolveSavedVerseIndex(seq, { chapterNumber: 1, verseNumber: 2 });
  assert.equal(idx12, 1);
  assert.equal(seq[idx12].chapterNumber, 1);
  assert.equal(seq[idx12].verseNumber, 2);

  // Saved state at 2.47 restores exact verse
  const idx247 = resolveSavedVerseIndex(seq, { chapterNumber: 2, verseNumber: 47 });
  assert.equal(seq[idx247].chapterNumber, 2);
  assert.equal(seq[idx247].verseNumber, 47);

  // Unknown saved reference safely falls back to 1.1 (index 0)
  assert.equal(resolveSavedVerseIndex(seq, { chapterNumber: 99, verseNumber: 99 }), 0);
});

test('Natural audio recitation scripts, line-by-line sung shloka segments & style prompts separate shloka chanting from spoken explanation', async () => {
  const {
    buildRecitationScript,
    buildRecitationSegments,
    parseRecitationSegments,
    splitSanskritChantLines,
    getSpeechStyleForLanguage,
    getSpeechStyleForSegment,
  } = await import('./audioScript.ts');
  const verse11 = corpusAsVerseData.find((v) => v.chapterNumber === 1 && v.verseNumber === 1)!;
  const verse247 = corpusAsVerseData.find((v) => v.chapterNumber === 2 && v.verseNumber === 47)!;

  const saScript = buildRecitationScript(verse247, 'sa');
  assert.match(saScript, /कर्मण्येवाधिकारस्ते/);
  assert.ok(!saScript.includes('You have a right'));

  const hiScript = buildRecitationScript(verse247, 'hi');
  assert.match(hiScript, /तुम्हारा अधिकार/);

  const enScript = buildRecitationScript(verse247, 'en');
  assert.match(enScript, /You have a right to perform your actions/);

  const saEnScript = buildRecitationScript(verse247, 'sa-en');
  assert.match(saEnScript, /कर्मण्येवाधिकारस्ते/);
  assert.match(saEnScript, /You have a right/);

  const saHiScript = buildRecitationScript(verse247, 'sa-hi');
  assert.match(saHiScript, /कर्मण्येवाधिकारस्ते/);
  assert.match(saHiScript, /तुम्हारा अधिकार/);

  // Verify line-by-line shloka splitting preserves proper danda punctuation
  const v11Lines = splitSanskritChantLines(verse11.sanskrit);
  assert.equal(v11Lines.length, 3);
  assert.ok(v11Lines[0].endsWith('।'));
  assert.ok(v11Lines[1].endsWith('।'));
  assert.ok(v11Lines[2].endsWith('॥'));

  // 2-line verse 2.47 in 'sa' mode produces 2 chant line segments
  const saSegs = buildRecitationSegments(verse247, 'sa');
  assert.equal(saSegs.length, 2);
  assert.deepEqual(
    saSegs.map((s) => `${s.delivery}:${s.language}`),
    ['chant:sa', 'chant:sa'],
  );

  const enSegs = buildRecitationSegments(verse247, 'en');
  assert.equal(enSegs.length, 1);
  assert.equal(enSegs[0].delivery, 'speak');
  assert.equal(enSegs[0].language, 'en');

  const hiSegs = buildRecitationSegments(verse247, 'hi');
  assert.equal(hiSegs.length, 1);
  assert.equal(hiSegs[0].delivery, 'speak');
  assert.equal(hiSegs[0].language, 'hi');

  // 3-line verse 1.1 in 'sa-en' produces 3 chant line segments + 1 spoken English explanation
  const v11SaEn = buildRecitationSegments(verse11, 'sa-en');
  assert.deepEqual(
    v11SaEn.map((s) => `${s.delivery}:${s.language}`),
    ['chant:sa', 'chant:sa', 'chant:sa', 'speak:en'],
  );

  // 2-line verse 2.47 in 'sa-hi' produces 2 chant line segments + 1 spoken Hindi explanation
  const saHiSegs = buildRecitationSegments(verse247, 'sa-hi');
  assert.deepEqual(
    saHiSegs.map((s) => `${s.delivery}:${s.language}`),
    ['chant:sa', 'chant:sa', 'speak:hi'],
  );

  // Fallback parser splits bilingual flat string on '...' and internal dandas into chant lines + speak
  const parsedBilingual = parseRecitationSegments(
    'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥ ... You have a right to action.',
    'sa-en',
  );
  assert.deepEqual(
    parsedBilingual.map((s) => `${s.delivery}:${s.language}`),
    ['chant:sa', 'chant:sa', 'speak:en'],
  );

  assert.match(getSpeechStyleForLanguage('sa'), /Sanskrit/i);
  assert.match(getSpeechStyleForLanguage('hi'), /Hindi/i);
  assert.match(getSpeechStyleForLanguage('en'), /English|natural human/i);
  assert.match(getSpeechStyleForSegment({ delivery: 'chant', language: 'sa' }), /melodically chanting|Anushtup/i);
  assert.match(getSpeechStyleForSegment({ delivery: 'speak', language: 'en' }), /no singing/i);
});

test('Full bhagwadgita.info corpus contains all 701 verses across 18 chapters in Sanskrit, Hindi, and English', async () => {
  const { getAllFullCorpusVerses } = await import('../data/fullCorpus.ts');
  const all = getAllFullCorpusVerses();
  assert.equal(all.length, 701);

  const byChapter = new Map<number, number>();
  const uniqueCanonical = new Set<number>();

  for (const v of all) {
    byChapter.set(v.chapterNumber, (byChapter.get(v.chapterNumber) ?? 0) + 1);
    uniqueCanonical.add(computeCanonicalIndex(v.chapterNumber, v.verseNumber));
    assert.match(v.sanskrit, /[\u0900-\u097F]/, `Missing Devanagari in ${v.chapterNumber}.${v.verseNumber}`);
    assert.ok(v.transliteration.length > 5, `Missing transliteration in ${v.chapterNumber}.${v.verseNumber}`);
    assert.ok(v.translations.some((t) => t.language === 'en' && t.text.length > 5));
    assert.ok(v.translations.some((t) => t.language === 'hi' && /[\u0900-\u097F]/.test(t.text)));
    assert.ok(v.explanations.some((e) => e.language === 'en' && e.meaning.length > 10));
    assert.ok(v.explanations.some((e) => e.language === 'hi' && /[\u0900-\u097F]/.test(e.meaning)));
  }

  assert.equal(byChapter.size, 18);
  assert.equal(uniqueCanonical.size, 701);
  for (let ch = 1; ch <= 18; ch++) {
    assert.equal(byChapter.get(ch), CANONICAL_CHAPTER_VERSE_COUNTS[ch], `Mismatch in chapter ${ch}`);
  }
});

test('Streaming PCM16 decoder handles odd-byte splits, WAV wrapper builds RIFF header, and auto-scroll advances cleanly', async () => {
  const { decodePcm16Chunk, wrapPcm16AsWav, getNextAutoScrollIndex } = await import('./audioStream.ts');

  // Construct 2 Int16 samples: 16384 (0.5) and -16384 (-0.5) => 4 bytes, split across 3 + 1 bytes
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setInt16(0, 16384, true);
  dv.setInt16(2, -16384, true);
  const fullBytes = new Uint8Array(buf);

  const part1 = decodePcm16Chunk(fullBytes.slice(0, 3), null);
  assert.equal(part1.samples.length, 1);
  assert.ok(Math.abs(part1.samples[0] - 0.5) < 0.001);
  assert.equal(part1.nextCarry?.length, 1);

  const part2 = decodePcm16Chunk(fullBytes.slice(3), part1.nextCarry);
  assert.equal(part2.samples.length, 1);
  assert.ok(Math.abs(part2.samples[0] - -0.5) < 0.001);
  assert.equal(part2.nextCarry, null);

  const wav = wrapPcm16AsWav(fullBytes);
  assert.equal(wav.byteLength, 48);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');

  assert.equal(getNextAutoScrollIndex(0, 701, true), 1);
  assert.equal(getNextAutoScrollIndex(0, 701, false), null);
  assert.equal(getNextAutoScrollIndex(700, 701, true), null);
});

test('Live Call config builds multilingual Krishna instructions and encodes/downsamples 16kHz PCM cleanly', async () => {
  const {
    LIVE_CALL_LANGUAGES,
    normalizeLiveCallLanguage,
    normalizeLiveCallVoice,
    buildLiveKrishnaSystemInstruction,
    encodeFloat32ToPcm16,
    downsampleFloat32,
  } = await import('./liveCallConfig.ts');

  assert.ok(LIVE_CALL_LANGUAGES.length >= 9);
  assert.equal(normalizeLiveCallLanguage('hi'), 'hi');
  assert.equal(normalizeLiveCallLanguage('ta'), 'ta');
  assert.equal(normalizeLiveCallLanguage('unknown'), 'en');
  assert.equal(normalizeLiveCallVoice('Zephyr'), 'Zephyr');
  assert.equal(normalizeLiveCallVoice('Invalid'), 'Kore');

  const verse247 = corpusAsVerseData.find((v) => v.chapterNumber === 2 && v.verseNumber === 47)!;
  const hiInstruction = buildLiveKrishnaSystemInstruction({ language: 'hi', verseContext: verse247 });
  assert.match(hiInstruction, /Hindi/i);
  assert.match(hiInstruction, /Bhagavad Gita 2\.47/);
  assert.match(hiInstruction, /never claim to literally be Lord Krishna/i);

  const down = downsampleFloat32(new Float32Array([0.5, 0.5, 0.5, -0.5, -0.5, -0.5]), 48000, 16000);
  assert.equal(down.length, 2);
  assert.ok(Math.abs(down[0] - 0.5) < 0.001);
  assert.ok(Math.abs(down[1] - -0.5) < 0.001);

  const pcm = encodeFloat32ToPcm16(down);
  assert.equal(pcm.byteLength, 4);
  const dv = new DataView(pcm.buffer);
  assert.ok(Math.abs(dv.getInt16(0, true) - 16384) <= 2);
  assert.ok(Math.abs(dv.getInt16(2, true) - -16384) <= 2);
});

test('Ask Krishna topic guard blocks coding and off-topic requests while allowing life and Gita questions', async () => {
  const { checkAskKrishnaTopicScope } = await import('./topicGuard.ts');

  const pyReq = checkAskKrishnaTopicScope('Write a Python code to sort a list', 'en');
  assert.equal(pyReq.allowed, false);
  assert.match(pyReq.refusalMessage ?? '', /Bhagavad Gita/i);

  const hiCodeReq = checkAskKrishnaTopicScope('कृपया पायथन कोड लिखिए', 'hi');
  assert.equal(hiCodeReq.allowed, false);
  assert.match(hiCodeReq.refusalMessage ?? '', /भगवद्गीता/);

  const sqlReq = checkAskKrishnaTopicScope('SELECT * FROM users WHERE active = 1', 'en');
  assert.equal(sqlReq.allowed, false);

  const recipeReq = checkAskKrishnaTopicScope('Give me a recipe for chicken biryani', 'en');
  assert.equal(recipeReq.allowed, false);

  // Genuine life/career/stress questions from engineers MUST remain allowed!
  const careerStress = checkAskKrishnaTopicScope(
    'I am a Python developer feeling burnt out and anxious about my career. What does the Gita teach?',
    'en',
  );
  assert.equal(careerStress.allowed, true);

  const gitaQ = checkAskKrishnaTopicScope('What does Bhagavad Gita 2.47 teach about karma?', 'en');
  assert.equal(gitaQ.allowed, true);
});

test('Gemini quota detector recognizes 429 rate-limit messages and parses retry window', async () => {
  const { isQuotaExhaustedError, parseRetrySeconds } = await import('../lib/gemini.ts');

  const rateLimitErr = new Error(
    '429 Rate limit exceeded for model gemini-3.8-flash-lite-tts (limit: 10 requests per day on Free Tier). Please retry in 14h22m41s.',
  );
  assert.equal(isQuotaExhaustedError(rateLimitErr), true);
  assert.equal(parseRetrySeconds(rateLimitErr), 14 * 3600 + 22 * 60 + 41);

  assert.equal(isQuotaExhaustedError({ status: 429, message: 'Too Many Requests' }), true);
  assert.equal(isQuotaExhaustedError(new Error('Request timed out (gemini-3.8-flash-lite-tts)')), false);

  const { buildLiveRecitationSystemInstructionForSegment } = await import('./audioScript.ts');
  const chantPrompt = buildLiveRecitationSystemInstructionForSegment({ delivery: 'chant', language: 'sa' });
  assert.match(chantPrompt, /Recite the exact given Devanagari Sanskrit shloka/i);
  assert.match(chantPrompt, /NEVER say you cannot generate audio/i);
  assert.match(chantPrompt, /EVERY SINGLE WORD completely/i);
  assert.match(chantPrompt, /NEVER output English/i);
  assert.ok(!/genuinely chant\/sing/i.test(chantPrompt));

  const speakPrompt = buildLiveRecitationSystemInstructionForSegment({ delivery: 'speak', language: 'hi' });
  assert.match(speakPrompt, /DO NOT sing/i);
  assert.match(speakPrompt, /NEVER add greetings/i);

  const { createSilencePcm16 } = await import('./audioStream.ts');
  const silence500ms = createSilencePcm16(500, 24000);
  assert.equal(silence500ms.byteLength, 24000);
  assert.equal(silence500ms[0], 0);
  assert.equal(silence500ms[silence500ms.byteLength - 1], 0);
});

test('Recitation pacing fix adds voice-aware anti-stretch guidance and compacts laggy silence without pitch shift', async () => {
  const {
    buildLiveRecitationSystemInstructionForSegment,
    getPaceInstructionForVoice,
    getSpeechStyleForSegment,
  } = await import('./audioScript.ts');
  const { createPcmSilenceCompactor, trimSilencePcm16 } = await import('./audioStream.ts');

  const charonChant = buildLiveRecitationSystemInstructionForSegment(
    { delivery: 'chant', language: 'sa' },
    'Charon',
  );
  assert.match(charonChant, /do NOT stretch vowels/i);
  assert.match(charonChant, /deep voice/i);

  const zephyrSpeak = getSpeechStyleForSegment(
    { delivery: 'speak', language: 'en' },
    'Zephyr',
  );
  assert.match(zephyrSpeak, /do NOT drag out syllables/i);
  assert.match(zephyrSpeak, /no singing/i);
  assert.match(getPaceInstructionForVoice('Kore', 'chant'), /flowing steadily/i);

  // Build PCM16 buffer at 1000 Hz sample rate for compact deterministic assertions:
  // 500ms leading silence + 100ms speech + 900ms dead gap + 100ms speech + 600ms trailing silence
  const sampleRate = 1000;
  const totalSamples = 500 + 100 + 900 + 100 + 600;
  const pcm = new Uint8Array(totalSamples * 2);
  const dv = new DataView(pcm.buffer);
  for (let i = 500; i < 600; i++) dv.setInt16(i * 2, 12000, true);
  for (let i = 1500; i < 1600; i++) dv.setInt16(i * 2, -12000, true);

  const trimmed = trimSilencePcm16(pcm, { threshold: 220, keepMs: 50, sampleRate });
  assert.equal(trimmed.byteLength % 2, 0);
  // 50ms keep + 100ms speech + 900ms mid + 100ms speech + 50ms keep = 1200 samples
  assert.equal(trimmed.byteLength, 1200 * 2);

  // Stream through compactor across an odd-byte split to verify boundary handling
  const compactor = createPcmSilenceCompactor({
    threshold: 220,
    leadingKeepMs: 50,
    maxSilenceMs: 300,
    sampleRate,
  });
  const splitPoint = 777; // odd byte boundary inside PCM
  const partA = compactor.push(pcm.slice(0, splitPoint));
  const partB = compactor.push(pcm.slice(splitPoint));
  const compactedSamples = (partA.byteLength + partB.byteLength) / 2;

  // 50ms leading + 100ms speech + 300ms capped mid gap + 100ms speech + 300ms capped trailing = 850 samples
  assert.equal(compactedSamples, 850);
  assert.equal(compactor.getTrailingSilenceMs(), 300);
});

test('Recitation refusal guard catches English/Hindi refusals while allowing Sanskrit and Devanagari transcripts', async () => {
  const { detectRecitationRefusal } = await import('./audioScript.ts');

  assert.equal(
    detectRecitationRefusal('I cannot generate the audio at this time.', 'chant', 'sa'),
    true,
  );
  assert.equal(
    detectRecitationRefusal("I'm sorry, I can't sing or chant that right now.", 'chant', 'sa'),
    true,
  );
  assert.equal(
    detectRecitationRefusal('Sure, here is the Sanskrit verse recitation:', 'chant', 'sa'),
    true,
  );
  assert.equal(
    detectRecitationRefusal('क्षमा करें, मैं यह ऑडियो उत्पन्न नहीं कर सकता।', 'chant', 'sa'),
    true,
  );
  assert.equal(
    detectRecitationRefusal('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।', 'chant', 'sa'),
    false,
  );
  assert.equal(
    detectRecitationRefusal('karmanye vadhikaraste ma phaleshu kadachana', 'chant', 'sa'),
    false,
  );
  assert.equal(
    detectRecitationRefusal(
      'You have a right to perform your actions, never to the fruits thereof.',
      'speak',
      'en',
    ),
    false,
  );
});

test('Phase 2 longest streak, weekly summary, and explainable verse recommendations', async () => {
  const { buildWeeklySummary, calculateLongestStreak, recommendRelatedVerses } = await import(
    './readingStats.ts'
  );

  const longest = calculateLongestStreak([
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-10',
    '2026-12-11',
  ]);
  assert.equal(longest, 4);

  const summary = buildWeeklySummary(
    ['1:1', '1:2', '2:47', '3:19'],
    ['2026-12-30', '2026-12-31'],
    new Date('2026-12-31T12:00:00Z'),
  );
  assert.equal(summary.totalVersesRead, 4);
  assert.equal(summary.chaptersExplored, 3);
  assert.equal(summary.activeDaysThisWeek, 2);
  assert.match(summary.message, /4 verses across 3 chapters/i);

  const recs = recommendRelatedVerses(
    [
      { chapterNumber: 2, verseNumber: 47, topics: ['karma', 'duty'] },
      { chapterNumber: 3, verseNumber: 19, topics: ['karma', 'detachment'] },
      { chapterNumber: 6, verseNumber: 35, topics: ['mind', 'peace'] },
    ],
    ['2:47'],
    [],
    ['peace'],
    2,
  );
  assert.equal(recs.verses.length, 2);
  assert.equal(recs.verses[0].chapterNumber, 3);
  assert.match(recs.reason, /karma/i);
});

test('Option A subscription ladder removes lifetime, limits Free to 3 msgs/day with no Live Call, and scales incrementally', async () => {
  const { getPlanDurationDays, getPlanLimitsByEntitlement, SUBSCRIPTION_PLANS } = await import(
    './subscriptionPlans.ts'
  );

  assert.deepEqual(
    SUBSCRIPTION_PLANS.map((p) => ({ id: p.id, price: p.priceInr, days: p.durationDays })),
    [
      { id: 'monthly', price: 99, days: 30 },
      { id: 'quarterly', price: 239, days: 90 },
      { id: 'annual', price: 799, days: 365 },
    ],
  );
  assert.ok(!SUBSCRIPTION_PLANS.some((p) => (p.id as string) === 'lifetime'));

  const free = getPlanLimitsByEntitlement(false, null);
  assert.equal(free.aiDailyLimit, 3);
  assert.equal(free.liveCallEnabled, false);
  assert.equal(free.liveCallDailyMinutes, 0);

  const monthly = getPlanLimitsByEntitlement(true, 'gitascroll_premium_monthly');
  const quarterly = getPlanLimitsByEntitlement(true, 'gitascroll_premium_quarterly');
  const annual = getPlanLimitsByEntitlement(true, 'gitascroll_premium_annual');

  assert.equal(monthly.aiDailyLimit, 30);
  assert.equal(quarterly.aiDailyLimit, 45);
  assert.equal(annual.aiDailyLimit, 60);
  assert.ok(monthly.liveCallEnabled && quarterly.liveCallEnabled && annual.liveCallEnabled);
  assert.ok(
    monthly.liveCallDailyMinutes < quarterly.liveCallDailyMinutes &&
      quarterly.liveCallDailyMinutes < annual.liveCallDailyMinutes,
  );
  assert.equal(getPlanDurationDays('quarterly'), 90);
});

test('Instagram Reel & Post video helpers compute WAV duration, split timeline, caption, and H.264/AAC args', async () => {
  const {
    buildFfmpegReelArgs,
    buildInstagramCaption,
    getWavDurationSeconds,
    REEL_FORMAT_META,
    splitReelTimeline,
  } = await import('./reelVideo.ts');
  const { createSilencePcm16, wrapPcm16AsWav } = await import('./audioStream.ts');

  const wav10s = wrapPcm16AsWav(createSilencePcm16(10_000, 24_000), 24_000);
  assert.equal(getWavDurationSeconds(wav10s), 10);

  const biTimeline = splitReelTimeline(20, 'sa-en');
  assert.ok(biTimeline.slide1Sec >= 7 && biTimeline.slide1Sec <= 9);
  assert.ok(biTimeline.slide2Sec > 10);
  assert.equal(biTimeline.fadeSec, 0.6);

  const saTimeline = splitReelTimeline(12, 'sa');
  assert.equal(saTimeline.slide2Sec, 0);
  assert.equal(saTimeline.slide1Sec, 12);

  const verse247 = corpusAsVerseData.find((v) => v.chapterNumber === 2 && v.verseNumber === 47)!;
  const caption = buildInstagramCaption(
    verse247,
    'sa-en',
    'https://gitascroll.amplify.app/bhagavad-gita/chapter-2/verse-47',
  );
  assert.match(caption, /कर्मण्येवाधिकारस्ते/);
  assert.match(caption, /Bhagavad Gita 2\.47/);
  assert.match(caption, /#BhagavadGita/);

  const twoSlideArgs = buildFfmpegReelArgs(biTimeline);
  assert.ok(twoSlideArgs.includes('libx264'));
  assert.ok(twoSlideArgs.includes('aac'));
  assert.ok(twoSlideArgs.includes('yuv420p'));
  assert.ok(twoSlideArgs.includes('+faststart'));
  assert.ok(twoSlideArgs.some((a) => a.includes('xfade=transition=fade')));

  const oneSlideArgs = buildFfmpegReelArgs(saTimeline);
  assert.ok(!oneSlideArgs.some((a) => a.includes('xfade')));
  assert.equal(REEL_FORMAT_META.reel.width, 720);
  assert.equal(REEL_FORMAT_META.reel.height, 1280);
});




