'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminGetSubmissions } from '@/lib/api';

type SubmissionRow = {
  id: string;
  teamName?: string;
  submissionStatus?: string;
  repoUrl?: string;
  evaluationCount?: number;
  submittedAt?: string;
};

export default function AdminSubmissionsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [status, setStatus] = useState<string>('');
  const router = useRouter();

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminGetSubmissions(page, limit, { status: status || undefined });
      setSubmissions(res.submissions || []);
      setTotalCount(res.totalCount || 0);
    } catch (e: any) {
      setError(e.message || 'Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, status]);

  const stats = useMemo(() => {
    const totalSubmitted = submissions.filter(s => (s.submissionStatus || '').toLowerCase() === 'submitted').length;
    const accepted = submissions.filter(s => (s.submissionStatus || '').toLowerCase() === 'accepted').length;
    const rejected = submissions.filter(s => (s.submissionStatus || '').toLowerCase() === 'rejected').length;
    const underReview = submissions.filter(s => (s.submissionStatus || '').toLowerCase() === 'under-review').length;
    return { totalSubmitted, accepted, rejected, underReview };
  }, [submissions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-silkscreen text-[#0f172a]">Submissions</h1>
        <p className="text-[#64748b] font-figtree mt-1">Review submissions and evaluation coverage.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Submitted', value: stats.totalSubmitted, color: '#3B82F6', icon: 'upload_file', bgGradient: 'from-blue-200 to-white' },
          { label: 'Accepted', value: stats.accepted, color: '#10B981', icon: 'check_circle', bgGradient: 'from-emerald-200 to-white' },
          { label: 'Rejected', value: stats.rejected, color: '#EF4444', icon: 'cancel', bgGradient: 'from-red-200 to-white' },
          { label: 'Under Review', value: stats.underReview, color: '#F59E0B', icon: 'pending', bgGradient: 'from-amber-200 to-white' },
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

      {/* Filter controls moved into the Submissions Panel header to save space */}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl font-figtree flex items-center gap-2">
          <span className="material-symbols-rounded">error</span>
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-silkscreen text-[#5425FF]">Submissions Panel</h2>

          <div className="flex items-center gap-4">
            <div>
              <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-48 px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
              >
                <option value="">All</option>
                <option value="submitted">Submitted</option>
                <option value="under-review">Under Review</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <button
              onClick={load}
              aria-label="Refresh submissions"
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
                  <th className="py-2 pl-6">Team</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Evaluations</th>
                  <th className="py-2">Submitted</th>
                  <th className="py-2">Repo</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer"
                    onClick={() => router.push(`/admin/submissions/${s.id}`)}
                    onKeyDown={(e) => {
                      if ((e as any).key === 'Enter') router.push(`/admin/submissions/${s.id}`);
                    }}
                    tabIndex={0}
                  >
                    <td className="py-3 font-semibold text-[#0f172a] pl-6">
                      <span className="text-[#5425FF]">{s.teamName || s.id}</span>
                    </td>
                    <td className="py-3">
                      {(() => {
                        const st = (s.submissionStatus || '').toLowerCase();
                        if (st === 'accepted') return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">Accepted</span>;
                        if (st === 'under-review' || st === 'submitted') return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">{st === 'under-review' ? 'Under review' : 'Submitted'}</span>;
                        if (st === 'rejected') return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">Rejected</span>;
                        return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">Unknown</span>;
                      })()}
                    </td>
                    <td className="py-3">{s.evaluationCount ?? 0}</td>
                    <td className="py-3 text-[#334155]">{s.submittedAt ? new Date(s.submittedAt).toLocaleString() : '—'}</td>
                    <td className="py-3">
                      {s.repoUrl ? (
                        <a
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#5425FF] hover:underline"
                          href={s.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
                {submissions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#94a3b8]">
                      No submissions found.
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


