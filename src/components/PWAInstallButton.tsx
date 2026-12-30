// src/components/PWAInstallButton.tsx
import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'card' | 'mobile-banner';
  appLanguage?: 'en' | 'hi';
}

const DISMISS_KEY = 'gitascroll_pwa_banner_dismissed_v1';
const DEFAULT_APK_RELEASE_URL =
  'https://github.com/ParvGatecha/GitaScroll/releases/latest/download/GitaScroll.apk';
const APK_DOWNLOAD_URL = (
  (import.meta.env?.VITE_APK_DOWNLOAD_URL as string | undefined) ?? ''
).trim() || DEFAULT_APK_RELEASE_URL;

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
  appLanguage = 'en',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Automatically suppress once launched as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage failure
    }
  };

  const handleCopyUrl = async () => {
    try {
      const shareUrl = window.location.origin;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const guideModal = showGuide ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install GitaScroll on your phone"
      data-testid="pwa-install-guide-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#101B30] text-[#F9F5ED] border border-[#D6AD69]/35 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#D6AD69]/18 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="GitaScroll App Icon"
              className="w-10 h-10 rounded-xl shrink-0 border border-[#D6AD69]/30"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-[#D6AD69]">
                INSTALLABLE MOBILE APP
              </p>
              <h3 className="font-display text-lg font-semibold truncate">
                {appLanguage === 'hi' ? 'फ़ोन पर GitaScroll इंस्टॉल करें' : 'Install GitaScroll on Phone'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Close install instructions"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D6AD69]/25 flex items-center justify-center text-[#D4CFC5] hover:text-[#F9F5ED]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          {/* iPhone / iPad Instructions */}
          <div
            className={`rounded-2xl p-4 border ${
              isIOS
                ? 'bg-[#D6AD69]/12 border-[#D6AD69]/55'
                : 'bg-[#162541]/75 border-[#D6AD69]/18'
            }`}
          >
            <p className="text-xs font-semibold tracking-[0.08em] text-[#D6AD69] flex items-center gap-1.5 mb-2">
              <Share className="w-3.5 h-3.5" />
              iPHONE / iPAD (SAFARI)
            </p>
            <ol className="space-y-1.5 text-xs text-[#E7DFD1] list-decimal list-inside leading-relaxed">
              <li>Open this link in <strong>Safari</strong> on your iPhone.</li>
              <li>
                Tap the <strong>Share</strong> button at the bottom toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </li>
            </ol>
          </div>

          {/* Android Instructions */}
          <div
            className={`rounded-2xl p-4 border ${
              isAndroid
                ? 'bg-[#D6AD69]/12 border-[#D6AD69]/55'
                : 'bg-[#162541]/75 border-[#D6AD69]/18'
            }`}
          >
            <p className="text-xs font-semibold tracking-[0.08em] text-[#D6AD69] flex items-center gap-1.5 mb-2">
              <Smartphone className="w-3.5 h-3.5" />
              ANDROID (CHROME)
            </p>
            <ol className="space-y-1.5 text-xs text-[#E7DFD1] list-decimal list-inside leading-relaxed">
              <li>Open this link in <strong>Chrome</strong> on your Android phone.</li>
              <li>
                Tap <strong>Install App</strong> if prompted, or open the top-right{' '}
                <strong>⋮ menu</strong>.
              </li>
              <li>
                Select <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to launch full-screen.
              </li>
            </ol>
            {APK_DOWNLOAD_URL && (
              <a
                href={APK_DOWNLOAD_URL}
                download="GitaScroll.apk"
                rel="noopener noreferrer"
                className="mt-3 w-full min-h-[40px] px-4 rounded-xl bg-[#D6AD69] text-[#101B30] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#e5c182] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {appLanguage === 'hi' ? 'Android APK डाउनलोड करें' : 'Download Android APK'}
              </a>
            )}
          </div>

          {appOrigin && (
            <div className="rounded-2xl p-3 bg-[#0B1426] border border-[#D6AD69]/20 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9BA7BC] truncate font-mono">{appOrigin}</span>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="shrink-0 min-h-[34px] px-3 rounded-xl bg-[#D6AD69]/15 border border-[#D6AD69]/40 text-[#D6AD69] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#D6AD69]/25 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm hover:bg-[#e5c182] transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (variant === 'mobile-banner') {
    // Only show compact banner on mobile viewports when not dismissed (and when installable or on mobile browser)
    if (bannerDismissed) return guideModal;
    if (!isInstallable && !isIOS && !isAndroid) return guideModal;

    return (
      <>
        <div
          data-testid="pwa-mobile-install-banner"
          className="lg:hidden fixed bottom-[72px] left-3 right-3 z-30 rounded-2xl bg-[#162541]/95 backdrop-blur-md border border-[#D6AD69]/35 px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-8 h-8 rounded-lg shrink-0 border border-[#D6AD69]/30"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F9F5ED] truncate">
                {appLanguage === 'hi' ? 'GitaScroll ऐप इंस्टॉल करें' : 'Install GitaScroll App'}
              </p>
              <p className="text-[10px] text-[#9BA7BC] truncate">
                {isIOS ? 'Add to iPhone Home Screen' : 'Full-screen offline scripture reading'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handlePrimaryClick()}
              data-testid="pwa-install-banner-btn"
              className="min-h-[34px] px-3 rounded-xl bg-[#D6AD69] text-[#101B30] text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              {isInstallable ? 'Install' : 'How'}
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Dismiss install banner"
              className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#9BA7BC] hover:text-[#F9F5ED]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {guideModal}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <>
        <section
          data-testid="pwa-install-profile-card"
          className="rounded-3xl p-5 sm:p-6 bg-[var(--bg-surface)] border border-[#D6AD69]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="GitaScroll"
              className="w-12 h-12 rounded-2xl shrink-0 border border-[#D6AD69]/35"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-gold)]">
                MOBILE APP · ANDROID &amp; iOS
              </p>
              <h2 className="font-display text-lg font-semibold leading-snug">
                {appLanguage === 'hi'
                  ? 'अपने फ़ोन पर GitaScroll इंस्टॉल करें'
                  : 'Install GitaScroll on Your Phone'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Launch full-screen from your home screen with offline verse caching and live voice support.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {APK_DOWNLOAD_URL && (
              <a
                href={APK_DOWNLOAD_URL}
                download="GitaScroll.apk"
                rel="noopener noreferrer"
                data-testid="apk-download-card-btn"
                className="min-h-[44px] px-5 py-2.5 rounded-2xl border border-[#D6AD69]/50 bg-[#D6AD69]/12 text-[#D6AD69] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#D6AD69]/20 transition-colors shrink-0"
              >
                <Download className="w-4 h-4" />
                {appLanguage === 'hi' ? 'APK डाउनलोड करें' : 'Download APK'}
              </a>
            )}
            <button
              type="button"
              onClick={() => void handlePrimaryClick()}
              data-testid="pwa-install-card-btn"
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#D6AD69] text-[#101B30] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#e5c182] transition-colors shrink-0"
            >
              {isInstallable ? (
                <>
                  <Download className="w-4 h-4" />
                  Install App
                </>
              ) : (
                <>
                  <Smartphone className="w-4 h-4" />
                  {isIOS ? 'Install on iPhone' : 'Install on Phone'}
                </>
              )}
            </button>
          </div>
        </section>
        {guideModal}
      </>
    );
  }

  // Default: 'sidebar' variant for Desktop persistent sidebar rail
  return (
    <>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void handlePrimaryClick()}
          data-testid="pwa-install-sidebar-btn"
          className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-[#D6AD69]/35 bg-[#D6AD69]/10 text-[#D6AD69] hover:bg-[#D6AD69]/20 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          {isInstallable ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
          <span>{isInstallable ? 'Install App' : 'Install on Phone'}</span>
        </button>
        {APK_DOWNLOAD_URL && (
          <a
            href={APK_DOWNLOAD_URL}
            download="GitaScroll.apk"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="apk-download-sidebar-btn"
            className="w-full min-h-[38px] px-3.5 py-1.5 rounded-2xl border border-[#D6AD69]/25 text-[#D4CFC5] hover:text-[#F9F5ED] hover:border-[#D6AD69]/45 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#D6AD69]" />
            <span>{appLanguage === 'hi' ? 'Android APK डाउनलोड करें' : 'Download Android APK'}</span>
          </a>
        )}
      </div>
      {guideModal}
    </>
  );
};
