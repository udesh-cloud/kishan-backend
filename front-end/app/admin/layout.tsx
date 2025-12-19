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
  const managerToolsNav = [
    { href: '/admin', label: 'Overview', icon: 'dashboard' },
    { href: '/admin/judges', label: 'Judges', icon: 'gavel' },
    { href: '/admin/teams', label: 'Teams', icon: 'groups' },
    { href: '/admin/assignments', label: 'Assignments', icon: 'assignment' },
    { href: '/admin/submissions', label: 'Submissions', icon: 'description' },
    { href: '/admin/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
    { href: '/admin/announcements', label: 'Announcements', icon: 'campaign' },
    { href: '/admin/system-logs', label: 'System Logs', icon: 'article' },
  ];

  const systemUtilitiesNav = [
    { href: '/admin/audit-logs', label: 'Audit Logs', icon: 'history' },
    { href: '/admin/settings', label: 'Settings', icon: 'settings' },
  ];

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
      <aside className="w-64 bg-white border-r border-gray-200 px-6 py-8 flex flex-col h-screen sticky top-0">
        <div className="text-2xl font-silkscreen text-[#5425FF] mb-6">Admin Portal</div>
        <nav className="flex-1 flex flex-col gap-1 text-[#475569] font-figtree overflow-y-auto">
          {/* My Hackathons - Always visible */}
          <Link
            href="/admin/hackathons"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 ${
              pathname === '/admin/hackathons' ? 'bg-[#5425FF] text-white font-semibold' : ''
            }`}
          >
            <span className="material-symbols-rounded text-lg">event</span>
            My Hackathons
          </Link>

          {/* Manager Tools - Only shown when hackathon is selected */}
          {isInManagerMode && (
            <>
              <div className="mt-4 mb-2">
                <div className="px-3 py-1 text-xs font-semibold text-[#5425FF] uppercase tracking-wide">
                  Manager Tools
                </div>
              </div>
              {managerToolsNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 ${
                      active ? 'bg-[#5425FF] text-white font-semibold' : ''
                    }`}
                  >
                    <span className="material-symbols-rounded text-lg">{item.icon}</span>
                    {item.label}
                  </Link>
                );
              })}

              {/* System Utilities */}
              <div className="mt-4 mb-2">
                <div className="px-3 py-1 text-xs font-semibold text-[#94a3b8] uppercase tracking-wide">
                  System Utilities
                </div>
              </div>
              {systemUtilitiesNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 ${
                      active ? 'bg-[#5425FF] text-white font-semibold' : ''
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

        {/* Sign Out button */}
        <div className="pt-4">
          <button
            onClick={async () => {
              try {
                await logout();
              } finally {
                localStorage.removeItem('nextor_active_hackathon_id');
                setActiveHackathonId(null);
                router.replace('/login');
              }
            }}
            className="w-full px-4 py-3 rounded-xl bg-[#3730A3] text-white font-figtree font-semibold hover:bg-[#4338CA] transition-colors flex items-center justify-center gap-2 uppercase text-sm tracking-wide"
          >
            <span className="material-symbols-rounded text-lg">logout</span>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 px-8 py-8 overflow-y-auto">{children}</main>
    </div>
  );
}


