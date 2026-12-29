// src/components/AdminImportModal.tsx
import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Upload, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ImportValidationResult } from '../types/gita.ts';

interface AdminImportModalProps {
  onImportSuccess: () => void;
  onClose: () => void;
}

const SAMPLE_JSON = JSON.stringify(
  [
    {
      chapterNumber: 2,
      verseNumber: 22,
      sanskrit: 'वासांसि जीर्णानि यथा विहाय नवानि गृह्णाति नरोऽपराणि।\nतथा शरीराणि विहाय जीर्णान्यन्यानि संयाति नवानि देही॥',
      transliteration:
        'vāsāṁsi jīrṇāni yathā vihāya navāni gṛhṇāti naro ’parāṇi\ntathā śarīrāṇi vihāya jīrṇāny anyāni saṁyāti navāni dehī',
      speaker: 'Sri Krishna',
      englishTranslation:
        'Just as a person casts off worn-out garments and puts on new ones, so too the embodied soul leaves behind aged bodies and enters new ones.',
      hindiTranslation:
        'जैसे मनुष्य पुराने वस्त्रों को त्यागकर दूसरे नए वस्त्र धारण करता है, वैसे ही जीवात्मा पुराने शरीर को त्यागकर नए शरीर को धारण करती है।',
      translatorEnglish: 'Verified Public Domain Classical Translation',
      translatorHindi: 'गीता भावार्थ (हिंदी)',
      license: 'Public Domain',
      meaningEnglish: 'Change and transition touch only the outer form; your essential consciousness endures.',
      applicationEnglish: 'Meet major life transitions with calm courage rather than clinging to past chapters.',
      topics: ['awareness', 'peace'],
    },
  ],
  null,
  2,
);

export const AdminImportModal: React.FC<AdminImportModalProps> = ({
  onImportSuccess,
  onClose,
}) => {
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [payload, setPayload] = useState(SAMPLE_JSON);
  const [busy, setBusy] = useState(false);
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [serverMsg, setServerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runImport = async (dryRun: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    setServerMsg(null);
    try {
      const res = await authFetch('/api/admin/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, payload, dryRun }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Import request failed.');
        return;
      }
      setValidation(data.validation);
      if (!dryRun && data.importedCount) {
        setServerMsg(`Successfully imported and verified ${data.importedCount} verse(s) into PostgreSQL.`);
        onImportSuccess();
      } else if (dryRun && data.validation?.valid) {
        setServerMsg('Validation passed! Ready to import into the canonical database.');
      }
    } catch {
      setErrorMsg('Network error during scripture validation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scripture content administration and import"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-[#D6AD69]" />
            <div>
              <h2 className="font-display text-lg font-semibold">
                Scripture Import &amp; Validation Pipeline
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Admin-protected · Validates 18-chapter / 700-verse canon, Devanagari Unicode &amp; attribution
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scripture import modal"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                  format === 'json' ? 'bg-[#D6AD69] text-[#101B30] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                JSON Dataset
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('csv');
                  if (payload.trim().startsWith('[')) {
                    setPayload(
                      'chapter_number,verse_number,sanskrit,transliteration,english,hindi,license\n2,22,"वासांसि जीर्णानि यथा विहाय...","vāsāṁsi jīrṇāni yathā vihāya...","Just as a person casts off worn garments...","जैसे मनुष्य पुराने वस्त्रों को त्यागकर...","Public Domain"',
                    );
                  }
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                  format === 'csv' ? 'bg-[#D6AD69] text-[#101B30] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                CSV Dataset
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormat('json');
                setPayload(SAMPLE_JSON);
              }}
              className="text-xs text-[var(--accent-gold)] hover:underline"
            >
              Load Verified BG 2.22 Sample
            </button>
          </div>

          <textarea
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            rows={10}
            aria-label="Scripture JSON or CSV payload"
            className="w-full rounded-2xl p-4 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D6AD69]"
          />

          {errorMsg && (
            <div className="rounded-2xl p-3.5 bg-[#A65D43]/15 border border-[#A65D43]/40 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#C8795B]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {serverMsg && (
            <div className="rounded-2xl p-3.5 bg-emerald-600/15 border border-emerald-500/35 text-xs text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{serverMsg}</span>
            </div>
          )}

          {validation && (
            <div className="rounded-2xl p-4 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2 text-xs">
              <div className="flex flex-wrap gap-4 tabular-nums">
                <span>Rows: {validation.totalRows}</span>
                <span>Valid: {validation.validRows}</span>
                <span>Duplicates: {validation.duplicateCount}</span>
                <span>Chapters: {validation.chaptersCovered.join(', ') || 'None'}</span>
              </div>
              {validation.issues.length > 0 && (
                <ul className="space-y-1 text-[#C8795B] pt-2 border-t border-[var(--border-subtle)]">
                  {validation.issues.slice(0, 8).map((iss, idx) => (
                    <li key={idx}>
                      Row {iss.row} ({iss.field}): {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runImport(true)}
              className="min-h-[44px] px-5 py-2 rounded-xl border border-[var(--border-subtle)] text-sm font-medium hover:border-[#D6AD69]/60 transition-colors"
            >
              Validate Dataset (Dry Run)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runImport(false)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center gap-2 hover:bg-[#e5c182] transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import Into PostgreSQL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
