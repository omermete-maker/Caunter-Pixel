import { GAME_PASS_PLANS, GamePassPlanId } from '../shared/gamePass.ts';

const PLAY_BILLING_METHOD = 'https://play.google.com/billing';

interface DigitalGoodsItemDetails {
  itemId: string;
  title: string;
  price: { currency: string; value: string };
}

interface DigitalGoodsPurchaseDetails {
  itemId: string;
  purchaseToken: string;
}

interface DigitalGoodsService {
  getDetails: (itemIds: string[]) => Promise<DigitalGoodsItemDetails[]>;
  listPurchases?: () => Promise<DigitalGoodsPurchaseDetails[]>;
  listPurchaseHistory?: () => Promise<DigitalGoodsPurchaseDetails[]>;
}

interface WindowWithDigitalGoods extends Window {
  getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsService>;
}

export async function getGooglePlayService(): Promise<DigitalGoodsService | null> {
  if (typeof window === 'undefined') return null;
  const w = window as WindowWithDigitalGoods;
  if (typeof w.getDigitalGoodsService !== 'function') return null;
  try {
    return await w.getDigitalGoodsService(PLAY_BILLING_METHOD);
  } catch {
    return null;
  }
}

export async function isGooglePlayBillingAvailable(): Promise<boolean> {
  const svc = await getGooglePlayService();
  return Boolean(svc && typeof window.PaymentRequest === 'function');
}

export type GooglePlayPurchaseResult =
  | { ok: true; purchaseToken: string; productId: string }
  | { ok: false; cancelled?: boolean; error: string };

export async function purchaseWithGooglePlay(
  planId: GamePassPlanId
): Promise<GooglePlayPurchaseResult> {
  const service = await getGooglePlayService();
  if (!service || typeof window.PaymentRequest !== 'function') {
    return {
      ok: false,
      error: 'Google Play ödeme servisi bu tarayıcıda kullanılamıyor. Lütfen Android uygulamasını açın veya kartla ödeyin.',
    };
  }

  const plan = GAME_PASS_PLANS[planId];
  const sku = plan.googlePlayProductId;

  try {
    const detailsList = await service.getDetails([sku]);
    if (!detailsList || detailsList.length === 0) {
      return {
        ok: false,
        error: `Google Play Console üzerinde "${sku}" ürünü bulunamadı veya henüz aktif edilmedi.`,
      };
    }
    const item = detailsList[0];

    const paymentMethods: PaymentMethodData[] = [
      {
        supportedMethods: PLAY_BILLING_METHOD,
        data: { sku },
      },
    ];
    const paymentDetails: PaymentDetailsInit = {
      total: {
        label: `Kızıl Hat · ${plan.name}`,
        amount: {
          currency: item.price.currency || 'TRY',
          value: item.price.value || (plan.priceKurus / 100).toFixed(2),
        },
      },
    };

    const request = new PaymentRequest(paymentMethods, paymentDetails);
    const response = await request.show();
    const { purchaseToken } = (response.details || {}) as { purchaseToken?: string };

    if (typeof purchaseToken !== 'string' || !purchaseToken.trim()) {
      await response.complete('fail');
      return { ok: false, error: 'Google Play ödeme doğrulama kodu alınamadı.' };
    }

    await response.complete('success');
    return { ok: true, purchaseToken: purchaseToken.trim(), productId: sku };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError' || name === 'NotAllowedError') {
      return { ok: false, cancelled: true, error: 'Google Play ödeme işlemi iptal edildi.' };
    }
    return {
      ok: false,
      error: 'Google Play ödeme penceresi başlatılamadı. Lütfen tekrar deneyin.',
    };
  }
}

export async function listExistingGooglePlayPurchases(): Promise<
  Array<{ itemId: string; purchaseToken: string }>
> {
  const service = await getGooglePlayService();
  if (!service || typeof service.listPurchases !== 'function') return [];
  try {
    const list = await service.listPurchases();
    return list.filter(
      (item): item is DigitalGoodsPurchaseDetails =>
        typeof item?.itemId === 'string' && typeof item?.purchaseToken === 'string'
    );
  } catch {
    return [];
  }
}
