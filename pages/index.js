import dynamic from 'next/dynamic';
const CredibilityDashboard = dynamic(() => import('../components/CredibilityDashboard'), { ssr: false });

export default function Home() {
  return (
    <main className="min-h-screen p-8">
      <CredibilityDashboard />
    </main>
  );
}
