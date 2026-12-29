import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import express from 'express';
import Stripe from 'stripe';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import {
  GAME_PASS_EXCLUSIVE_SKINS,
  GAME_PASS_PLANS,
  GAME_PASS_PLAN_ORDER,
  GamePassPlanId,
  GamePassStatus,
  PaymentMode,
} from '../shared/gamePass.ts';

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const SESSION_ID_RE = /^cs_(test|live)_[a-zA-Z0-9_]+$/;
const UID_RE = /^[a-zA-Z0-9_-]{4,128}$/;
const PACKAGE_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
const PLAY_TOKEN_RE = /^[a-zA-Z0-9._\-:]{12,2048}$/;
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const PLAY_API_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

interface StoredEntitlement {
  uid: string;
  planId: GamePassPlanId;
  expiresAt: number;
  purchasedAt: number;
  lastSessionId: string;
  mode: 'live' | 'test';
  pendingBonusCash: number;
  unlockedSkins: string[];
  updatedAt: number;
}

interface GamePassStore {
  entitlements: Record<string, StoredEntitlement>;
  processedSessions: Record<
    string,
    { uid: string; planId: GamePassPlanId; mode: 'live' | 'test'; processedAt: number }
  >;
  processedGooglePlayTokens: Record<
    string,
    { uid: string; planId: GamePassPlanId; productId: string; processedAt: number }
  >;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'gamepass-store.json');

function loadStore(): GamePassStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { entitlements: {}, processedSessions: {}, processedGooglePlayTokens: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<GamePassStore>;
    return {
      entitlements: parsed.entitlements && typeof parsed.entitlements === 'object' ? parsed.entitlements : {},
      processedSessions:
        parsed.processedSessions && typeof parsed.processedSessions === 'object'
          ? parsed.processedSessions
          : {},
      processedGooglePlayTokens:
        parsed.processedGooglePlayTokens && typeof parsed.processedGooglePlayTokens === 'object'
          ? parsed.processedGooglePlayTokens
          : {},
    };
  } catch {
    return { entitlements: {}, processedSessions: {}, processedGooglePlayTokens: {} };
  }
}

