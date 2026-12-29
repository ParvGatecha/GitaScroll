// src/lib/analytics.ts
// PostHog analytics abstraction. Activates only when VITE_POSTHOG_KEY is configured.

interface AnalyticsEventProps {
  [key: string]: string | number | boolean | undefined;
}

const POSTHOG_KEY = (import.meta.env.VITE_POSTHOG_KEY as string | undefined)?.trim();
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || 'https://us.i.posthog.com';

function isValidPostHogKey(key: string | undefined): key is string {
  if (!key) return false;
  if (/^(MY_|YOUR_|PLACEHOLDER|phc_your|phc_xxx|<)/i.test(key)) return false;
  return key.startsWith('phc_') && key.length >= 16;
}

export function trackEvent(eventName: string, properties: AnalyticsEventProps = {}): void {
  if (!isValidPostHogKey(POSTHOG_KEY) || typeof window === 'undefined') return;
  try {
    const body = JSON.stringify({
      api_key: POSTHOG_KEY,
      event: eventName,
      properties: {
        ...properties,
        distinct_id: window.localStorage.getItem('gitascroll_anon_id') || 'guest',
        $current_url: window.location.href,
      },
      timestamp: new Date().toISOString(),
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(`${POSTHOG_HOST}/capture/`, body);
    } else {
      void fetch(`${POSTHOG_HOST}/capture/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      });
    }
  } catch {
    // Analytics must never interrupt user experience
  }
}
