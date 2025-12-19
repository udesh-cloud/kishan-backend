'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, logout } from '@/lib/api';

export default function JudgeEventsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        // Check auth and role
        const me = await getCurrentUser();
        if (!me.user) {
          router.replace('/login');
          return;
        }
        if (me.user.role !== 'judge') {
          router.replace('/');
          return;
        }
        // Redirect to dashboard - events endpoint not available in backend
        router.replace('/judge/dashboard');
      } catch {
        router.replace('/login');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5]">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Redirecting to dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5]">
      <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
        <span className="material-symbols-rounded text-6xl text-[#5425FF] mb-4 block">gavel</span>
        <h1 className="text-2xl font-silkscreen text-[#0f172a] mb-4">Judge Portal</h1>
        <p className="text-[#64748b] font-figtree mb-6">
          Redirecting you to your dashboard...
        </p>
        <Link
          href="/judge/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors"
        >
          <span className="material-symbols-rounded">dashboard</span>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
