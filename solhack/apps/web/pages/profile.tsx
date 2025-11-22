// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const process: any;
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useEffect, useMemo, useState } from 'react';
import bs58 from 'bs58';

type Profile = {
  wallet: string;
  season: string;
  totalAnswers: number;
  highestTier: number;
  eligibleTier: number;
  redeemedTiers: number[];
};

const API = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:4000';

export default function ProfilePage() {
  const { publicKey, signMessage } = useWallet();
  const wallet = useMemo(() => publicKey?.toBase58() || '', [publicKey]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    if (!wallet) return;
    fetch(`${API}/me/${wallet}`).then(r => r.json()).then(setProfile).catch(() => setProfile(null));
  }, [wallet]);

  async function handleRedeem() {
    if (!wallet || !profile || !signMessage) return;
    setRedeeming(true);
    try {
      const nonceRes = await fetch(`${API}/nonce`, { method: 'POST' });
      const { nonce } = await nonceRes.json();
      const timestamp = Date.now();
      const message = `redeem:${profile.eligibleTier}|${profile.season}|${nonce}|${timestamp}`;
      const encoded = new TextEncoder().encode(message);
      const sig = await signMessage!(encoded);
      const signature = bs58.encode(sig);

      const res = await fetch(`${API}/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet, tier: profile.eligibleTier, season: profile.season, nonce, timestamp, signature })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Redeem failed');
      alert(`Minted! tx=${data.tx}`);
      const fresh = await fetch(`${API}/me/${wallet}`).then(r => r.json());
      setProfile(fresh);
    } catch (e: any) {
      alert(e.message || 'Redeem error');
    } finally {
      setRedeeming(false);
    }
  }

  const canRedeem = !!profile && profile.eligibleTier > 0 && !profile.redeemedTiers.includes(profile.eligibleTier);

  return (
    <main style={{ padding: 20, maxWidth: 720, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Profile</h1>
        <WalletMultiButton />
      </header>
      {!wallet && <p style={{ marginTop: 24 }}>Connect wallet to view your season progress.</p>}
      {wallet && (
        <section style={{ marginTop: 24 }}>
          {!profile ? (
            <p>Loading...</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              <div><b>Season</b>: {profile.season}</div>
              <div><b>Total Answers</b>: {profile.totalAnswers}</div>
              <div><b>Eligible Tier</b>: {profile.eligibleTier}</div>
              <div><b>Redeemed</b>: {profile.redeemedTiers.join(', ') || 'None'}</div>
              <button disabled={!canRedeem || redeeming} onClick={handleRedeem}>
                {redeeming ? 'Redeeming...' : 'Redeem NFT'}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}


