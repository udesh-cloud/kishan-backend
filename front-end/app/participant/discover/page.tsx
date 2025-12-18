'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, getActiveHackathons, logout } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';

interface Hackathon {
  id: string;
  name: string;
  submission_deadline: string;
  max_team_size: number;
  description?: string;
}

export default function DiscoverHackathonsPage() {
  const router = useRouter();
  const { setActiveHackathonId } = useHackathon();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hackathons, setHackathons] = useState<Hackathon[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        // Check auth and role
        const me = await getCurrentUser();
        if (!me.user) {
          router.replace('/login');
          return;
        }
        if (me.user.role && me.user.role !== 'participant') {
          router.replace('/');
          return;
        }

        // Load active hackathons
        const result = await getActiveHackathons();
        if (result.error) {
          setError(result.error);
        } else {
          setHackathons(result.hackathons || []);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load hackathons');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router]);

  const handleSelectHackathon = (hackathonId: string) => {
    setActiveHackathonId(hackathonId);
    router.push('/participant/dashboard');
  };

  const getDaysUntilDeadline = (deadline: string) => {
    const days = Math.ceil(
      (new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    return days > 0 ? days : 0;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5]">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading hackathons...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5] px-4">
        <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
          <p className="text-xl font-figtree text-red-600 mb-4">Error Loading Hackathons</p>
          <p className="text-gray-700 font-figtree mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-[#5425FF] text-white py-3 rounded-xl font-figtree font-semibold hover:bg-[#4319CC]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 px-6 py-8 flex flex-col">
        <div className="text-2xl font-silkscreen text-[#5425FF] mb-6">
          Participant Portal
        </div>
        <nav className="flex flex-col gap-3 text-[#475569] font-figtree">
          <Link
            href="/participant/discover"
            className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#EFEAFF] text-[#5425FF] font-semibold"
          >
            <span className="material-symbols-rounded text-lg">explore</span> Discover
          </Link>
          <Link href="/participant/profile" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">person</span> Profile
          </Link>
          <Link href="/participant/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">settings</span> Settings
          </Link>
        </nav>
        <div className="mt-auto pt-6">
          <button
            onClick={async () => {
              try {
                await logout();
              } finally {
                router.replace('/login');
              }
            }}
            className="w-full px-4 py-3 rounded-xl bg-red-500 text-white font-figtree font-semibold hover:bg-red-600 transition-colors flex items-center justify-center gap-2"
          >
            <span className="material-symbols-rounded">logout</span> Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 px-8 py-8 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-silkscreen text-[#0f172a]">
            Discover Hackathons
          </h1>
          <p className="text-[#64748b] font-figtree mt-2">
            Select a hackathon to participate in and access your dashboard
          </p>
        </div>

        {/* Hackathons Grid */}
        {hackathons.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-100 text-center">
            <span className="material-symbols-rounded text-6xl text-[#94a3b8] mb-4 block">event_busy</span>
            <h2 className="text-xl font-figtree font-semibold text-[#0f172a] mb-2">
              No Active Hackathons
            </h2>
            <p className="text-[#64748b] font-figtree">
              There are no active hackathons at the moment. Please check back later.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {hackathons.map((hackathon) => {
              const daysLeft = getDaysUntilDeadline(hackathon.submission_deadline);
              const isUrgent = daysLeft <= 7;

              return (
                <div
                  key={hackathon.id}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-[#5425FF] hover:shadow-md transition-all cursor-pointer group"
                  onClick={() => handleSelectHackathon(hackathon.id)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#EFEAFF] flex items-center justify-center">
                        <span className="material-symbols-rounded text-2xl text-[#5425FF]">
                          emoji_events
                        </span>
                      </div>
                      <div>
                        <h2 className="text-lg font-figtree font-semibold text-[#0f172a] group-hover:text-[#5425FF]">
                          {hackathon.name}
                        </h2>
                      </div>
                    </div>
                    <span className="material-symbols-rounded text-[#5425FF] group-hover:translate-x-1 transition-transform">
                      arrow_forward
                    </span>
                  </div>

                  {hackathon.description && (
                    <p className="text-sm font-figtree text-[#64748b] mb-4">
                      {hackathon.description}
                    </p>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">schedule</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Deadline: </span>
                        <span className={`font-semibold ${isUrgent ? 'text-red-600' : 'text-[#0f172a]'}`}>
                          {new Date(hackathon.submission_deadline).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">timer</span>
                      <div className="flex-1">
                        <span className={`font-semibold ${isUrgent ? 'text-red-600' : 'text-[#5425FF]'}`}>
                          {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">groups</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Max Team Size: </span>
                        <span className="font-semibold text-[#0f172a]">{hackathon.max_team_size}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <button className="w-full py-2 px-4 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center justify-center gap-2">
                      <span>Select & Continue</span>
                      <span className="material-symbols-rounded text-lg">arrow_forward</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Info Card */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <span className="material-symbols-rounded text-3xl text-blue-600">info</span>
            <div className="flex-1">
              <h3 className="font-figtree font-semibold text-blue-900 mb-2">
                About Multi-Hackathon Support
              </h3>
              <p className="text-sm font-figtree text-blue-800">
                You can now participate in multiple hackathons! Select a hackathon to view its dashboard, 
                manage your team, and submit your project. You can switch between different hackathons anytime 
                from this page.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

