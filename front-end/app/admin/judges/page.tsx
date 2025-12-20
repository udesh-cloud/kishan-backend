'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { adminCreateJudge, adminDeleteJudge, adminGetJudges, adminUpdateJudge } from '@/lib/api';

type Judge = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  isActive: boolean;
  dateAdded: string;
  assignmentLoad: number;
};

export default function AdminJudgesPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [limit] = useState(6);
  const [totalCount, setTotalCount] = useState(0);
  const [judges, setJudges] = useState<Judge[]>([]);

  const [createForm, setCreateForm] = useState({ email: '', firstName: '', lastName: '' });
  const [creating, setCreating] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminGetJudges(page, limit);
      setJudges(res.judges || []);
      setTotalCount(res.totalCount || 0);
    } catch (e: any) {
      setError(e.message || 'Failed to load judges');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit]);

  const stats = useMemo(() => {
    const active = judges.filter((j) => j.isActive).length;
    const inactive = judges.filter((j) => !j.isActive).length;
    return { active, inactive };
  }, [judges]);

  const onCreate = async () => {
    setError(null);
    setMessage(null);
    if (!createForm.email || !createForm.firstName || !createForm.lastName) {
      setError('Email, first name, and last name are required');
      return;
    }
    setCreating(true);
    try {
      const res = await adminCreateJudge(createForm);
      setMessage(res.message || 'Judge created');
      setCreateForm({ email: '', firstName: '', lastName: '' });
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to create judge');
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (judgeId: string, isActive: boolean) => {
    setError(null);
    setMessage(null);
    try {
      const res = await adminUpdateJudge(judgeId, { isActive: !isActive });
      setMessage(res.message || 'Updated');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to update judge');
    }
  };

  const resetPassword = async (judgeId: string) => {
    setError(null);
    setMessage(null);
    try {
      const res = await adminUpdateJudge(judgeId, { resetPassword: true });
      setMessage(res.message || 'Password reset triggered');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to trigger password reset');
    }
  };

  const deleteJudge = async (judgeId: string, type: 'soft' | 'hard') => {
    setError(null);
    setMessage(null);
    try {
      const res = await adminDeleteJudge(judgeId, type);
      setMessage(res.message || 'Deleted');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to delete judge');
    }
  };

  function RowActions({
    j,
  }: {
    j: Judge;
  }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      const handler = (e: MouseEvent) => {
        if (!ref.current) return;
        if (ref.current.contains(e.target as Node)) return;
        setOpen(false);
      };
      document.addEventListener('mousedown', handler);
      return () => document.removeEventListener('mousedown', handler);
    }, []);

    return (
      <div className="relative" ref={ref}>
        <button
          type="button"
          aria-label="Open actions"
          onClick={() => setOpen((s) => !s)}
          className="p-2 rounded-full hover:bg-gray-100"
        >
          <span className="material-symbols-rounded">more_vert</span>
        </button>
        {open && (
          <div className="absolute right-full mr-2 top-1/2 -translate-y-1/2 w-48 bg-white border border-gray-100 rounded-xl shadow-lg z-20 p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                toggleActive(j.id, j.isActive);
              }}
              className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-gray-50 flex items-center gap-2"
            >
              <span className="material-symbols-rounded text-base text-gray-600">{j.isActive ? 'person_remove' : 'person_add'}</span>
              <span>{j.isActive ? 'Deactivate' : 'Activate'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                resetPassword(j.id);
              }}
              className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-gray-50 flex items-center gap-2"
            >
              <span className="material-symbols-rounded text-base text-gray-600">vpn_key</span>
              <span>Reset Password</span>
            </button>
            <div className="border-t border-gray-100 my-2" />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                deleteJudge(j.id, 'soft');
              }}
              className="w-full text-left px-3 py-2 rounded-md text-sm text-yellow-700 hover:bg-yellow-50 flex items-center gap-2"
            >
              <span className="material-symbols-rounded text-base text-yellow-700">delete_outline</span>
              <span>Remove (soft)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                deleteJudge(j.id, 'hard');
              }}
              className="w-full text-left mt-1 px-3 py-2 rounded-md text-sm text-red-700 hover:bg-red-50 flex items-center gap-2"
            >
              <span className="material-symbols-rounded text-base text-red-700">delete_forever</span>
              <span>Remove (hard)</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-silkscreen text-[#0f172a]">Judges</h1>
          <p className="text-[#64748b] font-figtree mt-1">Create and manage judge accounts.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total', value: totalCount, color: '#5425FF', bgGradient: 'from-slate-50 to-white' },
          { label: 'Active', value: stats.active, color: '#10B981', bgGradient: 'from-emerald-50 to-white' },
          { label: 'Inactive', value: stats.inactive, color: '#F59E0B', bgGradient: 'from-orange-50 to-white' },
        ].map((c) => (
          <div key={c.label} className={`bg-gradient-to-br ${c.bgGradient} rounded-2xl p-4 shadow-sm border border-gray-100 hover:border-[#5425FF]/30 hover:shadow-md transition-all duration-200`}>
            <p className="text-sm font-figtree text-[#64748b]">{c.label}</p>
            <p className="text-2xl font-semibold" style={{ color: c.color }}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {(error || message) && (
        <div
          className={`px-4 py-3 rounded-xl font-figtree flex items-center gap-2 border ${
            error ? 'bg-red-50 border-red-200 text-red-800' : 'bg-green-50 border-green-200 text-green-800'
          }`}
        >
          <span className="material-symbols-rounded">{error ? 'error' : 'check_circle'}</span>
          {error || message}
        </div>
      )}

      {/* Create */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
          <span className="material-symbols-rounded">person_add</span>
          Create Judge
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={createForm.email}
            onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="Email"
            className="px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
          />
          <input
            value={createForm.firstName}
            onChange={(e) => setCreateForm((p) => ({ ...p, firstName: e.target.value }))}
            placeholder="First name"
            className="px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
          />
          <input
            value={createForm.lastName}
            onChange={(e) => setCreateForm((p) => ({ ...p, lastName: e.target.value }))}
            placeholder="Last name"
            className="px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
          />
        </div>
        <div className="mt-4">
          <button
            disabled={creating}
            onClick={onCreate}
            className="px-5 py-3 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50"
          >
            {creating ? 'Creating...' : 'Create & Send Invite'}
          </button>
        </div>
        <p className="text-xs text-[#64748b] font-figtree mt-3">
          Note: the backend currently sets a placeholder password and emails a reset link. If you need a separate status
          like “Invited / Pending Password”, we’ll need backend support (e.g. a flag).
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-silkscreen text-[#5425FF]">Judges List</h2>
          <button
            onClick={load}
            aria-label="Refresh"
            className="p-2 rounded-xl border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50"
          >
            <span className="material-symbols-rounded">refresh</span>
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-[#5425FF] font-figtree">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5425FF]" />
            <span className="ml-3">Loading...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-base font-figtree">
              <thead>
                <tr className="text-left text-[#64748b] bg-gray-50">
                  <th className="py-2 pl-6">Name</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Active</th>
                  <th className="py-2">Load</th>
                  <th className="py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {judges.map((j) => (
                  <tr key={j.id} className="border-t border-gray-100 bg-white hover:bg-gray-50">
                      <td className="py-4 pl-6 font-semibold text-[#0f172a]">
                        <div className="flex items-center gap-4">
                          <div className="h-9 w-9 rounded-full bg-gray-100 flex items-center justify-center text-sm font-semibold text-gray-700">
                            {((j.firstName || j.email || '').charAt(0) || 'J').toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold">{(j.firstName || '') + ' ' + (j.lastName || '')}</div>
                            <div className="text-xs text-[#94a3b8]">Added {new Date(j.dateAdded).toLocaleDateString()}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-[#334155]">{j.email}</td>
                      <td className="py-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          j.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {j.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                      <td className="py-4">{j.assignmentLoad}</td>
                      <td className="py-4 text-center">
                        <RowActions j={j} />
                      </td>
                  </tr>
                ))}
                {judges.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#94a3b8]">
                      No judges found.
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
              Page {page} of {totalPages}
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


