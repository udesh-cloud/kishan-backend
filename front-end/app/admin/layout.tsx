'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentUser, logout } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { activeHackathonId, setActiveHackathonId } = useHackathon();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // On route/context changes, re-enable the guard screen so child pages
    // don't fire API calls while we potentially redirect.
    setChecking(true);
    const guard = async () => {
      let shouldBlockRender = false;
      try {
        const me = await getCurrentUser();
        if (!me.user) {
          router.replace('/login');
          shouldBlockRender = true;
          return;
        }
        if (me.user.role !== 'admin') {
          router.replace('/');
          shouldBlockRender = true;
          return;
        }

        // Use localStorage as a fallback source of truth to avoid a race where:
        // user selects hackathon -> localStorage updates immediately -> route changes
        // but context state hasn't updated yet.
        const storedHackathonId =
          typeof window !== 'undefined'
            ? localStorage.getItem('nextor_active_hackathon_id')
            : null;
        const effectiveHackathonId = activeHackathonId || storedHackathonId;

        // If we have a stored id but context is empty, sync it.
        if (!activeHackathonId && storedHackathonId) {
          setActiveHackathonId(storedHackathonId);
        }

        // Manager Mode requirement:
        // All admin pages (except hackathon selection) must have an active hackathon selected.
        if (!effectiveHackathonId && pathname !== '/admin/hackathons') {
          router.replace('/admin/hackathons');
          shouldBlockRender = true;
          return;
        }
      } finally {
        // If we're redirecting, keep the loading screen up to prevent pages
        // from rendering and firing API calls without x-hackathon-id.
        if (!shouldBlockRender) setChecking(false);
      }
    };
    guard();
  }, [router, activeHackathonId, pathname, setActiveHackathonId]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#f8f8ff] flex items-center justify-center">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading admin portal...</span>
        </div>
      </div>
    );
  }

  // Check if in Manager Mode (hackathon selected)
  const storedHackathonId =
    typeof window !== 'undefined'
      ? localStorage.getItem('nextor_active_hackathon_id')
      : null;
  const isInManagerMode = !!(activeHackathonId || storedHackathonId);

  // Navigation items only shown in Manager Mode (after selecting a hackathon)
  const managerModeNav = [
    { href: '/admin', label: 'Overview', icon: 'dashboard' },
    { href: '/admin/judges', label: 'Judges', icon: 'gavel' },
    { href: '/admin/teams', label: 'Teams', icon: 'groups' },
    { href: '/admin/assignments', label: 'Assignments', icon: 'table_chart' },
    { href: '/admin/submissions', label: 'Submissions', icon: 'inventory_2' },
    { href: '/admin/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
    { href: '/admin/announcements', label: 'Announcements', icon: 'campaign' },
    { href: '/admin/system-logs', label: 'System Logs', icon: 'article' },
  ];

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] admin-hide-success">
      <style>{`.admin-hide-success [class*="bg-green-50"][class*="text-green-800"]{display:none !important}`}</style>
      <aside className="w-64 bg-white border-r border-gray-200 px-6 py-8 flex flex-col fixed left-0 top-0 h-screen">
        <div className="text-2xl font-silkscreen text-[#5425FF] mb-6">Admin Portal</div>
        <nav className="flex flex-col gap-2 text-[#475569] font-figtree">
          {/* My Hackathons - Always visible */}
          <Link
            href="/admin/hackathons"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 ${
              pathname === '/admin/hackathons' ? 'bg-[#EFEAFF] text-[#5425FF] font-semibold' : ''
            }`}
          >
            <span className="material-symbols-rounded text-lg">event</span>
            My Hackathons
          </Link>

          {/* Manager Mode Navigation - Only shown when hackathon is selected */}
          {isInManagerMode && (
            <>
              <div className="my-3 border-t border-gray-200" />
              <div className="px-3 py-1 text-xs font-semibold text-[#94a3b8] uppercase tracking-wide">
                Manager Mode
              </div>
              {managerModeNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 ${
                      active ? 'bg-[#EFEAFF] text-[#5425FF] font-semibold' : ''
                    }`}
                  >
                    <span className="material-symbols-rounded text-lg">{item.icon}</span>
                    {item.label}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        {/* Exit Manager Mode button - shown when in manager mode */}
        {isInManagerMode && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                localStorage.removeItem('nextor_active_hackathon_id');
                setActiveHackathonId(null);
                router.push('/admin/hackathons');
              }}
              className="w-full px-4 py-2 rounded-xl border border-[#5425FF] text-[#5425FF] font-figtree font-semibold hover:bg-[#EFEAFF] transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <span className="material-symbols-rounded text-lg">exit_to_app</span>
              Exit Manager Mode
            </button>
          </div>
        )}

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

      <main className="flex-1 px-8 py-8 ml-64 h-screen overflow-auto">{children}</main>
    </div>
  );
}


