# Bluenode Q&A Season NFT DApp (MVP)

Monorepo containing:
- apps/api: Express + Prisma (SQLite) backend for Q&A, profile, and redeem
- apps/web: Next.js frontend with Solana wallet adapter (Devnet)

## Getting Started

Prereqs:
- Node.js 18+
- pnpm or npm

Install deps (from repo root):

```bash
# using npm workspaces
npm install
```

Environment variables:
- Create `apps/api/.env` with:

```
DATABASE_URL="file:./dev.db"
PORT=4000
RPC_ENDPOINT="https://api.devnet.solana.com"
MINT_AUTHORITY_SECRET_KEY="[base58 or JSON array keypair for Devnet]"
COLLECTION_MINT_ADDRESS="[optional, for collection verification later]"
```

DB setup:

```bash
# generate prisma client and create SQLite db
npm --prefix apps/api run prisma:generate
npm --prefix apps/api run prisma:migrate -- --name init
```

Run dev:

```bash
# terminal 1 (API)
npm run dev:api
# terminal 2 (Web)
cd apps/web && npm install && npm run dev
```

Web runs at http://localhost:3000, API at http://localhost:4000.

## API Highlights
- POST `/nonce`: issues one-time nonce
- GET `/me/:wallet`: season summary (totalAnswers, eligibleTier, redeemedTiers)
- POST `/answers`: create answer (updates aggregation)
- POST `/redeem`: verifies message `redeem:{tier}|{season}|{nonce}|{timestamp}` (5 min TTL), duplicate protection, mint stub

## Next Steps
- Integrate Metaplex JS SDK for actual NFT mint (Devnet)
- Add Backpack/OKX adapters on web
- Implement questions feed & answer UI
- Leaderboard API & page
- Moderation & rate limiting rules per spec




