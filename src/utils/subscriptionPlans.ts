// src/utils/subscriptionPlans.ts
// Shared pricing ladder & feature-limit configuration for Sarathi (Option A).
// Single source of truth imported by server routes, DB repository, client UI, and unit tests.

export type PaidPlanId = 'monthly' | 'quarterly' | 'annual';
export type PlanTierId = 'free' | PaidPlanId;

export interface SubscriptionPlanConfig {
  id: PaidPlanId;
  productId: string;
  nameEnglish: string;
  nameHindi: string;
  priceInr: number;
  durationDays: number;
  periodLabel: string;
  savingsLabel: string;
  popular?: boolean;
  aiDailyLimit: number;
  liveCallEnabled: boolean;
  liveCallDailyMinutes: number;
  features: string[];
}

export interface PlanEntitlementLimits {
  planId: PlanTierId;
  isPremium: boolean;
  aiDailyLimit: number;
  liveCallEnabled: boolean;
  liveCallDailyMinutes: number;
}

export const FREE_TIER_LIMITS: PlanEntitlementLimits = {
  planId: 'free',
  isPremium: false,
  aiDailyLimit: 3,
  liveCallEnabled: false,
  liveCallDailyMinutes: 0,
};

export const SUBSCRIPTION_PLANS: SubscriptionPlanConfig[] = [
  {
    id: 'monthly',
    productId: 'gitascroll_premium_monthly',
    nameEnglish: 'Monthly Seeker',
    nameHindi: 'मासिक साधक',
    priceInr: 99,
    durationDays: 30,
    periodLabel: '/ month',
    savingsLabel: '',
    aiDailyLimit: 30,
    liveCallEnabled: true,
    liveCallDailyMinutes: 10,
    features: [
      '30 Ask Krishna messages / day (10× Free)',
      'Live Voice Call with Krishna (10 min / day)',
      'Full Sanskrit, Hindi & English recitations',
      'All 5 themed journeys including 18-Day Gita',
      'Unlimited private reflections & cloud sync',
    ],
  },
  {
    id: 'quarterly',
    productId: 'gitascroll_premium_quarterly',
    nameEnglish: 'Quarterly Sadhak',
    nameHindi: 'त्रैमासिक साधक',
    priceInr: 239,
    durationDays: 90,
    periodLabel: '/ 3 months',
    savingsLabel: 'Save 20%',
    aiDailyLimit: 45,
    liveCallEnabled: true,
    liveCallDailyMinutes: 15,
    features: [
      'Everything in Monthly Seeker (~₹80 / month)',
      '45 Ask Krishna messages / day',
      'Live Voice Call with Krishna (15 min / day)',
      'Priority access to new voice styles',
      'Offline-ready chapter collections',
    ],
  },
  {
    id: 'annual',
    productId: 'gitascroll_premium_annual',
    nameEnglish: 'Annual Devotee',
    nameHindi: 'वार्षिक साधक',
    priceInr: 799,
    durationDays: 365,
    periodLabel: '/ year',
    savingsLabel: 'Save 33%',
    popular: true,
    aiDailyLimit: 60,
    liveCallEnabled: true,
    liveCallDailyMinutes: 30,
    features: [
      'Everything in Quarterly Sadhak (~₹67 / month)',
      '60 Ask Krishna messages / day',
      'Live Voice Call with Krishna (30 min / day)',
      'Early access to new commentaries & themes',
      'Best value for daily Gita practice',
    ],
  },
];

export function getPlanById(planId: string): SubscriptionPlanConfig | undefined {
  return SUBSCRIPTION_PLANS.find((plan) => plan.id === planId);
}

export function getPlanDurationDays(planId: string): number | null {
  if (planId === 'lifetime') return null; // Legacy already-paid records only
  const plan = getPlanById(planId);
  return plan ? plan.durationDays : 30;
}

export function getPlanLimitsByEntitlement(
  isPremium: boolean,
  entitlementId?: string | null,
): PlanEntitlementLimits {
  if (!isPremium) {
    return FREE_TIER_LIMITS;
  }

  const normalized = (entitlementId || '').trim().toLowerCase();
  if (normalized.includes('annual') || normalized === 'gitascroll_premium_lifetime') {
    const annual = SUBSCRIPTION_PLANS[2];
    return {
      planId: 'annual',
      isPremium: true,
      aiDailyLimit: annual.aiDailyLimit,
      liveCallEnabled: true,
      liveCallDailyMinutes: annual.liveCallDailyMinutes,
    };
  }
  if (normalized.includes('quarterly')) {
    const quarterly = SUBSCRIPTION_PLANS[1];
    return {
      planId: 'quarterly',
      isPremium: true,
      aiDailyLimit: quarterly.aiDailyLimit,
      liveCallEnabled: true,
      liveCallDailyMinutes: quarterly.liveCallDailyMinutes,
    };
  }

  const monthly = SUBSCRIPTION_PLANS[0];
  return {
    planId: 'monthly',
    isPremium: true,
    aiDailyLimit: monthly.aiDailyLimit,
    liveCallEnabled: true,
    liveCallDailyMinutes: monthly.liveCallDailyMinutes,
  };
}
