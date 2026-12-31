// src/components/ShareCardModal.tsx
// Sarathi Verse Sharing Studio — deterministic HTML5 Canvas rendering
// 4 social formats × 6 editorial templates × dynamic text auto-fit (zero clipping).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Instagram,
  Link2,
  Loader2,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { AppLanguage, AudioVoiceName, VerseData } from '../types/gita.ts';
import { AUDIO_VOICE_OPTIONS } from '../utils/audioScript.ts';
import {
  buildInstagramCaption,
  REEL_FORMAT_META,
  type ReelFormat,
} from '../utils/reelVideo.ts';
import { generateVerseReelMp4, type GeneratedVerseReel } from '../lib/reelGenerator.ts';
import { trackEvent } from '../lib/analytics.ts';
import { SITE_URL } from '../lib/seo.ts';

type CardTemplate =
  | 'minimal-ivory'
  | 'divine-gold'
  | 'nature'
  | 'modern-editorial'
  | 'dark-premium'
  | 'traditional';

type CardFormat = 'ig-post' | 'ig-story' | 'wa-status' | 'pinterest';
type ShareLangMode = 'sa-en' | 'sa-hi' | 'sa';

type ShareMode = 'image' | 'video';

interface ShareCardModalProps {
  verse: VerseData;
  appLanguage: AppLanguage;
  defaultVoice?: AudioVoiceName;
  onClose: () => void;
}

const FORMAT_META: Record<CardFormat, { label: string; width: number; height: number; tag: string }> = {
  'ig-post': { label: 'Instagram Post', width: 1080, height: 1080, tag: '1080 × 1080' },
  'ig-story': { label: 'Instagram Story', width: 1080, height: 1920, tag: '1080 × 1920' },
  'wa-status': { label: 'WhatsApp Status', width: 1080, height: 1920, tag: '1080 × 1920' },
  pinterest: { label: 'Pinterest', width: 1000, height: 1500, tag: '1000 × 1500' },
};

