'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, getJudgeEvents, logout } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';

interface JudgeEvent {
  id: string;
  name: string;
  submission_deadline: string;
  max_team_size: number;
  assigned_teams_count?: number;
  completed_evaluations_count?: number;
}

export default function JudgeEventsPage() {
  const router = useRouter();
  const { setActiveHackathonId } = useHackathon();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<JudgeEvent[]>([]);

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

        // Load judge's events
        const result = await getJudgeEvents();
        if (result.error) {
          setError(result.error);
        } else {
          setEvents(result.events || []);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load events');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router]);

  const handleSelectEvent = (eventId: string) => {
    setActiveHackathonId(eventId);
    router.push('/judge/dashboard');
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
          <span>Loading events...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5] px-4">
        <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
          <p className="text-xl font-figtree text-red-600 mb-4">Error Loading Events</p>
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
          Judge Portal
        </div>
        <nav className="flex flex-col gap-3 text-[#475569] font-figtree">
          <Link
            href="/judge/events"
            className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#EFEAFF] text-[#5425FF] font-semibold"
          >
            <span className="material-symbols-rounded text-lg">event</span> My Events
          </Link>
          <Link href="/judge/profile" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">person</span> Profile
          </Link>
          <Link href="/judge/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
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
            My Judging Events
          </h1>
          <p className="text-[#64748b] font-figtree mt-2">
            Select an event to view your assigned teams and evaluations
          </p>
        </div>

        {/* Events Grid */}
        {events.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-100 text-center">
            <span className="material-symbols-rounded text-6xl text-[#94a3b8] mb-4 block">event_busy</span>
            <h2 className="text-xl font-figtree font-semibold text-[#0f172a] mb-2">
              No Events Assigned
            </h2>
            <p className="text-[#64748b] font-figtree">
              You haven't been assigned to any hackathon events yet. Please contact the admin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const daysLeft = getDaysUntilDeadline(event.submission_deadline);
              const isActive = daysLeft > 0;
              const completionRate = event.assigned_teams_count
                ? Math.round(
                    ((event.completed_evaluations_count || 0) / event.assigned_teams_count) * 100
                  )
                : 0;

              return (
                <div
                  key={event.id}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-[#5425FF] hover:shadow-md transition-all cursor-pointer group"
                  onClick={() => handleSelectEvent(event.id)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#EFEAFF] flex items-center justify-center">
                        <span className="material-symbols-rounded text-2xl text-[#5425FF]">
                          gavel
                        </span>
                      </div>
                      <div>
                        <h2 className="text-lg font-figtree font-semibold text-[#0f172a] group-hover:text-[#5425FF]">
                          {event.name}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-figtree font-semibold ${
                            isActive
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {isActive ? 'Active' : 'Ended'}
                        </span>
                      </div>
                    </div>
                    <span className="material-symbols-rounded text-[#5425FF] group-hover:translate-x-1 transition-transform">
                      arrow_forward
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">schedule</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Deadline: </span>
                        <span className="font-semibold text-[#0f172a]">
                          {new Date(event.submission_deadline).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">timer</span>
                      <div className="flex-1">
                        <span className={`font-semibold ${isActive ? 'text-[#5425FF]' : 'text-gray-500'}`}>
                          {isActive
                            ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
                            : 'Ended'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">groups</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Assigned Teams: </span>
                        <span className="font-semibold text-[#0f172a]">
                          {event.assigned_teams_count || 0}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">check_circle</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Completed: </span>
                        <span className="font-semibold text-[#10B981]">
                          {event.completed_evaluations_count || 0} / {event.assigned_teams_count || 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {event.assigned_teams_count && event.assigned_teams_count > 0 && (
                    <div className="mt-4">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-figtree text-[#64748b]">Progress</span>
                        <span className="text-xs font-figtree font-semibold text-[#5425FF]">
                          {completionRate}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-[#10B981] h-2 rounded-full transition-all"
                          style={{ width: `${completionRate}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <button className="w-full py-2 px-4 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center justify-center gap-2">
                      <span>View Assignments</span>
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
                About Multi-Event Judging
              </h3>
              <p className="text-sm font-figtree text-blue-800">
                You can now judge teams across multiple hackathon events! Select an event to view your 
                assigned teams and manage evaluations. You can switch between different events anytime 
                from this page.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

