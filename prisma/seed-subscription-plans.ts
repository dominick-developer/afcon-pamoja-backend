import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type PlanKey = 'Free' | 'Silver' | 'Gold' | 'Diamond';

const DEFAULT_PRICES: Record<string, Record<PlanKey, number>> = {
  // Starter prices in major currency units. Override with
  // SUBSCRIPTION_PLAN_PRICES_JSON before production launch.
  TZS: { Free: 0, Silver: 15000, Gold: 35000, Diamond: 75000 },
  KES: { Free: 0, Silver: 500, Gold: 1200, Diamond: 2500 },
  UGX: { Free: 0, Silver: 15000, Gold: 35000, Diamond: 75000 },
};

const FEATURES: Record<PlanKey, Prisma.InputJsonObject> = {
  Free: {
    description: 'Start selling and manage a basic business profile.',
    limits: { branches: 1, products: 5, staff: 1, monthlyPromotions: 0, photosPerProduct: 3 },
    features: {
      businessProfile: true, marketplaceListing: true, orderManagement: true,
      bookingManagement: false, inventoryManagement: false, basicAnalytics: true,
      advancedAnalytics: false, marketingCampaigns: false, dataExport: false,
      apiAccess: false, prioritySupport: false,
    },
  },
  Silver: {
    description: 'For small businesses growing their online presence.',
    limits: { branches: 1, products: 50, staff: 3, monthlyPromotions: 2, photosPerProduct: 5 },
    features: {
      businessProfile: true, marketplaceListing: true, orderManagement: true,
      bookingManagement: true, inventoryManagement: true, basicAnalytics: true,
      advancedAnalytics: false, marketingCampaigns: false, dataExport: false,
      apiAccess: false, prioritySupport: false,
    },
  },
  Gold: {
    description: 'For established businesses managing a larger catalogue and team.',
    limits: { branches: 3, products: 250, staff: 10, monthlyPromotions: 10, photosPerProduct: 10 },
    features: {
      businessProfile: true, marketplaceListing: true, orderManagement: true,
      bookingManagement: true, inventoryManagement: true, basicAnalytics: true,
      advancedAnalytics: true, marketingCampaigns: true, dataExport: true,
      apiAccess: false, prioritySupport: true,
    },
  },
  Diamond: {
    description: 'For high-volume businesses that need the complete management toolkit.',
    limits: { branches: -1, products: -1, staff: -1, monthlyPromotions: 50, photosPerProduct: 20 },
    features: {
      businessProfile: true, marketplaceListing: true, orderManagement: true,
      bookingManagement: true, inventoryManagement: true, basicAnalytics: true,
      advancedAnalytics: true, marketingCampaigns: true, dataExport: true,
      apiAccess: true, prioritySupport: true, dedicatedSupport: true,
    },
  },
};

function getPrices(): Record<string, Partial<Record<PlanKey, number>>> {
  const raw = process.env.SUBSCRIPTION_PLAN_PRICES_JSON;
  if (!raw) return DEFAULT_PRICES;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    const merged: Record<string, Partial<Record<PlanKey, number>>> = { ...DEFAULT_PRICES };
    for (const [currency, values] of Object.entries(parsed)) {
      if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error();
      merged[currency] = { ...(merged[currency] ?? {}), ...(values as Partial<Record<PlanKey, number>>) };
    }
    return merged;
  } catch {
    throw new Error('SUBSCRIPTION_PLAN_PRICES_JSON must be a JSON object keyed by currency code and plan name');
  }
}

export async function seedSubscriptionPlans() {
  const currencies = await prisma.currency.findMany({ where: { isActive: true }, select: { code: true } });
  const prices = getPrices();

  for (const currency of currencies) {
    const currencyPrices = prices[currency.code];
    if (!currencyPrices) continue;
    for (const name of Object.keys(FEATURES) as PlanKey[]) {
      const price = currencyPrices[name];
      if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
        throw new Error(`Missing or invalid ${name} price for ${currency.code}; configure SUBSCRIPTION_PLAN_PRICES_JSON`);
      }
      await prisma.subscriptionPlan.upsert({
        where: { name_currencyCode_billingPeriod: { name, currencyCode: currency.code, billingPeriod: 'monthly' } },
        update: { price, features: FEATURES[name], isActive: true },
        create: { name, price, currencyCode: currency.code, billingPeriod: 'monthly', features: FEATURES[name], isActive: true },
      });
    }
  }
  console.log('Subscription plans seeded for active currencies.');
}

if (require.main === module) {
  seedSubscriptionPlans().catch((error) => {
    console.error('Subscription plan seed failed:', error);
    process.exit(1);
  }).finally(() => prisma.$disconnect());
}
