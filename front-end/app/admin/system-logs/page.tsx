"use client";

import { useEffect, useState } from 'react';
import { adminGetAuditLogs } from '@/lib/api';

export default function SystemLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchAction, setSearchAction] = useState('');
  const [searchUser, setSearchUser] = useState('');

  const load = async (p = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminGetAuditLogs(p, limit);
      setLogs(res.logs || []);
      setPage(res.page || p);
    } catch (e: any) {
      setError(e.message || 'Failed to load logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
  }, []);

  const filtered = logs.filter((l) => {
    // action type filter (substring) and user email filter
    const actionMatch = searchAction ? (l.action || '').toString().toLowerCase().includes(searchAction.toLowerCase()) : true;
    const userEmail = (l.admin?.email || '') as string;
    const userMatch = searchUser ? userEmail.toLowerCase().includes(searchUser.toLowerCase()) : true;
    return actionMatch && userMatch;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-silkscreen text-[#0f172a]">System Logs</h1>
        <p className="text-sm text-[#64748b] mt-1">Audit trail of admin actions for the selected hackathon.</p>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center gap-3 mb-4">
          <input
            placeholder="Filter by action type (e.g. BULK_ASSIGN)"
            value={searchAction}
            onChange={(e) => setSearchAction(e.target.value)}
            className="px-4 py-2 border rounded-lg w-1/3"
          />
          <input
            placeholder="Filter by user email"
            value={searchUser}
            onChange={(e) => setSearchUser(e.target.value)}
            className="px-4 py-2 border rounded-lg w-1/3"
          />
          <button
            onClick={() => load(1)}
            className="px-4 py-2 rounded-lg bg-[#5425FF] text-white"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-[#5425FF]">Loading...</div>
        ) : error ? (
          <div className="py-6 text-red-600">{error}</div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-xs font-semibold">Timestamp</th>
                    <th className="px-4 py-2 text-xs font-semibold">User</th>
                    <th className="px-4 py-2 text-xs font-semibold">Action Type</th>
                    <th className="px-4 py-2 text-xs font-semibold">Description</th>
                    <th className="px-4 py-2 text-xs font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l) => (
                    <tr key={l.id} className="border-t hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm">{new Date(l.created_at).toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm">{l.admin?.email || 'system'}</td>
                      <td className="px-4 py-3 text-sm">{l.action}</td>
                      <td className="px-4 py-3 text-sm break-words max-w-xl">{typeof l.details === 'string' ? l.details : JSON.stringify(l.details)}</td>
                      <td className="px-4 py-3 text-sm">{(l.status || 'Success')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-[#64748b]">Showing {filtered.length} of {logs.length} entries (local filters applied)</div>
              <div className="flex items-center gap-2">
                <button disabled={page <= 1} onClick={() => load(page - 1)} className="px-3 py-2 border rounded">Prev</button>
                <button onClick={() => load(page + 1)} className="px-3 py-2 border rounded">Next</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
