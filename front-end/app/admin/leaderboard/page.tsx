'use client';

import { useEffect, useState } from 'react';
import { adminAggregateScores, adminComputeLeaderboard, adminGetLeaderboard, adminPublishLeaderboardToggle } from '@/lib/api';

export default function AdminLeaderboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [working, setWorking] = useState(false);
  const [isPublishedFilter, setIsPublishedFilter] = useState<string>(''); // '', 'true', 'false'

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const filter =
        isPublishedFilter === '' ? undefined : isPublishedFilter === 'true' ? true : false;
      const res = await adminGetLeaderboard(filter);
      setRows(Array.isArray(res) ? res : res.leaderboard || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublishedFilter]);

  const runAggregate = async () => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const res = await adminAggregateScores();
      setMessage(res.message || 'Aggregated');
    } catch (e: any) {
      setError(e.message || 'Failed to aggregate');
    } finally {
      setWorking(false);
    }
  };

  const runCompute = async () => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const res = await adminComputeLeaderboard();
      setMessage(res.message || 'Computed');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to compute');
    } finally {
      setWorking(false);
    }
  };

  const togglePublish = async (shouldPublish: boolean) => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const res = await adminPublishLeaderboardToggle(shouldPublish);
      setMessage(`Publish set to ${res.isPublished}`);
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to toggle publish');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-silkscreen text-[#0f172a]">Leaderboard</h1>
        <p className="text-[#64748b] font-figtree mt-1">Aggregate scores, compute ranks, and publish results.</p>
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

      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5">Filter</label>
            <select
              value={isPublishedFilter}
              onChange={(e) => setIsPublishedFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]"
            >
              <option value="">All</option>
              <option value="true">Published</option>
              <option value="false">Unpublished</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={working}
              onClick={runAggregate}
              className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              Aggregate Scores
            </button>
            <button
              disabled={working}
              onClick={runCompute}
              className="px-3 py-1.5 text-sm rounded-lg bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50"
            >
              Compute Leaderboard
            </button>
            <button
              disabled={working}
              onClick={() => togglePublish(true)}
              className="px-3 py-1.5 text-sm rounded-lg bg-green-600 text-white font-figtree font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              Publish
            </button>
            <button
              disabled={working}
              onClick={() => togglePublish(false)}
              className="px-3 py-1.5 text-sm rounded-lg bg-red-600 text-white font-figtree font-semibold hover:bg-red-700 disabled:opacity-50"
            >
              Unpublish
            </button>
            <button
              disabled={working}
              onClick={load}
              className="px-2 py-1.5 text-sm rounded-lg border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              <span className="material-symbols-rounded text-lg">refresh</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
        <h2 className="text-lg font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
          <span className="material-symbols-rounded text-xl">leaderboard</span>
          Internal Leaderboard
        </h2>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-[#5425FF] font-figtree">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5425FF]" />
            <span className="ml-3">Loading...</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((r, idx) => {
              const rank = r.rank ?? idx + 1;
              const isTop3 = rank <= 3;
              
              // Medal emojis and gradient styles for top 3
              const rankStyle = rank === 1 
                ? { bg: 'bg-gradient-to-r from-yellow-200 via-yellow-100 to-yellow-200 border-yellow-300', medal: '🥇', size: 'p-4', textSize: 'text-lg' }
                : rank === 2 
                ? { bg: 'bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 border-gray-300', medal: '🥈', size: 'p-4', textSize: 'text-lg' }
                : rank === 3
                ? { bg: 'bg-gradient-to-r from-orange-200 via-orange-100 to-orange-200 border-orange-300', medal: '🥉', size: 'p-4', textSize: 'text-lg' }
                : { bg: 'bg-white border-gray-200', medal: '', size: 'p-3.5', textSize: 'text-base' };

              return (
                <div
                  key={idx}
                  className={`${rankStyle.bg} ${rankStyle.size} rounded-lg border-2 ${rankStyle.bg.includes('border-') ? '' : 'hover:border-[#5425FF]/30'} transition-all duration-200 hover:shadow-md font-figtree`}
                >
                  <div className="flex items-center justify-between gap-4">
                    {/* Rank & Medal */}
                    <div className="flex items-center gap-3">
                      {isTop3 ? (
                        <div className="flex items-center gap-2">
                          <span className="text-4xl">{rankStyle.medal}</span>
                        </div>
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-bold text-gray-600">{rank}</span>
                        </div>
                      )}
                      
                      {/* Team Name */}
                      <div>
                        <div className={`font-bold ${isTop3 ? 'text-base' : 'text-sm'} text-[#0f172a]`}>
                          {r.teamName || r.team_name || '—'}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {r.category || r.project_category || '—'}
                        </div>
                      </div>
                    </div>

                    {/* Score & Published Status */}
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-xs text-gray-500">Score</div>
                        <div className={`font-bold ${isTop3 ? 'text-lg' : 'text-base'} ${rank === 1 ? 'text-yellow-700' : rank === 2 ? 'text-gray-700' : rank === 3 ? 'text-orange-700' : 'text-[#5425FF]'}`}>
                          {r.score ?? r.final_score ?? '—'}
                        </div>
                      </div>
                      
                      <div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            r.isPublished || r.is_published 
                              ? 'bg-emerald-100 text-emerald-700' 
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {r.isPublished || r.is_published ? 'Published' : 'Draft'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            
            {rows.length === 0 && (
              <div className="py-10 text-center text-[#94a3b8]">
                No leaderboard data yet. Run "Aggregate" then "Compute".
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