function saveStore(store: GamePassStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const resolved = path.resolve(STORE_PATH);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  const tmpPath = path.resolve(DATA_DIR, `gamepass-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, resolved);
}

let store: GamePassStore = loadStore();

// Cache Google public x509 certs for Firebase ID token RS256 verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public certs (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) * 1000 : 3600 * 1000;
  cachedCerts = certs;
  certsExpiresAt = now + ttlMs;
  return certs;
}

function base64UrlDecode(input: string): Buffer {
  const padLen = (4 - (input.length % 4)) % 4;
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(normalized, 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
}

async function verifyFirebaseIdToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
      return null;
    }

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = base64UrlDecode(parts[2]);
    if (!verifier.verify(cert, signature)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (typeof payload.sub !== 'string' || !UID_RE.test(payload.sub)) return null;
    if (payload.email_verified !== true || typeof payload.email !== 'string') return null;

    return { uid: payload.sub, email: payload.email.slice(0, 254) };
  } catch {
    return null;
  }
}

function getStripeKey(): string {
  return (process.env.STRIPE_SECRET_KEY || '').trim();
}

function getPaymentMode(): PaymentMode {
  const key = getStripeKey();
  if (!key) return 'unconfigured';
  if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) return 'live';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return 'unconfigured';
}

function getStripeClient(): Stripe | null {
  const key = getStripeKey();
  const mode = getPaymentMode();
  if (!key || mode === 'unconfigured') return null;
  return new Stripe(key);
}

function resolveSafeOrigin(req: Request): string | null {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fall through to host header check
    }
  }

  const forwardedHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!forwardedHost || !/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(forwardedHost)) {
    return null;
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').toString().split(',')[0].trim();
  const proto = forwardedProto === 'http' ? 'http' : 'https';
  return `${proto}://${forwardedHost}`;
}

function getGooglePlayConfig(): {
  packageName: string;
  clientEmail: string;
  privateKey: string;
} | null {
  const packageName = (process.env.GOOGLE_PLAY_PACKAGE_NAME || '').trim();
  const rawJson = (process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || '').trim();
  if (!packageName || !PACKAGE_NAME_RE.test(packageName) || !rawJson) {
    return null;
  }
  try {
    const parsed = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
    };
    if (
      typeof parsed.client_email === 'string' &&
      parsed.client_email.includes('@') &&
      typeof parsed.private_key === 'string' &&
      parsed.private_key.includes('BEGIN PRIVATE KEY')
    ) {
      return {
        packageName,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function isGooglePlayConfigured(): boolean {
  return getGooglePlayConfig() !== null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

let cachedPlayAccessToken: { token: string; expiresAt: number } | null = null;

async function getGooglePlayAccessToken(cfg: {
  clientEmail: string;
  privateKey: string;
}): Promise<string> {
  if (cachedPlayAccessToken && cachedPlayAccessToken.expiresAt > Date.now()) {
    return cachedPlayAccessToken.token;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: PLAY_API_SCOPE,
      aud: GOOGLE_OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status})`);
  }
  const tokenData = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenData.access_token) {
    throw new Error('Missing Google OAuth access token');
  }
  const ttlSec = Math.max(120, Math.min(3500, Number(tokenData.expires_in ?? 3600) - 180));
  cachedPlayAccessToken = {
    token: tokenData.access_token,
    expiresAt: Date.now() + ttlSec * 1000,
  };
  return tokenData.access_token;
}

function buildStatusForUser(uid: string): GamePassStatus {
  const paymentMode = getPaymentMode();
  const stripeConfigured = paymentMode !== 'unconfigured';
  const googlePlayConfigured = isGooglePlayConfigured();
  const ent = store.entitlements[uid];
  const now = Date.now();
  const active = Boolean(ent && ent.expiresAt > now);
  const daysLeft = active && ent ? Math.max(1, Math.ceil((ent.expiresAt - now) / 86_400_000)) : 0;

  return {
    active,
    planId: active && ent ? ent.planId : null,
    expiresAt: active && ent ? ent.expiresAt : null,
    daysLeft,
    bonusCashToClaim: ent ? Math.max(0, ent.pendingBonusCash) : 0,
    unlockedSkins: active && ent ? [...ent.unlockedSkins] : [],
    stripeConfigured,
    googlePlayConfigured,
    paymentMode,
  };
}

function activateFromPaidSession(
  sessionId: string,
  uid: string,
  planId: GamePassPlanId,
  mode: 'live' | 'test'
): { applied: boolean; status: GamePassStatus } {
  if (store.processedSessions[sessionId]) {
    return { applied: false, status: buildStatusForUser(uid) };
  }

  const plan = GAME_PASS_PLANS[planId];
  const now = Date.now();
  const durationMs = plan.durationDays * 86_400_000;
  const existing = store.entitlements[uid];
  const baseExpiry = existing && existing.expiresAt > now ? existing.expiresAt : now;

  store.entitlements[uid] = {
    uid,
    planId,
    purchasedAt: existing?.purchasedAt ?? now,
    expiresAt: baseExpiry + durationMs,
    lastSessionId: sessionId,
    mode,
    pendingBonusCash: (existing?.pendingBonusCash ?? 0) + plan.bonusCash,
    unlockedSkins: Array.from(new Set([...(existing?.unlockedSkins ?? []), ...GAME_PASS_EXCLUSIVE_SKINS])),
    updatedAt: now,
  };
  store.processedSessions[sessionId] = {
    uid,
    planId,
    mode,
    processedAt: now,
  };
  saveStore(store);

  return { applied: true, status: buildStatusForUser(uid) };
}

function activateFromGooglePlay(
  tokenHash: string,
  uid: string,
  planId: GamePassPlanId,
  productId: string
): { applied: boolean; status: GamePassStatus } {
  if (store.processedGooglePlayTokens[tokenHash]) {
    return { applied: false, status: buildStatusForUser(uid) };
  }

  const plan = GAME_PASS_PLANS[planId];
  const now = Date.now();
  const durationMs = plan.durationDays * 86_400_000;
  const existing = store.entitlements[uid];
  const baseExpiry = existing && existing.expiresAt > now ? existing.expiresAt : now;

  store.entitlements[uid] = {
    uid,
    planId,
    purchasedAt: existing?.purchasedAt ?? now,
    expiresAt: baseExpiry + durationMs,
    lastSessionId: `gp_${tokenHash.slice(0, 16)}`,
    mode: 'live',
    pendingBonusCash: (existing?.pendingBonusCash ?? 0) + plan.bonusCash,
    unlockedSkins: Array.from(new Set([...(existing?.unlockedSkins ?? []), ...GAME_PASS_EXCLUSIVE_SKINS])),
    updatedAt: now,
  };
  store.processedGooglePlayTokens[tokenHash] = {
    uid,
    planId,
    productId,
    processedAt: now,
  };
  saveStore(store);

  return { applied: true, status: buildStatusForUser(uid) };
}

function isPlanId(raw: unknown): raw is GamePassPlanId {
  return typeof raw === 'string' && Object.prototype.hasOwnProperty.call(GAME_PASS_PLANS, raw);
}

/**
 * Mounts Stripe raw-body webhook route. MUST be called BEFORE app.use(express.json()).
 */
export function registerStripeWebhookRoute(app: Express): void {
  app.post(
    '/api/stripe/webhook',
    express.raw({ type: 'application/json', limit: '1mb' }),
    (req: Request, res: Response) => {
      const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
      const stripe = getStripeClient();
      if (!stripe || !webhookSecret) {
        res.status(503).json({ error: 'Stripe webhook yapılandırılmadı.' });
        return;
      }

      const sig = req.headers['stripe-signature'];
      if (typeof sig !== 'string' || !sig) {
        res.status(400).json({ error: 'Eksik Stripe-Signature başlığı.' });
        return;
      }

      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(req.body as Buffer, sig, webhookSecret);
      } catch {
        res.status(400).json({ error: 'Geçersiz webhook imzası.' });
        return;
      }

      if (
        event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded'
      ) {
        const session = event.data.object as Stripe.Checkout.Session;
        const uid = session.metadata?.uid;
        const planId = session.metadata?.planId;
        if (
          session.payment_status === 'paid' &&
          typeof uid === 'string' &&
          UID_RE.test(uid) &&
          isPlanId(planId) &&
          SESSION_ID_RE.test(session.id)
        ) {
          const mode: 'live' | 'test' = session.livemode ? 'live' : 'test';
          activateFromPaidSession(session.id, uid, planId, mode);
        }
      }

      res.json({ received: true });
    }
  );
}

/**
 * Mounts authenticated Game Pass checkout & verification routes.
 */
export function registerGamePassRoutes(app: Express): void {
  app.get('/api/gamepass/config', (_req: Request, res: Response) => {
    const paymentMode = getPaymentMode();
    res.json({
      stripeConfigured: paymentMode !== 'unconfigured',
      googlePlayConfigured: isGooglePlayConfigured(),
      paymentMode,
      currency: 'TRY',
      plans: GAME_PASS_PLAN_ORDER.map((id) => GAME_PASS_PLANS[id]),
    });
  });

  app.get('/api/gamepass/status', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({ error: 'Lütfen önce Google hesabınızla giriş yapın.' });
      return;
    }
    res.json(buildStatusForUser(user.uid));
  });

  app.post('/api/gamepass/claim-rewards', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({ error: 'Lütfen önce Google hesabınızla giriş yapın.' });
      return;
    }
    const ent = store.entitlements[user.uid];
    if (!ent || ent.expiresAt <= Date.now()) {
      res.json({ grantedCash: 0, unlockedSkins: [], status: buildStatusForUser(user.uid) });
      return;
    }

    const grantedCash = Math.max(0, ent.pendingBonusCash);
    if (grantedCash > 0) {
      ent.pendingBonusCash = 0;
      ent.updatedAt = Date.now();
      saveStore(store);
    }

    res.json({
      grantedCash,
      unlockedSkins: [...ent.unlockedSkins],
      status: buildStatusForUser(user.uid),
    });
  });

  app.post('/api/gamepass/create-checkout-session', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({ error: 'Satın alma için Google hesabınızla giriş yapmalısınız.' });
      return;
    }

    const stripe = getStripeClient();
    const paymentMode = getPaymentMode();
    if (!stripe || paymentMode === 'unconfigured') {
      res.status(503).json({
        error: 'Gerçek kart ödeme sistemi henüz yapılandırılmadı (STRIPE_SECRET_KEY eksik).',
        code: 'STRIPE_NOT_CONFIGURED',
      });
      return;
    }

    const rawPlanId = req.body?.planId;
    if (!isPlanId(rawPlanId)) {
      res.status(400).json({ error: 'Geçersiz Game Pass paketi seçildi.' });
      return;
    }

    const origin = resolveSafeOrigin(req);
    if (!origin) {
      res.status(400).json({ error: 'Güvenli dönüş adresi doğrulanamadı.' });
      return;
    }

    const plan = GAME_PASS_PLANS[rawPlanId];
    const configuredPriceId = (
      rawPlanId === 'monthly'
        ? process.env.STRIPE_GAMEPASS_MONTHLY_PRICE_ID
        : process.env.STRIPE_GAMEPASS_SEASON_PRICE_ID
    )?.trim();

    try {
      const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
        ? { price: configuredPriceId, quantity: 1 }
        : {
            quantity: 1,
            price_data: {
              currency: plan.currency,
              unit_amount: plan.priceKurus,
              product_data: {
                name: `Kızıl Hat · ${plan.name}`,
                description: plan.description,
              },
            },
          };

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: user.email,
        client_reference_id: user.uid,
        line_items: [lineItem],
        metadata: {
          uid: user.uid,
          planId: plan.id,
        },
        success_url: `${origin}/?gamepass=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?gamepass=cancel`,
      });

      if (!session.url) {
        res.status(500).json({ error: 'Ödeme oturumu bağlantısı oluşturulamadı.' });
        return;
      }

      res.json({
        url: session.url,
        sessionId: session.id,
        mode: paymentMode,
      });
    } catch (err) {
      console.error('Stripe checkout session creation failed:', err instanceof Error ? err.message : 'error');
      res.status(500).json({ error: 'Kart ödeme sayfası başlatılamadı. Lütfen tekrar deneyin.' });
    }
  });

  app.post('/api/gamepass/verify-session', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({ error: 'Ödeme doğrulaması için giriş yapmalısınız.' });
      return;
    }

    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    if (!SESSION_ID_RE.test(sessionId)) {
      res.status(400).json({ error: 'Geçersiz ödeme oturum kimliği.' });
      return;
    }

    // If already processed via webhook or earlier verify call, verify ownership strictly
    const processed = store.processedSessions[sessionId];
    if (processed) {
      if (processed.uid !== user.uid) {
        res.status(403).json({ error: 'Bu ödeme farklı bir hesaba aittir.' });
        return;
      }
      res.json({ verified: true, alreadyProcessed: true, status: buildStatusForUser(user.uid) });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: 'Ödeme sistemi yapılandırılmadığı için doğrulama yapılamadı.' });
      return;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.metadata?.uid !== user.uid && session.client_reference_id !== user.uid) {
        res.status(403).json({ error: 'Bu ödeme oturumu bu hesaba ait değil.' });
        return;
      }
      if (session.payment_status !== 'paid') {
        res.status(409).json({
          verified: false,
          error: 'Ödeme henüz tamamlanmadı veya banka onayı bekleniyor.',
        });
        return;
      }
      const planId = session.metadata?.planId;
      if (!isPlanId(planId)) {
        res.status(400).json({ error: 'Ödeme paket bilgisi geçersiz.' });
        return;
      }

      const mode: 'live' | 'test' = session.livemode ? 'live' : 'test';
      const result = activateFromPaidSession(session.id, user.uid, planId, mode);
      res.json({ verified: true, applied: result.applied, status: result.status });
    } catch (err) {
      console.error('Stripe session verification failed:', err instanceof Error ? err.message : 'error');
      res.status(500).json({ error: 'Ödeme doğrulanırken bir hata oluştu.' });
    }
  });

  app.post('/api/gamepass/google-play/verify', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({ error: 'Google Play ödeme doğrulaması için giriş yapmalısınız.' });
      return;
    }

    const rawPlanId = req.body?.planId;
    const rawProductId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
    const purchaseToken =
      typeof req.body?.purchaseToken === 'string' ? req.body.purchaseToken.trim() : '';

    // Allow matching either by planId or by known Google Play product SKU
    let resolvedPlanId: GamePassPlanId | null = isPlanId(rawPlanId) ? rawPlanId : null;
    if (!resolvedPlanId && rawProductId) {
      for (const id of GAME_PASS_PLAN_ORDER) {
        if (GAME_PASS_PLANS[id].googlePlayProductId === rawProductId) {
          resolvedPlanId = id;
          break;
        }
      }
    }
    if (!resolvedPlanId) {
      res.status(400).json({ error: 'Geçersiz Google Play Game Pass ürünü.' });
      return;
    }
    if (!PLAY_TOKEN_RE.test(purchaseToken)) {
      res.status(400).json({ error: 'Geçersiz Google Play satın alma kodu.' });
      return;
    }

    const plan = GAME_PASS_PLANS[resolvedPlanId];
    const productId = plan.googlePlayProductId;
    const tokenHash = crypto.createHash('sha256').update(purchaseToken).digest('hex');

    // Replay / cross-account protection
    const existing = store.processedGooglePlayTokens[tokenHash];
    if (existing) {
      if (existing.uid !== user.uid) {
        res.status(403).json({ error: 'Bu Google Play satın alımı farklı bir hesaba tanımlanmıştır.' });
        return;
      }
      res.json({ verified: true, alreadyProcessed: true, status: buildStatusForUser(user.uid) });
      return;
    }

    const playCfg = getGooglePlayConfig();
    if (!playCfg) {
      res.status(503).json({
        error:
          'Google Play ödeme doğrulama servisi henüz yapılandırılmadı (GOOGLE_PLAY_PACKAGE_NAME ve GOOGLE_PLAY_SERVICE_ACCOUNT_JSON eksik).',
        code: 'GOOGLE_PLAY_NOT_CONFIGURED',
      });
      return;
    }

    try {
      const accessToken = await getGooglePlayAccessToken(playCfg);
      const baseUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(
        playCfg.packageName
      )}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(
        purchaseToken
      )}`;

      const verifyRes = await fetch(baseUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!verifyRes.ok) {
        res.status(400).json({ error: 'Google Play satın alma kaydı doğrulanamadı.' });
        return;
      }
      const purchase = (await verifyRes.json()) as {
        purchaseState?: number; // 0 = Purchased, 1 = Canceled, 2 = Pending
        acknowledgementState?: number; // 0 = Yet to be acknowledged, 1 = Acknowledged
      };

      if (purchase.purchaseState === 2) {
        res.status(409).json({
          verified: false,
          error: 'Google Play ödemesi onay bekliyor. Tamamlandığında otomatik tanımlanır.',
        });
        return;
      }
      if (purchase.purchaseState !== 0) {
        res.status(400).json({
          verified: false,
          error: 'Bu Google Play satın alımı aktif veya onaylı değil.',
        });
        return;
      }

      const result = activateFromGooglePlay(tokenHash, user.uid, resolvedPlanId, productId);

      // Acknowledge purchase with Google Play so it is not auto-refunded after 3 days
      if (purchase.acknowledgementState === 0) {
        void fetch(`${baseUrl}:acknowledge`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        }).catch(() => {});
      }

      res.json({ verified: true, applied: result.applied, status: result.status });
    } catch (err) {
      console.error(
        'Google Play verification failed:',
        err instanceof Error ? err.message : 'error'
      );
      res.status(500).json({ error: 'Google Play ödemesi doğrulanırken bir hata oluştu.' });
    }
  });
}
