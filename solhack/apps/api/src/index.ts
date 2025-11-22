import 'dotenv/config';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const process: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const console: any;
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import nacl from 'tweetnacl';
import { decodeUTF8 } from 'tweetnacl-util';
import bs58 from 'bs58';
import { getMetadataUriFor } from './config/metadata.js';

const prisma = new PrismaClient();
const app = express();

app.use(express.json());
app.use(cors());
app.use(helmet());

const limiter = rateLimit({ windowMs: 60_000, max: 120 });
app.use(limiter);

const PORT = Number(process.env.PORT || 4000);

// Tiers: 1/5/10/20 answers
const TIER_THRESHOLDS = [0, 1, 5, 10, 20];

function seasonNow(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1; // 1-12
  // H1: Mar-Aug (3-8), H2: Sep-Feb (9-12,1-2)
  const half = month >= 3 && month <= 8 ? 'H1' : 'H2';
  return `S${half}-${year}${half === 'H2' ? '' : ''}`.replace('S', 'S');
}

function currentSeasonLabel(d = new Date()): string {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  // Map to spec examples like S2-2025H2; we will use S1-YYYYH1 or S2-YYYYH2
  const isH1 = m >= 3 && m <= 8;
  const labelHalf = isH1 ? 'S1' : 'S2';
  const half = isH1 ? 'H1' : 'H2';
  return `${labelHalf}-${y}${half}`;
}

function tierFromAnswers(total: number): number {
  let tier = 0;
  for (let i = 0; i < TIER_THRESHOLDS.length; i++) {
    if (total >= TIER_THRESHOLDS[i]) tier = i;
  }
  return tier; // 0..4
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Nonce issue (5 min expiry implied by consumer)
app.post('/nonce', async (_req: Request, res: Response) => {
  const nonce = randomUUID();
  await prisma.nonce.create({ data: { nonce } });
  res.json({ nonce, expiresInMs: 5 * 60 * 1000 });
});

// Verify signature helper
function verifySignature(message: string, signatureBase58: string, publicKeyBase58: string): boolean {
  try {
    const sig = bs58.decode(signatureBase58);
    const pub = bs58.decode(publicKeyBase58);
    const msg = decodeUTF8(message);
    return nacl.sign.detached.verify(msg, sig, pub);
  } catch {
    return false;
  }
}

// Profile
app.get('/me/:wallet', async (req: Request, res: Response) => {
  const wallet = String(req.params.wallet);
  const user = await prisma.user.findUnique({ where: { wallet } });
  const totalAnswers = user?.totalAnswers ?? 0;
  const highestTier = user?.highestTier ?? 0;
  const season = currentSeasonLabel();
  const redemptions = await prisma.redemption.findMany({ where: { wallet, season } });
  const redeemedTiers = redemptions.map((r: { tier: number }) => r.tier);
  const eligibleTier = tierFromAnswers(totalAnswers);
  res.json({ wallet, season, totalAnswers, highestTier, eligibleTier, redeemedTiers });
});

// Answer create (simplified; content moderation omitted here)
app.post('/answers', async (req: Request, res: Response) => {
  const { wallet, questionId, body } = req.body as { wallet: string, questionId: number, body: string };
  if (!wallet || !questionId || !body) return res.status(400).json({ error: 'Missing fields' });

  const answer = await prisma.answer.create({ data: { wallet, questionId, body } });

  // Aggregate answers to user
  const count = await prisma.answer.count({ where: { wallet } });
  const newTier = tierFromAnswers(count);
  await prisma.user.upsert({
    where: { wallet },
    update: { totalAnswers: count, highestTier: Math.max(newTier, 0) },
    create: { wallet, totalAnswers: count, highestTier: newTier }
  });

  res.json({ ok: true, answerId: answer.id, totalAnswers: count, newTier });
});

// Redeem (server verifies signed message and mints NFT)
app.post('/redeem', async (req: Request, res: Response) => {
  const { wallet, tier, season, nonce, timestamp, signature } = req.body as {
    wallet: string; tier: number; season: string; nonce: string; timestamp: number; signature: string;
  };

  if (!wallet || typeof tier !== 'number' || !season || !nonce || !timestamp || !signature) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  // Expiry check (5 minutes)
  const now = Date.now();
  if (Math.abs(now - timestamp) > 5 * 60 * 1000) {
    return res.status(400).json({ error: 'Signature expired' });
  }

  // Nonce one-time use
  const nonceRow = await prisma.nonce.findUnique({ where: { nonce } });
  if (!nonceRow) return res.status(400).json({ error: 'Invalid nonce' });
  await prisma.nonce.delete({ where: { nonce } });

  // Verify message
  const message = `redeem:${tier}|${season}|${nonce}|${timestamp}`;
  const ok = verifySignature(message, signature, wallet);
  if (!ok) return res.status(400).json({ error: 'Invalid signature' });

  // Eligibility & duplicate check
  const user = await prisma.user.findUnique({ where: { wallet } });
  const total = user?.totalAnswers ?? 0;
  const eligibleTier = tierFromAnswers(total);
  if (tier < 1 || tier > eligibleTier) {
    return res.status(403).json({ error: 'Not eligible for requested tier' });
  }

  const exists = await prisma.redemption.findUnique({
    where: { wallet_season_tier: { wallet, season, tier } }
  });
  if (exists) return res.status(409).json({ error: 'Already redeemed this tier this season' });

  // Resolve metadata URI for season/tier
  const metadataUri = getMetadataUriFor(season, tier as any);
  if (!metadataUri) {
    return res.status(500).json({ error: 'Metadata URI not configured for season/tier' });
  }

  // Mint NFT (stub to be replaced with Metaplex SDK)
  // TODO: Integrate Metaplex JS SDK and server-held mint authority
  const fakeMint = `mint_${randomUUID()}`;
  const fakeTx = `tx_${randomUUID()}`;

  const redemption = await prisma.redemption.create({
    data: { wallet, season, tier, mint: fakeMint, tx: fakeTx }
  });

  res.json({ ok: true, mint: redemption.mint, tx: redemption.tx, metadataUri });
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on :${PORT}`);
});


