// src/utils/scriptureImport.ts
import { CANONICAL_CHAPTER_VERSE_COUNTS } from '../data/gitaSeed.ts';
import type {
  ImportedVerseRecord,
  ImportValidationIssue,
  ImportValidationResult,
} from '../types/gita.ts';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

/**
 * Simple RFC-4180 aware CSV line splitter supporting quoted commas and escaped quotes.
 */
export function parseCsvRecords(csvText: string): Record<string, string>[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase().trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitRow(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] ?? '';
    });
    rows.push(record);
  }

  return rows;
}

function normalizeRawRecord(raw: Record<string, unknown>): Partial<ImportedVerseRecord> {
  const getStr = (...keys: string[]): string => {
    for (const k of keys) {
      const v = raw[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'number') return String(v);
    }
    return '';
  };

  const chapterRaw = getStr('chapterNumber', 'chapter_number', 'chapter');
  const verseRaw = getStr('verseNumber', 'verse_number', 'verse');
  const topicsRaw = raw['topics'];
  const topics = Array.isArray(topicsRaw)
    ? topicsRaw.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
    : typeof topicsRaw === 'string'
      ? topicsRaw
          .split(/[;|,]/)
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [];

  return {
    chapterNumber: Number.parseInt(chapterRaw, 10),
    verseNumber: Number.parseInt(verseRaw, 10),
    sanskrit: getStr('sanskrit', 'shloka', 'text_sanskrit'),
    transliteration: getStr('transliteration', 'iast'),
    speaker: getStr('speaker') || 'Sri Krishna',
    englishTranslation: getStr('englishTranslation', 'english_translation', 'english', 'translation_en'),
    hindiTranslation: getStr('hindiTranslation', 'hindi_translation', 'hindi', 'translation_hi'),
    translatorEnglish: getStr('translatorEnglish', 'translator_en', 'translator') || 'Verified Source',
    translatorHindi: getStr('translatorHindi', 'translator_hi') || 'हिंदी अनुवाद',
    license: getStr('license', 'source_license') || 'Public Domain',
    meaningEnglish: getStr('meaningEnglish', 'meaning_en', 'meaning'),
    applicationEnglish: getStr('applicationEnglish', 'application_en', 'practical_application'),
    meaningHindi: getStr('meaningHindi', 'meaning_hi'),
    applicationHindi: getStr('applicationHindi', 'application_hi'),
    topics,
  };
}

/**
 * Validates JSON or CSV Bhagavad Gita scripture import payloads against canonical
 * 18-chapter / 700-verse constraints, Devanagari Unicode, duplicates, and translation completeness.
 */
export function validateScriptureDataset(
  input: string | Record<string, unknown>[],
  format: 'json' | 'csv' = 'json',
): ImportValidationResult {
  const issues: ImportValidationIssue[] = [];
  let rawRows: Record<string, unknown>[] = [];

  if (typeof input === 'string') {
    if (format === 'json') {
      try {
        const parsed = JSON.parse(input);
        if (!Array.isArray(parsed)) {
          return {
            valid: false,
            totalRows: 0,
            validRows: 0,
            duplicateCount: 0,
            chaptersCovered: [],
            issues: [{ row: 0, field: 'root', message: 'JSON root must be an array of verse objects.' }],
            parsedVerses: [],
          };
        }
        rawRows = parsed as Record<string, unknown>[];
      } catch (err) {
        return {
          valid: false,
          totalRows: 0,
          validRows: 0,
          duplicateCount: 0,
          chaptersCovered: [],
          issues: [
            {
              row: 0,
              field: 'json',
              message: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON payload.',
            },
          ],
          parsedVerses: [],
        };
      }
    } else {
      rawRows = parseCsvRecords(input);
    }
  } else {
    rawRows = input;
  }

  const seenRefs = new Set<string>();
  const chaptersSet = new Set<number>();
  const parsedVerses: ImportedVerseRecord[] = [];
  let duplicateCount = 0;

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 1;
    const rec = normalizeRawRecord(raw);
    const rowIssuesStart = issues.length;

    const ch = rec.chapterNumber ?? NaN;
    const vs = rec.verseNumber ?? NaN;

    if (!Number.isInteger(ch) || ch < 1 || ch > 18) {
      issues.push({ row: rowNum, field: 'chapterNumber', message: `Chapter must be between 1 and 18 (got ${ch}).` });
    } else {
      const maxVerse = CANONICAL_CHAPTER_VERSE_COUNTS[ch];
      if (!Number.isInteger(vs) || vs < 1 || vs > maxVerse) {
        issues.push({
          row: rowNum,
          field: 'verseNumber',
          message: `Chapter ${ch} only has verses 1–${maxVerse} (got ${vs}).`,
        });
      }
    }

    const refKey = `${ch}:${vs}`;
    if (Number.isInteger(ch) && Number.isInteger(vs)) {
      if (seenRefs.has(refKey)) {
        duplicateCount++;
        issues.push({ row: rowNum, field: 'reference', message: `Duplicate verse reference ${ch}.${vs}.` });
      } else {
        seenRefs.add(refKey);
      }
    }

    if (!rec.sanskrit || !DEVANAGARI_REGEX.test(rec.sanskrit)) {
      issues.push({
        row: rowNum,
        field: 'sanskrit',
        message: 'Sanskrit shloka must include valid Devanagari Unicode characters.',
      });
    }

    if (!rec.transliteration) {
      issues.push({ row: rowNum, field: 'transliteration', message: 'Missing IAST transliteration.' });
    }

    if (!rec.englishTranslation) {
      issues.push({ row: rowNum, field: 'englishTranslation', message: 'Missing English translation.' });
    }

    if (!rec.hindiTranslation || !DEVANAGARI_REGEX.test(rec.hindiTranslation)) {
      issues.push({
        row: rowNum,
        field: 'hindiTranslation',
        message: 'Hindi translation is required and must contain Devanagari text.',
      });
    }

    if (issues.length === rowIssuesStart) {
      chaptersSet.add(ch);
      parsedVerses.push({
        chapterNumber: ch,
        verseNumber: vs,
        sanskrit: rec.sanskrit!,
        transliteration: rec.transliteration!,
        speaker: rec.speaker || 'Sri Krishna',
        englishTranslation: rec.englishTranslation!,
        hindiTranslation: rec.hindiTranslation!,
        translatorEnglish: rec.translatorEnglish || 'Verified Source',
        translatorHindi: rec.translatorHindi || 'हिंदी अनुवाद',
        license: rec.license || 'Public Domain',
        meaningEnglish: rec.meaningEnglish || rec.englishTranslation!,
        applicationEnglish:
          rec.applicationEnglish || 'Reflect on this verse and apply its clarity to one decision today.',
        meaningHindi: rec.meaningHindi || rec.hindiTranslation!,
        applicationHindi:
          rec.applicationHindi || 'इस श्लोक पर शांत मन से चिंतन करें और आज के व्यवहार में उतारें।',
        topics: rec.topics && rec.topics.length > 0 ? rec.topics : ['awareness'],
      });
    }
  });

  return {
    valid: issues.length === 0 && parsedVerses.length > 0,
    totalRows: rawRows.length,
    validRows: parsedVerses.length,
    duplicateCount,
    chaptersCovered: Array.from(chaptersSet).sort((a, b) => a - b),
    issues,
    parsedVerses,
  };
}
