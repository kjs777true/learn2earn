import Link from 'next/link';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

export default function Home() {
  return (
    <main style={{ padding: 20, maxWidth: 880, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Bluenode Q&A</h1>
        <WalletMultiButton />
      </header>
      <nav style={{ marginTop: 16, display: 'flex', gap: 12 }}>
        <Link href="/profile">Profile</Link>
        <Link href="/leaderboard">Leaderboard</Link>
      </nav>
      <section style={{ marginTop: 24 }}>
        <h2>Questions</h2>
        <p>Q&A feed to be implemented. Post answers to earn tiers.</p>
      </section>
    </main>
  );
}





