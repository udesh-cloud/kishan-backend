'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getCurrentUser,
  getParticipantDashboard,
  getEventInfo,
  getMyTeam,
  getMyTeamMembers,
  logout,
} from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

type DashboardResponse = {
  dashboard?: {
    teamStatus?: {
      id?: string;
      name?: string;
      status?: string;
      memberCount?: number;
      isLeader?: boolean;
    };
    submissionStatus?: {
      state?: string;
      submissionId?: string;
    };
    announcementsSummary?: {
      total?: number;
      unreadCount?: number;
      latestTitle?: string;
    };
    upcomingDeadlines?: { name?: string; date?: string }[];
  };
};

export default function ParticipantDashboardPage() {
  const router = useRouter();
  const { activeHackathonId, clearHackathon } = useHackathon();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<DashboardResponse['dashboard']>();
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [eventInfo, setEventInfo] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [user, setUser] = useState<any>(null);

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
          // Basic role-based redirect
          router.replace('/');
          return;
        }
        
        // Handle Supabase's nested structure (Profiles might be an array)
        const userData = me.user as any;
        if (userData.Profiles) {
          const profiles = Array.isArray(userData.Profiles) ? userData.Profiles[0] : userData.Profiles;
          setUser({ ...userData, Profiles: profiles || null });
        } else {
          setUser(userData);
        }

        // Check if hackathon is selected
        if (!activeHackathonId) {
          router.replace('/participant/discover');
          return;
        }

        const [dashRes, membersRes, eventRes, teamRes] = await Promise.all([
          getParticipantDashboard().catch(() => ({})),
          getMyTeamMembers().catch(() => ({ members: [] })),
          getEventInfo().catch(() => null),
          getMyTeam().catch(() => null),
        ]);

        setDashboard((dashRes as DashboardResponse).dashboard);
        setTeamMembers((membersRes as any)?.members || []);
        setEventInfo(eventRes);
        setTeam((teamRes as any)?.team || null);
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router, activeHackathonId]);

  const cards = useMemo(() => {
    const teamStatus = dashboard?.teamStatus;
    const submission = dashboard?.submissionStatus;
    const deadlines = dashboard?.upcomingDeadlines || [];
    const firstDeadline = deadlines[0];
    const daysUntil = firstDeadline?.date
      ? Math.max(
          0,
          Math.ceil(
            (new Date(firstDeadline.date).getTime() - Date.now()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : null;

    const submissionLabel = (() => {
      if (submission?.state === 'submitted') return { label: 'Submitted', color: '#10B981' };
      if (submission?.state === 'draft') return { label: 'Draft Saved', color: '#EAB308' };
      if (submission?.state === 'no_submission') return { label: 'Pending', color: '#F97316' };
      return { label: 'Pending', color: '#F97316' };
    })();

    const teamStatusLabel = (() => {
      if (!teamStatus?.name) return { title: 'No Team', sub: 'Not verified', color: '#CBD5E1' };
      const sub =
        teamStatus?.status === 'verified'
          ? { text: 'Verified', color: '#10B981' }
          : teamStatus?.status === 'rejected'
          ? { text: 'Rejected', color: '#EF4444' }
          : { text: teamStatus?.status || 'Pending', color: '#F59E0B' };
      return { title: teamStatus.name, sub: sub.text, color: sub.color };
    })();

    return [
      {
        title: 'Team Status',
        value: teamStatusLabel.title,
        caption: teamStatusLabel.sub,
        color: '#7C3AED', // purple
        accent: teamStatusLabel.color,
        icon: 'emoji_events',
        iconBg: '#E9D5FF',
      },
      {
        title: 'Submission',
        value: submissionLabel.label,
        caption: submission?.submissionId ? 'Draft saved' : 'No submission',
        color: '#10B981', // green
        accent: submissionLabel.color,
        icon: 'inventory_2',
        iconBg: '#D1FAE5',
      },
      {
        title: 'Days Until Deadline',
        value: daysUntil !== null ? `${daysUntil} Days Left` : '--',
        caption: firstDeadline?.name || 'Deadline',
        color: '#2563EB', // blue
        accent: '#2563EB',
        icon: 'schedule',
        iconBg: '#DBEAFE',
      },
      {
        title: 'Announcements',
        value: `${dashboard?.announcementsSummary?.unreadCount ?? 0}`,
        caption: 'Unread Messages',
        color: '#F59E0B', // orange
        accent: '#F97316',
        icon: 'notifications',
        iconBg: '#FEF3C7',
      },
    ];
  }, [dashboard, team]);

  const progress = useMemo(() => {
    let completed = 0;
    if (dashboard?.teamStatus?.name) completed += 33;
    if (dashboard?.submissionStatus?.state && dashboard.submissionStatus.state !== 'no_submission')
      completed += 33;
    if (dashboard?.submissionStatus?.state === 'submitted') completed += 34;
    if (completed > 100) completed = 100;
    return completed;
  }, [dashboard]);

  const deadlinesChart = useMemo(() => {
    const deadlines = dashboard?.upcomingDeadlines || [];
    const items = deadlines.map((d) => {
      const days = d?.date
        ? Math.max(
            0,
            Math.ceil((new Date(d.date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          )
        : 0;
      return { name: d?.name || 'Deadline', days };
    });
    const maxDays = Math.max(...items.map((i) => i.days), 1);
    return { items, maxDays };
  }, [dashboard]);

  // Deadline Timeline Data with Parameters
  const deadlineTimelineData = useMemo(() => {
    const teamStatus = dashboard?.teamStatus;
    const submissionStatus = dashboard?.submissionStatus;
    const rawDeadlines = dashboard?.upcomingDeadlines || [];

    // Helper to determine deadline type from name
    const getDeadlineType = (name: string): 'registration' | 'team' | 'submission' | 'judging' | 'results' | 'awards' => {
      const lowerName = name.toLowerCase();
      if (lowerName.includes('register') || lowerName.includes('registration')) return 'registration';
      if (lowerName.includes('team') || lowerName.includes('lock')) return 'team';
      if (lowerName.includes('submit') || lowerName.includes('submission')) return 'submission';
      if (lowerName.includes('result') || lowerName.includes('winner') || lowerName.includes('announce')) return 'results';
      if (lowerName.includes('award') || lowerName.includes('ceremony') || lowerName.includes('prize')) return 'awards';
      if (lowerName.includes('judg') || lowerName.includes('review') || lowerName.includes('evaluat')) return 'judging';
      return 'submission'; // default
    };

    // Helper to get participant status for deadline type
    const getParticipantStatus = (type: string): 'completed' | 'in_progress' | 'not_started' | 'waiting' => {
      switch (type) {
        case 'registration':
          return 'completed'; // If they're on dashboard, they're registered
        case 'team':
          if (teamStatus?.status === 'verified') return 'completed';
          if (teamStatus?.name) return 'in_progress';
          return 'not_started';
        case 'submission':
          if (submissionStatus?.state === 'submitted') return 'completed';
          if (submissionStatus?.state === 'draft') return 'in_progress';
          return 'not_started';
        case 'judging':
          return submissionStatus?.state === 'submitted' ? 'completed' : 'not_started';
        case 'results':
          // Results - waiting if submitted, not applicable if not submitted
          return submissionStatus?.state === 'submitted' ? 'waiting' : 'not_started';
        case 'awards':
          // Awards ceremony - waiting if submitted
          return submissionStatus?.state === 'submitted' ? 'waiting' : 'not_started';
        default:
          return 'not_started';
      }
    };

    // Type config for icons and colors
    const typeConfig: Record<string, { icon: string; color: string; bgColor: string }> = {
      registration: { icon: 'how_to_reg', color: '#10B981', bgColor: '#D1FAE5' },
      team: { icon: 'groups', color: '#7C3AED', bgColor: '#EDE9FE' },
      submission: { icon: 'upload_file', color: '#2563EB', bgColor: '#DBEAFE' },
      judging: { icon: 'gavel', color: '#F59E0B', bgColor: '#FEF3C7' },
      results: { icon: 'emoji_events', color: '#EC4899', bgColor: '#FCE7F3' },
      awards: { icon: 'workspace_premium', color: '#8B5CF6', bgColor: '#EDE9FE' },
    };

    // Status config
    const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: string }> = {
      completed: { label: 'Completed', color: '#10B981', bgColor: '#D1FAE5', icon: 'check_circle' },
      in_progress: { label: 'In Progress', color: '#F59E0B', bgColor: '#FEF3C7', icon: 'pending' },
      not_started: { label: 'Not Started', color: '#94A3B8', bgColor: '#F1F5F9', icon: 'radio_button_unchecked' },
      waiting: { label: 'Waiting', color: '#6366F1', bgColor: '#E0E7FF', icon: 'hourglass_top' },
    };

    // Process deadlines
    const deadlines = rawDeadlines.map((d: any) => {
      const deadlineDate = d?.date ? new Date(d.date) : null;
      const daysRemaining = deadlineDate 
        ? Math.max(0, Math.ceil((deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : 0;
      
      const type = getDeadlineType(d?.name || '');
      const participantStatus = getParticipantStatus(type);
      
      // Priority based on days remaining and status
      let priority: 'high' | 'medium' | 'low' = 'low';
      if (participantStatus !== 'completed' && participantStatus !== 'waiting') {
        if (daysRemaining <= 2) priority = 'high';
        else if (daysRemaining <= 5) priority = 'medium';
      }

      return {
        name: d?.name || 'Deadline',
        date: deadlineDate,
        dateFormatted: deadlineDate ? deadlineDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '--',
        daysRemaining,
        type,
        typeConfig: typeConfig[type] || typeConfig.submission,
        participantStatus,
        statusConfig: statusConfig[participantStatus] || statusConfig.not_started,
        priority,
        isPassed: daysRemaining === 0 && participantStatus !== 'completed',
      };
    });

    // Check if "Results Announced" exists, if not add it after judging
    const hasResults = deadlines.some((d: any) => d.type === 'results');
    if (!hasResults) {
      // Find judging deadline to estimate results date
      const judgingDeadline = deadlines.find((d: any) => d.type === 'judging');
      const resultsDate = judgingDeadline?.date 
        ? new Date(judgingDeadline.date.getTime() + (3 * 24 * 60 * 60 * 1000)) // 3 days after judging
        : null;
      const resultsDaysRemaining = resultsDate 
        ? Math.max(0, Math.ceil((resultsDate.getTime() - Date.now()) / (1000 * 60 * 60 * 1000)))
        : 0;
      
      const resultsStatus = getParticipantStatus('results');
      
      deadlines.push({
        name: 'Results Announced',
        date: resultsDate,
        dateFormatted: resultsDate ? resultsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'TBA',
        daysRemaining: resultsDaysRemaining,
        type: 'results',
        typeConfig: typeConfig.results,
        participantStatus: resultsStatus,
        statusConfig: statusConfig[resultsStatus] || statusConfig.waiting,
        priority: 'low' as const,
        isPassed: false,
      });
    }

    // Sort by date, but keep results/awards at the end
    const typeOrder: Record<string, number> = {
      registration: 1,
      team: 2,
      submission: 3,
      judging: 4,
      results: 5,
      awards: 6,
    };
    
    deadlines.sort((a: any, b: any) => {
      const orderA = typeOrder[a.type] || 3;
      const orderB = typeOrder[b.type] || 3;
      if (orderA !== orderB) return orderA - orderB;
      return (a.daysRemaining || 0) - (b.daysRemaining || 0);
    });

    return deadlines;
  }, [dashboard]);

  // Progress breakdown data
  const progressBreakdown = useMemo(() => {
    const steps = [
      { name: 'Team Joined', completed: dashboard?.teamStatus?.name ? 1 : 0, icon: 'groups' },
      { name: 'Team Verified', completed: dashboard?.teamStatus?.status === 'verified' ? 1 : 0, icon: 'verified' },
      { name: 'Submission Started', completed: dashboard?.submissionStatus?.state && dashboard.submissionStatus.state !== 'no_submission' ? 1 : 0, icon: 'edit_document' },
      { name: 'Submission Finalized', completed: dashboard?.submissionStatus?.state === 'submitted' ? 1 : 0, icon: 'task_alt' },
    ];
    return steps;
  }, [dashboard]);

  // Milestone-based progress data for circular chart
  const milestoneProgressData = useMemo(() => {
    const profile = user?.Profiles;
    const teamStatus = dashboard?.teamStatus;
    const submissionStatus = dashboard?.submissionStatus;
    const submission = (dashboard as any)?.submission; // Full submission data if available
    
    // Step 1: Profile Completed (10%) - Has bio, phone, & social links
    const profileComplete = !!(profile?.bio && profile?.phone && (profile?.github_url || profile?.linkedin_url));
    
    // Step 2: Joined Team (15%) - User is in a team
    const joinedTeam = !!teamStatus?.name;
    
    // Step 3: Team Complete (10%) - Team has min members (2+)
    const teamComplete = (teamStatus?.memberCount || 0) >= 2;
    
    // Step 4: Team Verified (15%) - Admin approved team
    const teamVerified = teamStatus?.status === 'verified';
    
    // Step 5: Submission Draft (15%) - Started project submission
    const submissionDraft = submissionStatus?.state === 'draft' || submissionStatus?.state === 'submitted';
    
    // Step 6: Repo/Files Added (10%) - Has repo URL or zip file
    const repoAdded = !!(submission?.repo_url || submission?.zip_storage_path || submissionStatus?.submissionId);
    
    // Step 7: Submission Finalized (25%) - Final submission done
    const submissionFinalized = submissionStatus?.state === 'submitted';
    
    // Define milestones with weights (total = 100)
    const milestones = [
      { 
        name: 'Profile', 
        fullName: 'Profile Completed',
        weight: 10, 
        completed: profileComplete,
        fill: profileComplete ? '#10B981' : '#E2E8F0',
        criteria: 'Bio, phone & social links'
      },
      { 
        name: 'Joined', 
        fullName: 'Joined Team',
        weight: 15, 
        completed: joinedTeam,
        fill: joinedTeam ? '#8B5CF6' : '#E2E8F0',
        criteria: 'Member of a team'
      },
      { 
        name: 'Team Size', 
        fullName: 'Team Complete',
        weight: 10, 
        completed: teamComplete,
        fill: teamComplete ? '#6366F1' : '#E2E8F0',
        criteria: '2+ team members'
      },
      { 
        name: 'Verified', 
        fullName: 'Team Verified',
        weight: 15, 
        completed: teamVerified,
        fill: teamVerified ? '#7C3AED' : '#E2E8F0',
        criteria: 'Admin approved'
      },
      { 
        name: 'Draft', 
        fullName: 'Submission Draft',
        weight: 15, 
        completed: submissionDraft,
        fill: submissionDraft ? '#F59E0B' : '#E2E8F0',
        criteria: 'Started submission'
      },
      { 
        name: 'Repo/Files', 
        fullName: 'Repo/Files Added',
        weight: 10, 
        completed: repoAdded,
        fill: repoAdded ? '#3B82F6' : '#E2E8F0',
        criteria: 'Repo URL or files'
      },
      { 
        name: 'Submitted', 
        fullName: 'Finalized',
        weight: 25, 
        completed: submissionFinalized,
        fill: submissionFinalized ? '#5425FF' : '#E2E8F0',
        criteria: 'Final submission'
      },
    ];
    
    // Map to chart data format - progress shows weight if completed, 0 if not
    return milestones.map(m => ({
      name: m.name,
      fullName: m.fullName,
      progress: m.completed ? m.weight : 0,
      maxProgress: m.weight,
      completed: m.completed,
      fill: m.fill,
      criteria: m.criteria
    }));
  }, [dashboard, user]);

  // Calculate total progress percentage
  const totalProgress = useMemo(() => {
    return milestoneProgressData.reduce((sum, m) => sum + m.progress, 0);
  }, [milestoneProgressData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5]">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading dashboard...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5] px-4">
        <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
          <p className="text-xl font-figtree text-red-600 mb-4">Server Error</p>
          <p className="text-gray-700 font-figtree mb-6">{error}</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => router.refresh()}
              className="w-full bg-[#5425FF] text-white py-3 rounded-xl font-figtree font-semibold hover:bg-[#4319CC]"
            >
              Retry
            </button>
            <Link
              href="/login"
              className="w-full text-center border border-[#5425FF] text-[#5425FF] py-3 rounded-xl font-figtree font-semibold hover:bg-[#F9F9F9]"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
        <div className="px-6 pt-8 pb-6">
          <div className="text-2xl font-silkscreen text-[#5425FF]">
            Participant Portal
          </div>
        </div>
        <nav className="flex-1 flex flex-col gap-3 text-[#475569] font-figtree px-6 overflow-y-auto">
          <Link href="/participant/discover" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">explore</span> Switch Event
          </Link>
          <Link
            href="/participant/dashboard"
            className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#EFEAFF] text-[#5425FF] font-semibold"
          >
            <span className="material-symbols-rounded text-lg">home</span> Dashboard
          </Link>
          <Link href="/participant/teams" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">groups</span> Team
          </Link>
          <Link href="/participant/submission" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">inventory_2</span> Submission
          </Link>
          <Link href="/participant/notifications" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">notifications</span> Notifications
          </Link>
          <Link href="/participant/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">settings</span> Settings
          </Link>
        </nav>
        <div className="px-6 py-6 border-t border-gray-100">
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
        <div className="relative overflow-hidden rounded-2xl bg-white border border-gray-100 shadow-sm">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-[#5425FF]/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-[#10B981]/10 to-transparent rounded-full translate-y-1/2 -translate-x-1/2" />
          
          <div className="relative p-6 flex items-center justify-between">
            {/* User Info - Left */}
            <div className="flex items-center gap-4">
              <div className="relative">
                {user?.Profiles?.avatar_url ? (
                  <img 
                    src={user.Profiles.avatar_url} 
                    alt="Avatar" 
                    className="w-12 h-12 rounded-xl object-cover ring-2 ring-[#5425FF]/20"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#5425FF] to-[#7C3AED] flex items-center justify-center text-lg font-silkscreen text-white shadow-lg">
                    {user?.Profiles?.first_name?.[0]}{user?.Profiles?.last_name?.[0]}
                  </div>
                )}
                {/* Leader Badge on Avatar */}
                {dashboard?.teamStatus?.isLeader && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-br from-[#F59E0B] to-[#D97706] rounded-full flex items-center justify-center shadow-md border-2 border-white">
                    <span className="material-symbols-rounded text-white text-xs">verified</span>
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm text-[#64748b] font-figtree mb-0.5">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},</p>
                <h1 className="text-xl font-bold text-[#0f172a]">
                  {user?.Profiles?.first_name} {user?.Profiles?.last_name}
                </h1>
              </div>
            </div>
            
            {/* Team Badge - Right */}
            {dashboard?.teamStatus?.name && (
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#10B981]"></div>
                <span className="text-sm text-[#64748b] font-figtree">{dashboard.teamStatus.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((card) => {
            // Define links for clickable cards
            const cardLinks: Record<string, string> = {
              'Team Status': '/participant/teams',
              'Submission': '/participant/submission',
              'Days Until Deadline': '/participant/submission',
              'Announcements': '/participant/notifications',
            };
            
            const isClickable = cardLinks[card.title];
            const CardWrapper = isClickable ? Link : 'div';
            const cardProps = isClickable 
              ? { href: cardLinks[card.title] }
              : {};
            
            return (
              <CardWrapper
                key={card.title}
                {...cardProps}
                className={`rounded-2xl px-5 py-4 flex items-center shadow-sm border border-gray-100 bg-white hover:shadow-md hover:border-[#5425FF]/20 transition-all ${isClickable ? 'cursor-pointer' : ''}`}
              >
                <div className="flex flex-1 items-center gap-4">
                  <span
                    className="w-14 h-14 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: card.iconBg }}
                  >
                    <span className="material-symbols-rounded text-3xl" style={{ color: card.color }}>{card.icon}</span>
                  </span>
                  <div className="flex flex-col justify-center flex-1 min-w-0">
                    <p className="text-lg font-semibold text-[#0f172a] truncate">{card.value}</p>
                    <p className="text-sm font-figtree text-[#64748b] truncate">
                      {card.caption}
                    </p>
                    <p className="text-xs font-figtree text-[#94a3b8] truncate">
                      {card.title}
                    </p>
                  </div>
                  {isClickable && (
                    <span className="material-symbols-rounded text-[#94a3b8] hover:text-[#5425FF]">chevron_right</span>
                  )}
                </div>
              </CardWrapper>
            );
          })}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Milestone Progress - Single Circle */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col">
            <h2 className="text-lg font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">donut_large</span>
              My Progress
            </h2>
            
            <div className="flex-1 flex items-center justify-center py-4">
              {/* Single Circular Progress */}
              <div className="relative flex items-center justify-center">
                <svg className="w-44 h-44 transform -rotate-90">
                  {/* Background circle */}
                  <circle
                    cx="88"
                    cy="88"
                    r="74"
                    stroke="#E2E8F0"
                    strokeWidth="14"
                    fill="none"
                  />
                  {/* Progress circle */}
                  <circle
                    cx="88"
                    cy="88"
                    r="74"
                    stroke="url(#progressGradient)"
                    strokeWidth="14"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${(totalProgress / 100) * 464.96} 464.96`}
                    className="transition-all duration-700 ease-out"
                  />
                  {/* Gradient definition */}
                  <defs>
                    <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#5425FF" />
                      <stop offset="100%" stopColor="#7C3AED" />
                    </linearGradient>
                  </defs>
                </svg>
                {/* Center text */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-4xl font-bold text-[#5425FF]">{totalProgress}%</p>
                    <p className="text-sm text-gray-500 font-figtree">Complete</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Deadlines Timeline - Theme Matched Design */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h2 className="text-lg font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">schedule</span>
              Deadlines Timeline
            </h2>

            {deadlineTimelineData.length > 0 ? (
              <div className="space-y-3">
                {deadlineTimelineData.map((deadline: any, idx: number) => (
                  <div 
                    key={idx} 
                    className={`flex items-center gap-4 p-3 rounded-xl border transition-all hover:shadow-md ${
                      deadline.participantStatus === 'completed'
                        ? 'bg-gradient-to-r from-emerald-50 to-white border-emerald-200'
                        : deadline.participantStatus === 'waiting'
                        ? 'bg-gradient-to-r from-[#EEF2FF] to-white border-[#5425FF]/20'
                        : deadline.daysRemaining <= 2
                        ? 'bg-gradient-to-r from-red-50 to-white border-red-200'
                        : 'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                    }`}
                  >
                    {/* Icon Circle */}
                    <div 
                      className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${
                        deadline.participantStatus === 'completed'
                          ? 'bg-gradient-to-br from-emerald-400 to-emerald-500'
                          : deadline.participantStatus === 'waiting'
                          ? 'bg-gradient-to-br from-[#5425FF] to-[#7C3AED]'
                          : deadline.daysRemaining <= 2
                          ? 'bg-gradient-to-br from-red-400 to-red-500'
                          : 'bg-gradient-to-br from-[#5425FF] to-[#7C3AED]'
                      }`}
                    >
                      <span className="material-symbols-rounded text-white text-lg">
                        {deadline.participantStatus === 'completed' 
                          ? 'check' 
                          : deadline.participantStatus === 'waiting'
                          ? 'hourglass_top'
                          : deadline.typeConfig.icon}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#0f172a] truncate">{deadline.name}</p>
                      <p className="text-xs text-[#64748b] mt-0.5 font-figtree">{deadline.dateFormatted}</p>
                    </div>

                    {/* Status */}
                    <div className="flex flex-col items-end gap-0.5">
                      <span 
                        className={`text-sm font-bold ${
                          deadline.participantStatus === 'completed'
                            ? 'text-emerald-600'
                            : deadline.participantStatus === 'waiting'
                            ? 'text-[#5425FF]'
                            : deadline.daysRemaining === 0
                            ? 'text-red-600'
                            : deadline.daysRemaining <= 3
                            ? 'text-amber-600'
                            : 'text-[#5425FF]'
                        }`}
                      >
                        {deadline.participantStatus === 'completed' ? 'Done' : 
                         deadline.participantStatus === 'waiting' ? 'Waiting' :
                         deadline.daysRemaining === 0 ? 'Today' :
                         deadline.daysRemaining === 1 ? '1 day' :
                         `${deadline.daysRemaining} days`}
                      </span>
                      <span className="text-[10px] text-[#94a3b8] font-figtree uppercase tracking-wide">
                        {deadline.participantStatus === 'completed' ? 'completed' : 
                         deadline.participantStatus === 'waiting' ? 'for results' :
                         'remaining'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-[160px] text-[#94a3b8]">
                <div className="text-center">
                  <span className="material-symbols-rounded text-5xl mb-2">event_available</span>
                  <p className="font-figtree">No upcoming deadlines</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Team Members & Event Info */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#0f172a]">
                Team Members
              </h2>
              <span className="text-sm text-[#475569] font-figtree">
                {teamMembers.length} member{teamMembers.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="space-y-2">
              {teamMembers.map((member, index) => (
                <div
                  key={member.id || index}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#f8fafc]"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#5425FF] to-[#7C3AED] flex items-center justify-center text-white text-xs font-semibold">
                    {member.Profiles?.first_name?.[0]}{member.Profiles?.last_name?.[0]}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#0f172a]">
                      {member.Profiles?.first_name} {member.Profiles?.last_name}
                    </p>
                  </div>
                  {member.is_leader && (
                    <span className="text-xs px-2 py-0.5 bg-[#FEF3C7] text-[#92400E] rounded-full font-medium">Leader</span>
                  )}
                </div>
              ))}
              {teamMembers.length === 0 && (
                <p className="text-sm text-[#94a3b8] font-figtree text-center py-4">
                  No team members yet.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <h2 className="text-lg font-semibold text-[#0f172a] mb-3">
              Event Info
            </h2>
            <div className="space-y-2 text-sm text-[#475569] font-figtree">
              <p>
                Event: {eventInfo?.eventInfo?.event_name || 'HackOnX'}
              </p>
              <p>
                Submission Deadline:{' '}
                {eventInfo?.eventInfo?.submission_deadline || '--'}
              </p>
              <p>Max Team Size: {eventInfo?.eventInfo?.max_team_size || 4}</p>
              <p>
                Venue: {eventInfo?.eventInfo?.venue || 'Offline / Hybrid'}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

