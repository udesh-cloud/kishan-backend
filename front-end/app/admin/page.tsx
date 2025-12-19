'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentUser } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

export default function AdminOverviewPage() {
  const router = useRouter();
  const { activeHackathonId } = useHackathon();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalTeams: 0,
    submissions: 0,
    evaluations: 0,
    activeJudges: 0,
  });
  const [registrationData, setRegistrationData] = useState<{ day: string; count: number }[]>([]);
  const [submissionStatusData, setSubmissionStatusData] = useState<{ name: string; value: number; color: string }[]>([]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const me = await getCurrentUser();
        if (!me.user) {
          router.replace('/login');
          return;
        }
        if (me.user.role !== 'admin') {
          router.replace('/');
          return;
        }

        // Check if hackathon is selected
        if (!activeHackathonId) {
          router.replace('/admin/hackathons');
          return;
        }

        // TODO: Fetch real stats from API
        // For now, using placeholder data matching the screenshot
        setStats({
          totalTeams: 5,
          submissions: 3,
          evaluations: 24,
          activeJudges: 3,
        });

        setRegistrationData([
          { day: 'Mon', count: 6 },
          { day: 'Tue', count: 8 },
          { day: 'Wed', count: 12 },
          { day: 'Thu', count: 18 },
          { day: 'Fri', count: 25 },
          { day: 'Sat', count: 23 },
          { day: 'Sun', count: 35 },
        ]);

        setSubmissionStatusData([
          { name: 'PENDING', value: 45, color: '#F59E0B' },
          { name: 'SUBMITTED', value: 35, color: '#5425FF' },
          { name: 'UNDER REVIEW', value: 20, color: '#FBBF24' },
        ]);

      } catch (err) {
        router.replace('/login');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [router, activeHackathonId]);

  const statCards = useMemo(() => [
    {
      title: 'TOTAL TEAMS',
      value: stats.totalTeams,
      icon: 'groups',
      iconBg: '#DBEAFE',
      iconColor: '#3B82F6',
    },
    {
      title: 'SUBMISSIONS',
      value: stats.submissions,
      icon: 'task',
      iconBg: '#D1FAE5',
      iconColor: '#10B981',
    },
    {
      title: 'EVALUATIONS',
      value: stats.evaluations,
      icon: 'check_circle',
      iconBg: '#D1FAE5',
      iconColor: '#10B981',
    },
    {
      title: 'ACTIVE JUDGES',
      value: stats.activeJudges,
      icon: 'person',
      iconBg: '#FEE2E2',
      iconColor: '#EF4444',
    },
  ], [stats]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center gap-4"
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ backgroundColor: card.iconBg }}
            >
              <span
                className="material-symbols-rounded text-2xl"
                style={{ color: card.iconColor }}
              >
                {card.icon}
              </span>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                {card.title}
              </p>
              <p className="text-3xl font-bold text-[#0f172a]">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Registration Trend */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h2 className="text-sm font-bold text-[#0f172a] uppercase tracking-wide mb-6">
            Registration Trend
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={registrationData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#9CA3AF', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#9CA3AF', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#5425FF"
                  strokeWidth={2}
                  dot={{ fill: '#5425FF', strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Submission Status */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h2 className="text-sm font-bold text-[#0f172a] uppercase tracking-wide mb-6">
            Submission Status
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={submissionStatusData}
                  cx="50%"
                  cy="45%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {submissionStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Legend
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  iconSize={10}
                  formatter={(value: string) => (
                    <span className="text-xs font-semibold text-gray-600 ml-1">
                      {value}
                    </span>
                  )}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  }}
                  formatter={(value: number) => [`${value}%`, 'Percentage']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