const TEMPLATES: Array<{ id: CardTemplate; label: string; swatch: string }> = [
  { id: 'minimal-ivory', label: 'Celestial Mist', swatch: '#EAF2FC' },
  { id: 'divine-gold', label: 'Sapphire Gold', swatch: '#DCE8FA' },
  { id: 'nature', label: 'Aurora Ocean', swatch: '#143866' },
  { id: 'modern-editorial', label: 'Modern Blue', swatch: '#FFFFFF' },
  { id: 'dark-premium', label: 'Midnight Glass', swatch: '#081224' },
  { id: 'traditional', label: 'Royal Indigo', swatch: '#1A2D5C' },
];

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
  defaultVoice = 'Kore',
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shareMode, setShareMode] = useState<ShareMode>('image');
  const [template, setTemplate] = useState<CardTemplate>('dark-premium');
  const [format, setFormat] = useState<CardFormat>('ig-post');
  const [reelFormat, setReelFormat] = useState<ReelFormat>('reel');
  const [voiceName, setVoiceName] = useState<AudioVoiceName>(defaultVoice);
  const [langMode, setLangMode] = useState<ShareLangMode>(appLanguage === 'hi' ? 'sa-hi' : 'sa-en');
  const [textScale, setTextScale] = useState<number>(100);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState<string | null>(null);
  const [generatedReel, setGeneratedReel] = useState<GeneratedVerseReel | null>(null);
  const generatedReelUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (generatedReelUrlRef.current) {
        URL.revokeObjectURL(generatedReelUrlRef.current);
      }
    };
  }, []);

  // Reset rendered video when visual/audio options change so preview always matches export
  useEffect(() => {
    setGeneratedReel((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      generatedReelUrlRef.current = null;
      return null;
    });
  }, [verse, template, reelFormat, langMode, voiceName]);

  const shareUrl = `${SITE_URL}/bhagavad-gita/chapter-${verse.chapterNumber}/verse-${verse.verseNumber}`;

  const translationText = useMemo(() => {
    if (langMode === 'sa') return '';
    const targetLang = langMode === 'sa-hi' ? 'hi' : 'en';
    return (
      verse.translations.find((t) => t.language === targetLang && t.isDefault)?.text ||
      verse.translations.find((t) => t.language === targetLang)?.text ||
      verse.translations[0]?.text ||
      ''
    );
  }, [verse, langMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = FORMAT_META[format];
    canvas.width = width;
    canvas.height = height;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Palette & Background per template (pure Celestial Blue family)
      const isDark = template === 'dark-premium' || template === 'nature' || template === 'traditional';
      let accent = '#9E7324';
      let primary = '#0D1E38';
      let secondary = '#2F496E';
      let muted = '#567096';

      if (template === 'minimal-ivory') {
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, '#F0F6FE');
        g.addColorStop(1, '#DCE9FB');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        accent = '#13315C';
      } else if (template === 'divine-gold') {
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, '#ECF3FD');
        g.addColorStop(0.55, '#D7E6FB');
        g.addColorStop(1, '#C5D9F7');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        accent = '#9B6F1E';
        primary = '#0D1E38';
        secondary = '#27436A';
        muted = '#4B678F';
      } else if (template === 'nature') {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, '#0B1D3B');
        g.addColorStop(0.5, '#17427A');
        g.addColorStop(1, '#0A1930');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        // Subtle celestial aurora wave silhouette
        ctx.fillStyle = 'rgba(96, 165, 250, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.84);
        ctx.quadraticCurveTo(width * 0.3, height * 0.72, width * 0.65, height * 0.82);
        ctx.quadraticCurveTo(width * 0.85, height * 0.86, width, height * 0.78);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
        accent = '#DFBA74';
        primary = '#F1F5FC';
        secondary = 'rgba(241, 245, 252, 0.88)';
        muted = 'rgba(191, 219, 254, 0.72)';
      } else if (template === 'modern-editorial') {
        ctx.fillStyle = '#F7FAFF';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(0, 0, 20, height);
        accent = '#1D4ED8';
        primary = '#0D1E38';
        secondary = '#2F496E';
      } else if (template === 'dark-premium') {
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, '#071124');
        g.addColorStop(0.5, '#10254A');
        g.addColorStop(1, '#08152C');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        // Soft aurora glow
        const orb = ctx.createRadialGradient(width * 0.8, height * 0.2, 40, width * 0.8, height * 0.2, width * 0.7);
        orb.addColorStop(0, 'rgba(59, 130, 246, 0.28)');
        orb.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = orb;
        ctx.fillRect(0, 0, width, height);
        accent = '#DFBA74';
        primary = '#F1F5FC';
        secondary = 'rgba(226, 236, 252, 0.88)';
        muted = 'rgba(147, 197, 253, 0.72)';
      } else if (template === 'traditional') {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, '#132450');
        g.addColorStop(0.5, '#1D336B');
        g.addColorStop(1, '#0E1C40');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        accent = '#E6C27A';
        primary = '#F5F7FC';
        secondary = 'rgba(229, 236, 252, 0.88)';
        muted = 'rgba(180, 200, 240, 0.74)';
      }

      // Architectural frame
      const inset = template === 'modern-editorial' ? 70 : 54;
      ctx.strokeStyle = isDark ? 'rgba(214, 173, 105, 0.38)' : 'rgba(154, 111, 38, 0.30)';
      ctx.lineWidth = template === 'divine-gold' || template === 'traditional' ? 3 : 1.5;
      ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
      if (template === 'divine-gold' || template === 'traditional') {
        ctx.lineWidth = 1;
        ctx.strokeRect(inset + 12, inset + 12, width - (inset + 12) * 2, height - (inset + 12) * 2);
      }

      const padX = template === 'modern-editorial' ? 116 : 110;
      const contentWidth = width - padX * 2;
      const alignLeft = template === 'modern-editorial';
      ctx.textAlign = alignLeft ? 'left' : 'center';
      const anchorX = alignLeft ? padX : width / 2;

      // Header reference
      const topY = height > 1400 ? 180 : 140;
      ctx.fillStyle = accent;
      ctx.font = `600 ${Math.round(width * 0.024)}px Inter, sans-serif`;
      ctx.fillText(
        `BHAGAVAD GITA  ·  CHAPTER ${verse.chapterNumber}  ·  VERSE ${verse.verseNumber}`,
        anchorX,
        topY,
      );

      // Subtle rule
      ctx.fillStyle = accent;
      if (alignLeft) {
        ctx.fillRect(anchorX, topY + 28, 84, 3);
      } else {
        ctx.fillRect(width / 2 - 42, topY + 28, 84, 2);
      }

      // Auto-fit body text to prevent overflow/clipping at any scale & verse length
      const availableTop = topY + (height > 1400 ? 120 : 95);
      const footerY = height - (height > 1400 ? 130 : 105);
      const maxContentH = footerY - availableTop - 60;

      let scale = textScale / 100;
      let sanskritSize = Math.round((height > 1400 ? 50 : 42) * scale);
      let transSize = Math.round((height > 1400 ? 32 : 27) * scale);
      let sanskritLines: string[] = [];
      let transLines: string[] = [];
      let totalH = 0;

      for (let attempt = 0; attempt < 10; attempt++) {
        ctx.font = `600 ${sanskritSize}px "Noto Serif Devanagari", Georgia, serif`;
        sanskritLines = wrapCanvasText(ctx, verse.sanskrit, contentWidth);

        if (translationText) {
          ctx.font =
            langMode === 'sa-hi'
              ? `400 ${transSize}px "Noto Sans Devanagari", sans-serif`
              : `400 ${transSize}px "Playfair Display", Georgia, serif`;
          transLines = wrapCanvasText(ctx, translationText, contentWidth);
        } else {
          transLines = [];
        }

        const sanskritH = sanskritLines.length * sanskritSize * 1.68;
        const gap = transLines.length > 0 ? 58 : 0;
        const transH = transLines.length * transSize * 1.56;
        totalH = sanskritH + gap + transH;
        if (totalH <= maxContentH || sanskritSize <= 22) break;
        scale *= 0.88;
        sanskritSize = Math.max(22, Math.round(sanskritSize * 0.88));
        transSize = Math.max(18, Math.round(transSize * 0.88));
      }

      let cursorY = availableTop + Math.max(0, (maxContentH - totalH) / 2) + sanskritSize * 0.8;

      ctx.fillStyle = primary;
      ctx.font = `600 ${sanskritSize}px "Noto Serif Devanagari", Georgia, serif`;
      for (const line of sanskritLines) {
        ctx.fillText(line, anchorX, cursorY);
        cursorY += sanskritSize * 1.68;
      }

      if (transLines.length > 0) {
        cursorY += 20;
        ctx.fillStyle = accent;
        if (alignLeft) {
          ctx.fillRect(anchorX, cursorY - 6, 48, 2);
        } else {
          ctx.fillRect(width / 2 - 24, cursorY - 6, 48, 2);
        }
        cursorY += 36;

        ctx.fillStyle = secondary;
        ctx.font =
          langMode === 'sa-hi'
            ? `400 ${transSize}px "Noto Sans Devanagari", sans-serif`
            : `400 ${transSize}px "Playfair Display", Georgia, serif`;
        for (const line of transLines) {
          ctx.fillText(line, anchorX, cursorY);
          cursorY += transSize * 1.56;
        }
      }

      // Branding Footer
      ctx.textAlign = 'center';
      ctx.fillStyle = accent;
      ctx.font = '600 26px "Playfair Display", Georgia, serif';
      ctx.fillText('Sarathi', width / 2, footerY);
      ctx.fillStyle = muted;
      ctx.font = '400 20px Inter, sans-serif';
      ctx.fillText('gitascroll.amplify.app  ·  Living by the Gita', width / 2, footerY + 34);
    };

    if (document.fonts?.ready) {
      void document.fonts.ready.then(draw);
    }
    draw();
  }, [verse, template, format, langMode, textScale, translationText]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `Sarathi-${verse.chapterNumber}.${verse.verseNumber}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    trackEvent('verse_shared', {
      method: 'download',
      template,
      format,
      verse: `${verse.chapterNumber}:${verse.verseNumber}`,
    });
    setStatusMessage('High-resolution image downloaded.');
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const shareText = `${verse.sanskrit}\n\n${translationText}\n— Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\n${shareUrl}`;
    if (navigator.share) {
      try {
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
        if (blob) {
          const file = new File([blob], `Sarathi-${verse.chapterNumber}.${verse.verseNumber}.png`, {
            type: 'image/png',
          });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: `BG ${verse.chapterNumber}.${verse.verseNumber}`, text: shareText });
            trackEvent('verse_shared', { method: 'native_image', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
            return;
          }
        }
        await navigator.share({ title: `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}`, text: shareText, url: shareUrl });
        trackEvent('verse_shared', { method: 'native_link', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    handleDownload();
  };

  const handleWhatsAppShare = () => {
    const msg = `${verse.sanskrit}\n\n${translationText}\n— Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    trackEvent('verse_shared', { method: 'whatsapp', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
  };

  const handleCopyText = async () => {
    const text = `${verse.sanskrit}\n\n${translationText}\n\n— Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      trackEvent('verse_shared', { method: 'copy_text', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      setStatusMessage('Clipboard permission denied.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      trackEvent('verse_shared', { method: 'copy_link', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setStatusMessage('Clipboard permission denied.');
    }
  };

  const instagramCaption = useMemo(
    () => buildInstagramCaption(verse, langMode, shareUrl),
    [verse, langMode, shareUrl],
  );

  const ensureReelGenerated = async (): Promise<GeneratedVerseReel | null> => {
    if (generatedReel) return generatedReel;
    setGeneratingVideo(true);
    setStatusMessage(null);
    setVideoProgress('Starting…');
    try {
      const result = await generateVerseReelMp4({
        verse,
        template,
        format: reelFormat,
        langMode,
        voiceName,
        onStatus: setVideoProgress,
      });
      if (generatedReelUrlRef.current) {
        URL.revokeObjectURL(generatedReelUrlRef.current);
      }
      generatedReelUrlRef.current = result.url;
      setGeneratedReel(result);
      setVideoProgress(null);
      setStatusMessage(
        `${REEL_FORMAT_META[reelFormat].label} ready (${Math.round(result.durationSec)}s HD MP4 with audio & explanation).`,
      );
      return result;
    } catch (err) {
      setVideoProgress(null);
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to create Instagram video right now.',
      );
      return null;
    } finally {
      setGeneratingVideo(false);
    }
  };

  const downloadReelBlob = (reel: GeneratedVerseReel) => {
    const link = document.createElement('a');
    link.href = reel.url;
    link.download = reel.fileName;
    link.click();
    trackEvent('verse_shared', {
      method: `download_video_${reelFormat}`,
      template,
      verse: `${verse.chapterNumber}:${verse.verseNumber}`,
    });
  };

  const handleShareInstagramVideo = async () => {
    const reel = await ensureReelGenerated();
    if (!reel) return;

    // Copy full caption + hashtags first so user can simply paste inside Instagram
    try {
      await navigator.clipboard.writeText(instagramCaption);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 3000);
    } catch {
      // Clipboard optional
    }

    const file = new File([reel.blob], reel.fileName, { type: 'video/mp4' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `Bhagavad Gita ${verse.chapterNumber}.${verse.verseNumber}`,
          text: instagramCaption,
        });
        trackEvent('verse_shared', {
          method: `instagram_video_${reelFormat}`,
          template,
          verse: `${verse.chapterNumber}:${verse.verseNumber}`,
        });
        setStatusMessage('Opened Share Sheet — choose Instagram & paste your copied caption.');
        return;
      } catch {
        // Cancelled or unsupported — fall through cleanly to save message
      }
    }

    downloadReelBlob(reel);
    setStatusMessage(
      'MP4 saved & Instagram caption copied! Open Instagram → Post or Reel → select the video and paste caption.',
    );
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(instagramCaption);
      setCopiedText(true);
      trackEvent('verse_shared', { method: 'copy_instagram_caption', verse: `${verse.chapterNumber}:${verse.verseNumber}` });
      setStatusMessage('Instagram caption & hashtags copied.');
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      setStatusMessage('Clipboard permission denied.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Verse Sharing Studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] shadow-2xl">
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
              Verse Sharing Studio
            </p>
            <h2 className="font-display text-xl font-semibold">
              Bhagavad Gita {verse.chapterNumber}.{verse.verseNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing studio"
            className="h-10 w-10 rounded-lg border border-[var(--border-subtle)] flex items-center justify-center hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Deterministic Live Canvas / Video Preview */}
          <div className="lg:col-span-6 flex flex-col items-center gap-3">
            <div className="w-full max-h-[60vh] flex items-center justify-center bg-[var(--bg-hero-tint)] rounded-xl p-4 border border-[var(--border-subtle)]">
              {shareMode === 'video' && generatedReel ? (
                <video
                  src={generatedReel.url}
                  controls
                  playsInline
                  className="max-h-[54vh] max-w-full w-auto h-auto rounded-lg shadow-lg"
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  className="max-h-[54vh] max-w-full w-auto h-auto rounded-lg shadow-lg"
                />
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] text-center">
              {shareMode === 'video'
                ? generatedReel
                  ? `Ready · ${Math.round(generatedReel.durationSec)}s · ${REEL_FORMAT_META[reelFormat].tag}`
                  : `Video includes recitation audio + explanation · ${REEL_FORMAT_META[reelFormat].tag}`
                : `Exact preview · downloads at ${FORMAT_META[format].tag} PNG`}
            </p>
          </div>

          {/* Controls */}
          <div className="lg:col-span-6 space-y-5">
            {/* Mode Switcher: Image Card vs Instagram Reel / Post Video */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShareMode('image')}
                className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  shareMode === 'image'
                    ? 'bg-[var(--brand-forest)] text-[#FAF7F0]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Image Card
              </button>
              <button
                type="button"
                onClick={() => setShareMode('video')}
                className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  shareMode === 'video'
                    ? 'bg-[var(--brand-forest)] text-[#FAF7F0]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                Reel / Post Video
              </button>
            </div>

            {/* Format */}
            {shareMode === 'image' ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  Image Format
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(FORMAT_META) as CardFormat[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormat(key)}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                        format === key
                          ? 'border-[var(--brand-forest)] bg-[var(--brand-forest-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{FORMAT_META[key].label}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{FORMAT_META[key].tag}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    Video Format (Audio + Explanation)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(REEL_FORMAT_META) as ReelFormat[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setReelFormat(key)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                          reelFormat === key
                            ? 'border-[var(--brand-forest)] bg-[var(--brand-forest-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{REEL_FORMAT_META[key].shortLabel}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {REEL_FORMAT_META[key].width}×{REEL_FORMAT_META[key].height}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    Recitation Voice
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {AUDIO_VOICE_OPTIONS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVoiceName(v.id)}
                        className={`h-9 rounded-lg border text-xs font-medium ${
                          voiceName === v.id
                            ? 'bg-[var(--brand-forest)] text-[#FAF7F0] border-[var(--brand-forest)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6 Templates */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Template
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                      template === t.id
                        ? 'border-[var(--brand-forest)] bg-[var(--brand-forest-soft)] text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Language + Text size */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  Language
                </p>
                <div className="flex gap-1.5">
                  {[
                    { id: 'sa-en' as ShareLangMode, label: 'EN' },
                    { id: 'sa-hi' as ShareLangMode, label: 'HI' },
                    { id: 'sa' as ShareLangMode, label: 'SA' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLangMode(m.id)}
                      className={`flex-1 h-9 rounded-lg border text-xs font-semibold ${
                        langMode === m.id
                          ? 'bg-[var(--brand-forest)] text-[#FAF7F0] border-[var(--brand-forest)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="share-text-size"
                  className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)] flex justify-between"
                >
                  <span>Text Size</span>
                  <span className="tabular-nums">{textScale}%</span>
                </label>
                <input
                  id="share-text-size"
                  type="range"
                  min={75}
                  max={125}
                  step={5}
                  value={textScale}
                  onChange={(e) => setTextScale(Number(e.target.value))}
                  className="w-full accent-[var(--brand-forest)]"
                />
              </div>
            </div>

            {videoProgress && (
              <div className="flex items-center gap-2 text-xs text-[var(--accent-gold)] bg-[var(--brand-forest-soft)] px-3 py-2.5 rounded-lg">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{videoProgress}</span>
              </div>
            )}

            {statusMessage && (
              <p className="text-xs text-[var(--text-primary)] bg-[var(--brand-forest-soft)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                {statusMessage}
              </p>
            )}

            {/* Primary Actions */}
            {shareMode === 'image' ? (
              <>
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="h-11 px-4 rounded-lg bg-[var(--brand-forest)] text-[#FAF7F0] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[var(--brand-forest-hover)] transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="h-11 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-semibold flex items-center justify-center gap-2 hover:border-[var(--accent-gold)] transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Image
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppShare}
                    className="h-10 px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-medium flex items-center justify-center gap-1.5 hover:border-emerald-600"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyText()}
                    className="h-10 px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--accent-gold)]"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedText ? 'Copied' : 'Copy Text'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="h-10 px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--accent-gold)]"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={generatingVideo}
                  onClick={() => void handleShareInstagramVideo()}
                  className="w-full h-11 px-4 rounded-lg bg-[#D6AD69] text-[#101B30] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#e5c182] disabled:opacity-55 transition-colors"
                >
                  {generatingVideo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Instagram className="w-4 h-4" />
                  )}
                  {generatingVideo
                    ? 'Preparing Video…'
                    : `Share to Instagram (${REEL_FORMAT_META[reelFormat].shortLabel})`}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={generatingVideo}
                    onClick={async () => {
                      const reel = await ensureReelGenerated();
                      if (reel) downloadReelBlob(reel);
                    }}
                    className="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-[var(--accent-gold)] disabled:opacity-55"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download MP4
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCaption()}
                    className="h-10 px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--accent-gold)]"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedText ? 'Caption Copied' : 'Copy Caption'}
                  </button>
                </div>

                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Opens your native Share Sheet with the HD MP4 video &amp; copies the explanation + hashtags to your clipboard. Select <strong>Instagram</strong> (Reel or Post), paste caption, and tap Share.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
