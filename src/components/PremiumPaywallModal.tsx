// src/components/PremiumPaywallModal.tsx
import React, { useState } from 'react';
import { Check, Crown, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

export interface SubscriptionPlanItem {
  id: string;
  productId: string;
  nameEnglish: string;
  nameHindi: string;
  priceInr: number;
  periodLabel: string;
  savingsLabel: string;
  popular?: boolean;
  features: string[];
}

interface PremiumPaywallModalProps {
  plans: SubscriptionPlanItem[];
  isSignedIn: boolean;
  isPremium: boolean;
  onSignIn: () => void;
  onSubscriptionVerified?: (active: boolean) => void;
  onClose: () => void;
}

export const PremiumPaywallModal: React.FC<PremiumPaywallModalProps> = ({
  plans,
  isSignedIn,
  isPremium,
  onSignIn,
  onSubscriptionVerified,
  onClose,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('annual');
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleVerifyOrCheckout = async () => {
    if (!isSignedIn) {
      setStatusMessage('Sign in with Google first to connect your subscription entitlement.');
      onSignIn();
      return;
    }

    setChecking(true);
    setStatusMessage(null);
    try {
      const res = await authFetch('/api/subscriptions/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selectedPlanId }),
      });
      const data = await res.json();
      if (typeof data.active === 'boolean') {
        onSubscriptionVerified?.(data.active);
      }
      if (data.active) {
        setStatusMessage('Your GitaScroll Premium entitlement is active.');
      } else {
        setStatusMessage(
          data.error ||
            'No active Premium entitlement was found for this account yet. Complete a purchase in the mobile app or connect store products in RevenueCat.',
        );
      }
    } catch {
      setStatusMessage('Unable to verify subscription status right now. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="GitaScroll Premium plans"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[#D6AD69]/30 text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D6AD69]/15 text-[#D6AD69] flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold">GitaScroll Premium</h2>
              <p className="text-xs text-[var(--text-muted)]">
                All 700 verses remain free forever · Upgrade for deeper audio, journeys &amp; AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close premium plans"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Free vs Premium clarity */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const selected = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`rounded-2xl p-5 border text-left flex flex-col justify-between gap-4 transition-colors ${
                    selected
                      ? 'border-[#D6AD69] bg-[#D6AD69]/12'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[#D6AD69]/45'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--accent-gold)]">
                        {plan.nameEnglish}
                      </span>
                      {plan.savingsLabel && (
                        <span className="text-[11px] font-medium text-emerald-500">
                          {plan.savingsLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span className="font-display text-3xl font-semibold">
                        ₹{plan.priceInr.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">{plan.periodLabel}</span>
                    </div>
                    <ul className="space-y-1.5 pt-2">
                      {plan.features.map((f) => (
                        <li
                          key={f}
                          className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                        >
                          <Check className="w-3.5 h-3.5 text-[#D6AD69] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </button>
              );
            })}
          </div>

          {statusMessage && (
            <div className="rounded-2xl p-4 bg-[var(--bg-canvas)] border border-[#D6AD69]/30 text-xs text-[var(--text-secondary)] leading-relaxed">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <ShieldCheck className="w-4 h-4 text-[#D6AD69] shrink-0" />
              <span>
                Server-verified entitlements via RevenueCat (Android Play &amp; Apple App Store)
              </span>
            </div>

            <button
              type="button"
              disabled={checking || isPremium}
              onClick={() => void handleVerifyOrCheckout()}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm hover:bg-[#e5c182] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isPremium
                ? 'Premium Active'
                : checking
                  ? 'Verifying Entitlement...'
                  : 'Verify / Continue with RevenueCat'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
