"use client";

import { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle, AlertTriangle, Info } from 'lucide-react';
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

  const formatDetails = (details: any) => {
    if (!details) return '';
    let parsed: any = details;
    if (typeof details === 'string') {
      try {
        parsed = JSON.parse(details);
      } catch (e) {
        // not JSON, return as-is
        return details;
      }
    }

    if (parsed && typeof parsed === 'object') {
      // Prefer message field when available
      if (parsed.message && typeof parsed.message === 'string') return parsed.message;
      // If result.message nested
      if (parsed.result?.message && typeof parsed.result.message === 'string') return parsed.result.message;
      // Otherwise pretty-print key: value pairs (shallow)
      return Object.entries(parsed)
        .map(([k, v]) => {
          if (typeof v === 'object') return `${k}: ${JSON.stringify(v)}`;
          return `${k}: ${v}`;
        })
        .join('\n');
    }

    return String(parsed);
  };

  const renderStatus = (status?: string) => {
    const s = (status || 'Success').toString().toLowerCase();
    if (s === 'success' || s === 'ok') {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-green-700 bg-green-50 border border-green-100">
          <CheckCircle2 size={14} />
          SUCCESS
        </span>
      );
    }
    if (s === 'failed' || s === 'error' || s === 'failure') {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-red-700 bg-red-50 border border-red-100">
          <XCircle size={14} />
          FAILED
        </span>
      );
    }
    if (s === 'warning' || s === 'warn') {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-yellow-700 bg-yellow-50 border border-yellow-100">
          <AlertTriangle size={14} />
          WARNING
        </span>
      );
    }
    if (s === 'info' || s === 'information') {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100">
          <Info size={14} />
          INFO
        </span>
      );
    }
    // fallback neutral
    return (
      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-100">{(status || 'Unknown').toString()}</span>
    );
  };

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

      <div>
        <div className="flex items-center gap-3 mb-4">
          <input
            placeholder="Filter by action type (e.g. BULK_ASSIGN)"
            value={searchAction}
            onChange={(e) => setSearchAction(e.target.value)}
            className="px-4 py-3 border border-gray-200 rounded-xl w-1/3 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
          />
          <input
            placeholder="Filter by user email"
            value={searchUser}
            onChange={(e) => setSearchUser(e.target.value)}
            className="px-4 py-3 border border-gray-200 rounded-xl w-1/3 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
          />
          <div className="ml-auto">
            <button
              onClick={() => load(1)}
              aria-label="Refresh"
              className="p-2 rounded-lg bg-white border border-[#5425FF] text-[#5425FF] shadow-sm hover:bg-[#5425FF]/5"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
        <div className="bg-white rounded-3xl p-6 shadow-lg border border-gray-100">
          {loading ? (
          <div className="py-10 text-center text-[#5425FF]">Loading...</div>
          ) : error ? (
            <div className="py-6 text-red-600">{error}</div>
          ) : (
            <div>
              <div className="overflow-x-auto rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-6 py-3 text-xs font-semibold uppercase text-[#64748b] tracking-wide">Timestamp</th>
                      <th className="px-6 py-3 text-xs font-semibold uppercase text-[#64748b] tracking-wide">User</th>
                      <th className="px-6 py-3 text-xs font-semibold uppercase text-[#64748b] tracking-wide">Action Type</th>
                      <th className="px-6 py-3 text-xs font-semibold uppercase text-[#64748b] tracking-wide">Description</th>
                      <th className="px-6 py-3 text-xs font-semibold uppercase text-[#64748b] tracking-wide">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((l) => (
                      <tr key={l.id} className="border-t hover:bg-gray-50">
                        <td className="px-6 py-5 text-sm leading-relaxed">{new Date(l.created_at).toLocaleString()}</td>
                        <td className="px-6 py-5 text-sm leading-relaxed">{l.admin?.email || 'system'}</td>
                        <td className="px-6 py-5 text-sm leading-relaxed">{l.action}</td>
                        <td className="px-6 py-5 text-sm leading-relaxed break-words max-w-xl whitespace-pre-wrap">{formatDetails(l.details)}</td>
                        <td className="px-6 py-5 text-sm leading-relaxed">{renderStatus(l.status)}</td>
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
    </div>
  );
}
