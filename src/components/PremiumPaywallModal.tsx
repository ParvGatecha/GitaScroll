// src/components/PremiumPaywallModal.tsx
import React, { useState } from 'react';
import { Check, Crown, Loader2, ShieldCheck, X } from 'lucide-react';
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

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      window.setTimeout(() => resolve(Boolean(window.Razorpay)), 3500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface PremiumPaywallModalProps {
  plans: SubscriptionPlanItem[];
  isSignedIn: boolean;
  isPremium: boolean;
  userEmail?: string;
  userName?: string;
  onSignIn: () => void;
  onSubscriptionVerified?: (active: boolean) => void;
  onClose: () => void;
}

export const PremiumPaywallModal: React.FC<PremiumPaywallModalProps> = ({
  plans,
  isSignedIn,
  isPremium,
  userEmail,
  userName,
  onSignIn,
  onSubscriptionVerified,
  onClose,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('annual');
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'success' | 'error'>('info');

  const [checkoutMode, setCheckoutMode] = useState<'test' | 'live' | 'unconfigured' | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch('/api/subscriptions/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { checkout?: { mode?: 'test' | 'live' | 'unconfigured' } } | null) => {
        if (active && d?.checkout?.mode) setCheckoutMode(d.checkout.mode);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];

  const handleCheckout = async () => {
    if (!isSignedIn) {
      setStatusTone('info');
      setStatusMessage('Sign in with Google first so your Premium access syncs across all devices.');
      onSignIn();
      return;
    }

    setChecking(true);
    setStatusMessage(null);
    setStatusTone('info');

    try {
      const orderRes = await authFetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selectedPlanId }),
      });
      const orderData = (await orderRes.json()) as {
        configured?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        error?: string;
        plan?: { id: string; nameEnglish: string; priceInr: number; periodLabel: string };
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
        setStatusTone(orderData.configured === false ? 'info' : 'error');
        setStatusMessage(
          orderData.error ||
            'Razorpay checkout is not ready yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Amplify to enable UPI & Card payments.',
        );
        setChecking(false);
        return;
      }

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        setStatusTone('error');
        setStatusMessage('Could not load Razorpay Checkout. Check your internet connection and try again.');
        setChecking(false);
        return;
      }

      const currentOrderId = orderData.orderId;
      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Sarathi',
        description: `${orderData.plan?.nameEnglish ?? selectedPlan?.nameEnglish ?? 'Premium'} (${orderData.plan?.periodLabel ?? ''})`,
        order_id: currentOrderId,
        prefill: {
          name: userName || undefined,
          email: userEmail || undefined,
        },
        theme: {
          color: '#D6AD69',
          backdrop_color: 'rgba(16, 27, 48, 0.82)',
        },
        handler: async (response: RazorpayCheckoutResponse) => {
          setChecking(true);
          setStatusTone('info');
          setStatusMessage('Confirming your payment securely...');
          try {
            const verifyRes = await authFetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...response,
                planId: selectedPlanId,
              }),
            });
            const verifyData = (await verifyRes.json()) as { active?: boolean; error?: string };
            if (verifyRes.ok && verifyData.active) {
              setStatusTone('success');
              setStatusMessage('Payment confirmed! Sarathi Premium is now active on all your devices.');
              onSubscriptionVerified?.(true);
            } else {
              setStatusTone('error');
              setStatusMessage(
                verifyData.error || 'Payment could not be verified. If debited, it will sync automatically shortly.',
              );
            }
          } catch {
            setStatusTone('error');
            setStatusMessage('Could not confirm payment right now. Please contact support if charged.');
          } finally {
            setChecking(false);
          }
        },
        modal: {
          ondismiss: () => {
            setChecking(false);
            void authFetch('/api/payments/razorpay/fail', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: currentOrderId,
                reason: 'Checkout modal closed before completion.',
              }),
            }).catch(() => {});
          },
        },
      });

      rzp.on('payment.failed', (resp) => {
        const desc = resp.error?.description || 'Payment failed or was cancelled. Please try again.';
        setStatusTone('error');
        setStatusMessage(desc);
        setChecking(false);
        void authFetch('/api/payments/razorpay/fail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: currentOrderId,
            reason: desc,
          }),
        }).catch(() => {});
      });

      rzp.open();
    } catch {
      setStatusTone('error');
      setStatusMessage('Unable to start checkout right now. Please try again.');
      setChecking(false);
    }
  };

  const toneClass =
    statusTone === 'success'
      ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300'
      : statusTone === 'error'
        ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
        : 'border-[#D6AD69]/30 bg-[var(--bg-canvas)] text-[var(--text-secondary)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sarathi Premium plans"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[#D6AD69]/30 text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D6AD69]/15 text-[#D6AD69] flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold">Sarathi Premium</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Free includes all 701 verses, 3 Ask Krishna messages/day &amp; no Live Voice Call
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
          <div
            className={`grid grid-cols-1 gap-4 ${
              plans.length === 2
                ? 'md:grid-cols-2'
                : plans.length === 4
                  ? 'md:grid-cols-2 lg:grid-cols-4'
                  : 'md:grid-cols-3'
            }`}
          >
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
            <div className={`rounded-2xl p-4 border text-xs leading-relaxed ${toneClass}`}>
              {statusMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <ShieldCheck className="w-4 h-4 text-[#D6AD69] shrink-0" />
              <span>
                {checkoutMode === 'test'
                  ? 'Razorpay Test Mode · INR (no real charge)'
                  : checkoutMode === 'live'
                    ? 'Razorpay Secure · Live UPI, GPay, PhonePe, Cards & Netbanking'
                    : 'Secured by Razorpay · UPI, GPay, PhonePe, Cards & Netbanking'}
              </span>
            </div>

            <button
              type="button"
              disabled={checking || isPremium}
              onClick={() => void handleCheckout()}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm hover:bg-[#e5c182] disabled:opacity-50 transition-colors whitespace-nowrap flex items-center justify-center gap-2"
            >
              {checking && <Loader2 className="w-4 h-4 animate-spin" />}
              {isPremium
                ? 'Premium Active'
                : checking
                  ? 'Opening Razorpay...'
                  : selectedPlan
                    ? `Pay ₹${selectedPlan.priceInr.toLocaleString('en-IN')} with Razorpay`
                    : 'Continue with Razorpay'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
