// src/components/ShareCardModal.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import type { AppLanguage, VerseData } from '../types/gita.ts';
import { ARTWORK_ASSETS } from '../lib/artwork.ts';
import { trackEvent } from '../lib/analytics.ts';

type CardTemplate = 'midnight' | 'parchment' | 'artwork' | 'minimal';
type CardFormat = 'story' | 'square';

interface ShareCardModalProps {
  verse: VerseData;
  appLanguage: AppLanguage;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  verse,
  appLanguage,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<CardTemplate>('midnight');
  const [format, setFormat] = useState<CardFormat>('story');
  const [translationLang, setTranslationLang] = useState<'en' | 'hi'>(appLanguage);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedTranslation =
    verse.translations.find((t) => t.language === translationLang && t.isDefault)?.text ||
    verse.translations.find((t) => t.language === translationLang)?.text ||
    verse.translations[0]?.text ||
    '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 1080;
    const height = format === 'story' ? 1920 : 1080;
    canvas.width = width;
    canvas.height = height;

    const drawCard = (bgImage?: HTMLImageElement) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Background
      if (template === 'midnight') {
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, '#101B30');
        grad.addColorStop(0.55, '#192B47');
        grad.addColorStop(1, '#0D1627');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (template === 'parchment') {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#F6EFE2');
        grad.addColorStop(1, '#E8DAC2');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (template === 'minimal') {
        ctx.fillStyle = '#FAF8F4';
        ctx.fillRect(0, 0, width, height);
      } else if (template === 'artwork') {
        ctx.fillStyle = '#101B30';
        ctx.fillRect(0, 0, width, height);
        if (bgImage) {
          const imgRatio = bgImage.width / bgImage.height;
          const canvasRatio = width / height;
          let drawW = width;
          let drawH = height;
          let offsetX = 0;
          let offsetY = 0;
          if (imgRatio > canvasRatio) {
            drawW = height * imgRatio;
            offsetX = -(drawW - width) / 2;
          } else {
            drawH = width / imgRatio;
            offsetY = -(drawH - height) / 2;
          }
          ctx.drawImage(bgImage, offsetX, offsetY, drawW, drawH);
        }
        const scrim = ctx.createLinearGradient(0, 0, 0, height);
        scrim.addColorStop(0, 'rgba(10, 18, 34, 0.72)');
        scrim.addColorStop(0.5, 'rgba(16, 27, 48, 0.56)');
        scrim.addColorStop(1, 'rgba(10, 18, 34, 0.88)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      }

      const isDark = template === 'midnight' || template === 'artwork';
      const gold = isDark ? '#D6AD69' : '#966A22';
      const primaryText = isDark ? '#F9F5ED' : '#231E18';
      const secondaryText = isDark ? 'rgba(249, 245, 237, 0.82)' : 'rgba(37, 37, 37, 0.82)';

      // 2. Refined architectural frame border
      const inset = 56;
      ctx.strokeStyle = isDark ? 'rgba(214, 173, 105, 0.35)' : 'rgba(150, 106, 34, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

      // 3. Header reference
      ctx.textAlign = 'center';
      ctx.fillStyle = gold;
      ctx.font = '600 28px Inter, sans-serif';
      const topRefY = format === 'story' ? 230 : 145;
      ctx.fillText(
        `BHAGAVAD GITA  ·  CHAPTER ${verse.chapterNumber}  ·  VERSE ${verse.verseNumber}`,
        width / 2,
        topRefY,
      );

      // Subtle hairline rule
      ctx.fillStyle = gold;
      ctx.fillRect(width / 2 - 48, topRefY + 32, 96, 2);

      // 4. Sanskrit Shloka
      ctx.fillStyle = primaryText;
      const sanskritSize = format === 'story' ? 50 : 40;
      ctx.font = `600 ${sanskritSize}px "Noto Serif Devanagari", Georgia, serif`;
      const sanskritLines = wrapCanvasText(ctx, verse.sanskrit, width - 210);
      let cursorY = format === 'story' ? 430 : 275;
      const sanskritLineHeight = sanskritSize * 1.6;
      for (const line of sanskritLines) {
        ctx.fillText(line, width / 2, cursorY);
        cursorY += sanskritLineHeight;
      }

      // 5. Transliteration
      cursorY += 18;
      ctx.fillStyle = gold;
      ctx.font = `italic 500 ${format === 'story' ? 30 : 25}px "Playfair Display", Georgia, serif`;
      const transLines = wrapCanvasText(ctx, verse.transliteration, width - 220);
      for (const line of transLines.slice(0, 3)) {
        ctx.fillText(line, width / 2, cursorY);
        cursorY += format === 'story' ? 44 : 36;
      }

      // 6. Selected Translation
      cursorY += format === 'story' ? 58 : 34;
      ctx.fillStyle = secondaryText;
      const bodySize = format === 'story' ? 38 : 31;
      ctx.font =
        translationLang === 'hi'
          ? `500 ${bodySize}px "Noto Sans Devanagari", sans-serif`
          : `400 ${bodySize}px "Playfair Display", Georgia, serif`;
      const bodyLines = wrapCanvasText(ctx, `“${selectedTranslation}”`, width - 220);
      const maxBodyLines = format === 'story' ? 8 : 5;
      for (const line of bodyLines.slice(0, maxBodyLines)) {
        ctx.fillText(line, width / 2, cursorY);
        cursorY += bodySize * 1.5;
      }

      // 7. Subtle GitaScroll watermark footer
      const footerY = height - (format === 'story' ? 140 : 105);
      ctx.fillStyle = gold;
      ctx.font = '600 30px "Playfair Display", Georgia, serif';
      ctx.fillText('GitaScroll', width / 2, footerY);
      ctx.fillStyle = isDark ? 'rgba(249, 245, 237, 0.56)' : 'rgba(37, 37, 37, 0.56)';
      ctx.font = '400 22px Inter, sans-serif';
      ctx.fillText('Ancient Wisdom. Modern Life.', width / 2, footerY + 38);
    };

    if (template === 'artwork') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => drawCard(img);
      img.onerror = () => drawCard();
      img.src = ARTWORK_ASSETS[verse.artworkKey].src;
    } else {
      drawCard();
    }
  }, [verse, template, format, translationLang, selectedTranslation]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `GitaScroll-${verse.chapterNumber}-${verse.verseNumber}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    trackEvent('share_card_downloaded', {
      chapter: verse.chapterNumber,
      verse: verse.verseNumber,
      template,
      format,
    });
    setStatusMessage('Card downloaded as PNG.');
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    const shareText = `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\n\n${verse.sanskrit}\n\n${selectedTranslation}\n\n— Shared via GitaScroll`;

    if (canvas && navigator.share) {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png'),
        );
        if (blob) {
          const file = new File(
            [blob],
            `GitaScroll-${verse.chapterNumber}-${verse.verseNumber}.png`,
            { type: 'image/png' },
          );
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}`,
              text: shareText,
              files: [file],
            });
            trackEvent('share_card_native', { chapter: verse.chapterNumber, verse: verse.verseNumber });
            return;
          }
        }
        await navigator.share({
          title: `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}`,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setStatusMessage('Verse text copied for WhatsApp or Instagram.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatusMessage('Use Download PNG to save and share this card.');
    }
  };

  const templates: Array<{ id: CardTemplate; label: string }> = [
    { id: 'midnight', label: 'Midnight & Gold' },
    { id: 'artwork', label: 'Devotional Art' },
    { id: 'parchment', label: 'Warm Parchment' },
    { id: 'minimal', label: 'Minimal Print' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share verse card studio"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-lg font-semibold">Share Verse Card</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Chapter {verse.chapterNumber} · Verse {verse.verseNumber} · Instagram, WhatsApp &amp; Stories
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#0B1221] p-4">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-xl object-contain ${
                format === 'story' ? 'max-h-[420px] w-auto' : 'max-h-[340px] w-auto'
              }`}
            />
          </div>

          {/* Template & Format Controls */}
          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Visual Template</p>
                <div className="grid grid-cols-2 gap-2">
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplate(t.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors text-left ${
                        template === t.id
                          ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Aspect Format</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormat('story')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      format === 'story'
                        ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Story / Status (9:16)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat('square')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      format === 'square'
                        ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Post / Square (1:1)
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Translation Language</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTranslationLang('en')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      translationLang === 'en'
                        ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setTranslationLang('hi')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors font-hindi ${
                      translationLang === 'hi'
                        ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    हिंदी
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
              {statusMessage && (
                <p className="text-xs text-[var(--accent-gold)] font-medium">{statusMessage}</p>
              )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#e1bc7d] transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium text-sm flex items-center justify-center gap-2 hover:border-[#D6AD69]/60 transition-colors whitespace-nowrap"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
                  {copied ? 'Copied Text' : 'Share Now'}
                </button>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(
                    `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\n${verse.sanskrit}\n${selectedTranslation}`,
                  );
                  setCopied(true);
                  setStatusMessage('Verse copied to clipboard.');
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="w-full min-h-[40px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy verse text only
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
