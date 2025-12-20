'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminGetTeams, getEventInfo } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';

type TeamRow = {
  id: string;
  name: string;
  leaderName?: string;
  memberCount?: number;
  verificationStatus?: string;
  dateCreated?: string;
};

export default function AdminTeamsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(6);
  const [totalCount, setTotalCount] = useState(0);
  const { activeHackathonId } = useHackathon();
  const [maxTeamSize, setMaxTeamSize] = useState<number>(4);
  const router = useRouter();

  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminGetTeams(page, limit, { status: status || undefined, search: search || undefined });
      setTeams(res.teams || []);
      setTotalCount(res.totalCount || 0);
    } catch (e: any) {
      setError(e.message || 'Failed to load teams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // fetch hackathon event info to get max team size for display
    const loadEvent = async () => {
      try {
        const ev = await getEventInfo();
        const m = ev?.eventInfo?.max_team_size;
        if (m) setMaxTeamSize(Number(m));
      } catch (e) {
        // keep default
      }
    };

    loadEvent();
  }, [activeHackathonId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, status, search]);

  const stats = useMemo(() => {
    const total = teams.length;
    const verified = teams.filter((t) => (t.verificationStatus || '').toLowerCase() === 'verified').length;
    const pending = teams.filter((t) => (t.verificationStatus || '').toLowerCase() === 'pending').length;
    const rejected = teams.filter((t) => (t.verificationStatus || '').toLowerCase() === 'rejected' || (t.verificationStatus || '').toLowerCase() === 'revoke').length;
    return { total, verified, pending, rejected };
  }, [teams]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-silkscreen text-[#0f172a]">Teams</h1>
          <p className="text-[#64748b] font-figtree mt-1">Search, inspect, and verify teams.</p>
        </div>
      </div>

      {/* Top stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Teams', value: stats.total, color: '#5425FF', icon: 'groups', bgGradient: 'from-slate-200 to-white' },
          { label: 'Verified', value: stats.verified, color: '#10B981', icon: 'task_alt', bgGradient: 'from-emerald-200 to-white' },
          { label: 'Rejected', value: stats.rejected, color: '#EF4444', icon: 'cancel', bgGradient: 'from-red-200 to-white' },
          { label: 'Pending', value: stats.pending, color: '#F59E0B', icon: 'pending', bgGradient: 'from-amber-200 to-white' },
        ].map((c) => (
          <div key={c.label} className={`bg-gradient-to-br ${c.bgGradient} rounded-2xl p-4 shadow-sm border border-gray-100 hover:border-[#5425FF]/30 hover:shadow-md transition-all duration-200`}>
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-rounded text-lg" style={{ color: c.color }}>{c.icon}</span>
              <p className="text-sm font-figtree text-[#64748b]">{c.label}</p>
            </div>
            <p className="text-2xl font-semibold" style={{ color: c.color }}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl font-figtree flex items-center gap-2">
          <span className="material-symbols-rounded">error</span>
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-silkscreen text-[#5425FF]">Teams List</h2>

          <div className="flex items-center gap-3">
            <select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
              className="w-40 px-3 py-2 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
            >
              <option value="">All</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>

            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search team..."
              className="w-64 px-3 py-2 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
            />

            <button
              onClick={() => {
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="px-4 py-2 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC]"
            >
              Search
            </button>

            <button
              onClick={() => {
                setPage(1);
                setSearchInput('');
                setSearch('');
              }}
              className="px-3 py-2 rounded-xl border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50"
            >
              Clear
            </button>

            <button
              onClick={load}
              aria-label="Refresh teams"
              className="px-3 py-2 rounded-xl border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50"
            >
              <span className="material-symbols-rounded">refresh</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-[#5425FF] font-figtree">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5425FF]" />
            <span className="ml-3">Loading...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm font-figtree">
              <thead>
                <tr className="text-left text-[#64748b] bg-gray-50">
                  <th className="py-4 pl-6">Team</th>
                  <th className="py-4">Leader</th>
                  <th className="py-4">Members</th>
                  <th className="py-4">Status</th>
                  <th className="py-4">Created</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((t) => {
                  const members = Number(t.memberCount ?? 0);
                  const belowMin = members < 2; // backend enforces min 2
                  const status = (t.verificationStatus || '').toLowerCase();

                  const renderStatus = (s: string) => {
                    if (s === 'verified' || s === 'approved')
                      return (
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          <span className="material-symbols-rounded text-emerald-600">check_circle</span>
                          Verified
                        </span>
                      );
                    if (s === 'pending')
                      return (
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          <span className="material-symbols-rounded text-amber-600">schedule</span>
                          Pending
                        </span>
                      );
                    if (s === 'rejected' || s === 'revoke')
                      return (
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                          <span className="material-symbols-rounded text-red-600">cancel</span>
                          Rejected
                        </span>
                      );
                    return (
                      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                        <span className="material-symbols-rounded text-gray-600">help</span>
                        Unknown
                      </span>
                    );
                  };

                  return (
                    <tr
                      key={t.id}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') router.push(`/admin/teams/${t.id}`);
                      }}
                      onClick={() => router.push(`/admin/teams/${t.id}`)}
                      className="border-t border-gray-100 bg-white hover:bg-gray-50 cursor-pointer"
                    >
                      <td className="py-5 pl-6 font-semibold text-[#0f172a]">
                        <Link href={`/admin/teams/${t.id}`} className="hover:underline text-[#5425FF]">
                          {t.name}
                        </Link>
                      </td>
                      <td className="py-5 text-[#334155]">{t.leaderName || '—'}</td>
                      <td className="py-5">
                        <span className={"font-semibold " + (belowMin ? 'text-red-600' : 'text-[#0f172a]')}>
                          {members} / {maxTeamSize}
                        </span>
                        {belowMin && <span className="ml-3 inline-block text-xs text-red-600">Below min</span>}
                      </td>
                      <td className="py-5">{renderStatus(status)}</td>
                      <td className="py-5 text-[#334155]">
                        {t.dateCreated ? new Date(t.dateCreated).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  );
                })}

                {teams.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#94a3b8]">
                      No teams found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200">
            <p className="text-sm font-figtree text-[#64748b]">
              Page {page} of {totalPages} • Total {totalCount}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-4 py-2 rounded-xl border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-4 py-2 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


