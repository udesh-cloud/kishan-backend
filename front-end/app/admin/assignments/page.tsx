'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminAssignTeams, adminAutoBalance, adminGetJudgeAssignments, adminReassignTeam, adminGetJudges, adminGetTeams } from '@/lib/api';
import Papa from 'papaparse';

export default function AdminAssignmentsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [matrix, setMatrix] = useState<any[]>([]);

  // New state for judges and teams
  const [judges, setJudges] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Assignment form
  const [selectedJudge, setSelectedJudge] = useState<string>('');
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [assignments, setAssignments] = useState<{ judgeId: string; teamId: string; judgeName: string; teamName: string }[]>([]);

  const [bulkText, setBulkText] = useState<string>(
    JSON.stringify([{ judgeId: '', teamId: '' }], null, 2)
  );
  const [reassignForm, setReassignForm] = useState({ teamId: '', oldJudgeId: '', newJudgeId: '' });
  const [working, setWorking] = useState(false);
  // NOTE: Reassign will be shown as an inline tab instead of a modal
  
  // Tab state for assignment methods (includes reassign & autobalance)
  const [activeTab, setActiveTab] = useState<'manual' | 'csv' | 'bulk-select' | 'reassign' | 'autobalance' | null>(null);
  
  // Dropdown open state for Assign button
  const [dropdownOpen, setDropdownOpen] = useState(false);
  
  // CSV import state
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvPreview, setCsvPreview] = useState<{ judgeName: string; teamName: string }[]>([]);
  
  // Bulk multi-select state
  const [selectedJudgeForBulk, setSelectedJudgeForBulk] = useState<string>('');
  const [selectedTeamsForBulk, setSelectedTeamsForBulk] = useState<string[]>([]);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminGetJudgeAssignments();
      setMatrix(res.assignmentMatrix || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load assignment matrix');
    } finally {
      setLoading(false);
    }
  };

  const loadJudgesAndTeams = async () => {
    try {
      setLoadingData(true);
      const [judgesRes, teamsRes] = await Promise.all([
        adminGetJudges(1, 100),
        adminGetTeams(1, 100, { status: 'verified' })
      ]);
      setJudges(judgesRes.judges || []);
      setTeams(teamsRes.teams || []);
    } catch (e: any) {
      console.error('Failed to load judges/teams:', e);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    load();
    loadJudgesAndTeams();
  }, []);

  // Ensure manual tab is active on client mount (avoid SSR/hydration showing wrong tab)
  useEffect(() => {
    // Keep null initially so dropdown shows "Select an option"
  }, []);

  const totals = useMemo(() => {
    const totalJudges = matrix.length;
    const totalAssigned = matrix.reduce((acc, j) => acc + (j?.loadStats?.totalAssigned || 0), 0);
    const totalCompleted = matrix.reduce((acc, j) => acc + (j?.loadStats?.completedCount || 0), 0);
    const totalPending = matrix.reduce((acc, j) => acc + (j?.loadStats?.pendingCount || 0), 0);
    return { totalJudges, totalAssigned, totalCompleted, totalPending };
  }, [matrix]);

  const addAssignment = () => {
    if (!selectedJudge || !selectedTeam) {
      setError('Please select both a judge and a team');
      return;
    }

    // Check if this assignment already exists
    const exists = assignments.find(a => a.judgeId === selectedJudge && a.teamId === selectedTeam);
    if (exists) {
      setError('This assignment already exists in the list');
      return;
    }

    const judge = judges.find(j => j.id === selectedJudge);
    const team = teams.find(t => t.id === selectedTeam);

    setAssignments([...assignments, {
      judgeId: selectedJudge,
      teamId: selectedTeam,
      judgeName: judge ? `${judge.firstName || ''} ${judge.lastName || ''}`.trim() || judge.email : selectedJudge,
      teamName: team?.name || selectedTeam
    }]);

    setSelectedJudge('');
    setSelectedTeam('');
    setError(null);
  };

  const removeAssignment = (index: number) => {
    setAssignments(assignments.filter((_, i) => i !== index));
  };

  const createAssignments = async () => {
    if (assignments.length === 0) {
      setError('Please add at least one assignment');
      return;
    }

    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const payload = assignments.map(a => ({ judgeId: a.judgeId, teamId: a.teamId }));
      const res = await adminAssignTeams(payload);
      setMessage(res.message || `Successfully created ${assignments.length} assignment(s)`);
      setAssignments([]);
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to create assignments');
    } finally {
      setWorking(false);
    }
  };

  const downloadCSVTemplate = () => {
    const template = 'judge_email,team_name\njudge1@example.com,Team Alpha\njudge2@example.com,Team Beta';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assignment_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFile(file);
    setCsvErrors([]);
    setCsvPreview([]);

    // First try parsing with headers. Transform headers to normalized lowercase keys.
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => (h || '').toString().trim().toLowerCase(),
      complete: (results) => {
        const fields = results.meta.fields || [];

        const hasJudgeHeader = fields.some((f: any) => String(f).toLowerCase() === 'judge_email');
        const hasTeamHeader = fields.some((f: any) => String(f).toLowerCase() === 'team_name');

        const errors: string[] = [];
        const preview: { judgeName: string; teamName: string }[] = [];

        if (hasJudgeHeader && hasTeamHeader) {
          const data = results.data as any[];
          data.forEach((row, index) => {
            const judgeVal = (row['judge_email'] || '').toString().trim();
            const teamVal = (row['team_name'] || '').toString().trim();
            if (!judgeVal || !teamVal) {
              errors.push(`Row ${index + 2}: Missing judge_email or team_name`);
            } else {
              preview.push({ judgeName: judgeVal, teamName: teamVal });
            }
          });

          setCsvErrors(errors);
          setCsvPreview(preview);
          return;
        }

        // If headers not present or wrong, try parsing as headerless CSV and map first two columns
        Papa.parse(file, {
          header: false,
          skipEmptyLines: true,
          complete: (r2) => {
            const data = r2.data as any[];
            data.forEach((row, index) => {
              // row may be an array or object-like; normalize to array
              const cols = Array.isArray(row) ? row : Object.values(row);
              const judgeVal = (cols[0] || '').toString().trim();
              const teamVal = (cols[1] || '').toString().trim();
              if (!judgeVal || !teamVal) {
                // For headerless, row 1 is the first data row
                errors.push(`Row ${index + 1}: Missing judge_email or team_name`);
              } else {
                preview.push({ judgeName: judgeVal, teamName: teamVal });
              }
            });

            if (preview.length === 0) {
              // If still no valid rows, show a helpful message
              if (errors.length === 0) {
                setCsvErrors(['No valid rows found. Ensure CSV has two columns: judge_email, team_name (header optional).']);
              } else {
                setCsvErrors(errors);
              }
            } else {
              setCsvErrors(errors);
              setCsvPreview(preview);
            }
          },
          error: (error) => {
            setCsvErrors([`Failed to parse CSV: ${error.message}`]);
          }
        });
      },
      error: (error) => {
        setCsvErrors([`Failed to parse CSV: ${error.message}`]);
      }
    });
  };

  const runCSVImport = async () => {
    if (!csvFile || csvPreview.length === 0) {
      setError('Please upload a valid CSV file');
      return;
    }

    setError(null);
    setMessage(null);
    setWorking(true);
    
    const errors: string[] = [];
    const successCount = { count: 0 };
    
    try {
      // Map judge emails and team names to IDs
      const assignmentsToCreate: { judgeId: string; teamId: string }[] = [];
      
      for (const item of csvPreview) {
        const judge = judges.find(j => j.email === item.judgeName);
        const team = teams.find(t => t.name === item.teamName);
        
        if (!judge) {
          errors.push(`Judge not found: ${item.judgeName}`);
          continue;
        }
        if (!team) {
          errors.push(`Team not found: ${item.teamName}`);
          continue;
        }
        
        assignmentsToCreate.push({ judgeId: judge.id, teamId: team.id });
      }
      
      if (assignmentsToCreate.length === 0) {
        throw new Error('No valid assignments found in CSV');
      }
      
      // Create assignments one by one to handle partial failures
      for (const assignment of assignmentsToCreate) {
        try {
          await adminAssignTeams([assignment]);
          successCount.count++;
        } catch (e: any) {
          const judge = judges.find(j => j.id === assignment.judgeId);
          const team = teams.find(t => t.id === assignment.teamId);
          errors.push(`Failed to assign ${team?.name || 'team'} to ${judge?.email || 'judge'}: ${e.message}`);
        }
      }
      
      const resultMessage = `Successfully created ${successCount.count} assignment(s)${errors.length > 0 ? ` with ${errors.length} error(s)` : ''}`;
      setMessage(resultMessage);
      if (errors.length > 0) {
        setCsvErrors(errors);
      } else {
        setCsvFile(null);
        setCsvPreview([]);
      }
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to import CSV');
    } finally {
      setWorking(false);
    }
  };

  const runBulkMultiSelect = async () => {
    if (!selectedJudgeForBulk || selectedTeamsForBulk.length === 0) {
      setError('Please select a judge and at least one team');
      return;
    }

    setError(null);
    setMessage(null);
    setWorking(true);
    
    const errors: string[] = [];
    let successCount = 0;
    
    try {
      for (const teamId of selectedTeamsForBulk) {
        try {
          await adminAssignTeams([{ judgeId: selectedJudgeForBulk, teamId }]);
          successCount++;
        } catch (e: any) {
          const team = teams.find(t => t.id === teamId);
          errors.push(`Failed to assign ${team?.name || teamId}: ${e.message}`);
        }
      }
      
      const judge = judges.find(j => j.id === selectedJudgeForBulk);
      const resultMessage = `Successfully assigned ${successCount} team(s) to ${judge?.firstName} ${judge?.lastName}${errors.length > 0 ? ` with ${errors.length} error(s)` : ''}`;
      setMessage(resultMessage);
      
      if (errors.length > 0) {
        setError(errors.join('; '));
      } else {
        setSelectedJudgeForBulk('');
        setSelectedTeamsForBulk([]);
      }
      
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to create bulk assignments');
    } finally {
      setWorking(false);
    }
  };

  const runBulkAssign = async () => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const parsed = JSON.parse(bulkText);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Assignments must be a non-empty JSON array');
      }
      const invalid = parsed.find((a: any) => !a?.judgeId || !a?.teamId);
      if (invalid) {
        throw new Error('Each assignment must include valid judgeId and teamId (UUID strings).');
      }
      const res = await adminAssignTeams(parsed);
      setMessage(res.message || 'Assignments created');
      setBulkText(JSON.stringify([{ judgeId: '', teamId: '' }], null, 2));
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to assign teams');
    } finally {
      setWorking(false);
    }
  };

  const runReassign = async () => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const { teamId, oldJudgeId, newJudgeId } = reassignForm;
      if (!teamId || !oldJudgeId || !newJudgeId) throw new Error('All fields are required for reassignment');
      const res = await adminReassignTeam({ teamId, oldJudgeId, newJudgeId });
      setMessage(res.message || 'Team reassigned successfully');
      setReassignForm({ teamId: '', oldJudgeId: '', newJudgeId: '' });
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to reassign team');
    } finally {
      setWorking(false);
    }
  };

  const runAutoBalance = async () => {
    setError(null);
    setMessage(null);
    setWorking(true);
    try {
      const res = await adminAutoBalance();
      setMessage(res.message || 'Auto-balance completed');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to auto-balance');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-silkscreen text-[#0f172a]">Judge Assignments</h1>
        <p className="text-[#64748b] font-figtree mt-1">View the assignment matrix and manage workload distribution.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Judges', value: totals.totalJudges, color: '#5425FF', icon: 'gavel', bgGradient: 'from-slate-200 to-white' },
          { label: 'Total Assigned', value: totals.totalAssigned, color: '#3B82F6', icon: 'assignment', bgGradient: 'from-blue-200 to-white' },
          { label: 'Completed', value: totals.totalCompleted, color: '#10B981', icon: 'check_circle', bgGradient: 'from-emerald-200 to-white' },
          { label: 'Pending', value: totals.totalPending, color: '#F59E0B', icon: 'pending', bgGradient: 'from-orange-200 to-white' },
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

      {(error || message) && (
        <div
          className={`px-4 py-3 rounded-xl font-figtree flex items-center gap-2 border ${
            error ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span className="material-symbols-rounded">{error ? 'error' : 'check_circle'}</span>
          {error || message}
        </div>
      )}

      {/* 2-Column Layout: Matrix (left) + Assign (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT: Assignment Matrix */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-silkscreen text-[#5425FF] flex items-center gap-2">
              <span className="material-symbols-rounded">grid_view</span>
              Assignment Matrix
            </h2>
            <button
              onClick={load}
              aria-label="Refresh"
              className="p-2 rounded-xl border border-gray-200 text-[#64748b] hover:bg-gray-50 hover:text-[#0f172a] transition-colors"
            >
              <span className="material-symbols-rounded">refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center text-[#5425FF] font-figtree">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
              <span className="mt-3 text-[#64748b]">Loading assignments...</span>
            </div>
          ) : matrix.length === 0 ? (
            <div className="text-center py-16">
              <span className="material-symbols-rounded text-6xl text-gray-200 mb-4 block">assignment_late</span>
              <p className="text-lg text-[#94a3b8] font-figtree">No judges found</p>
              <p className="text-sm text-[#cbd5e1] font-figtree mt-1">Create judge accounts to get started</p>
            </div>
          ) : (
            <div className="space-y-4">
              {matrix.map((j: any) => (
                <div
                  key={j.judgeId}
                  className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-5 border border-gray-100 hover:border-[#5425FF]/30 hover:shadow-md transition-all duration-200"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5425FF] to-[#7B61FF] flex items-center justify-center text-white font-semibold text-sm">
                      {(j.judgeName || j.judgeEmail || 'J').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-figtree font-semibold text-[#0f172a] truncate">
                        {j.judgeName || j.judgeEmail || j.judgeId}
                      </p>
                      <p className="text-xs text-[#64748b] font-figtree flex items-center gap-1">
                        <span className="material-symbols-rounded text-xs">assignment</span>
                        {j.totalLoad || 0} teams assigned
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(j.teamsAssigned || []).map((t: any) => (
                      <span
                        key={t.teamId}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#5425FF]/20 text-[#0f172a] text-sm font-figtree shadow-sm"
                      >
                        <span className="material-symbols-rounded text-sm text-[#5425FF]">groups</span>
                        {t.teamName || t.teamId}
                      </span>
                    ))}
                    {(j.teamsAssigned || []).length === 0 && (
                      <span className="text-sm text-[#94a3b8] font-figtree italic">No teams assigned</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Assign Card with Dropdown */}
        <div className="lg:col-span-1 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-fit">
          <h2 className="text-xl font-silkscreen text-[#0f172a] mb-4 flex items-center gap-2">
            <span className="material-symbols-rounded text-[#5425FF]">add_circle</span>
            Assign
          </h2>

          {/* Custom Dropdown */}
          <div className="relative mb-6">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-full px-4 py-3 rounded-xl border-2 border-[#5425FF] bg-white text-[#0f172a] font-figtree font-semibold flex items-center justify-between hover:bg-[#5425FF]/5 transition-colors"
            >
              <span className="flex items-center gap-2">
                {activeTab === 'manual' && <><span className="material-symbols-rounded text-emerald-500">touch_app</span> Manual</>}
                {activeTab === 'csv' && <><span className="material-symbols-rounded text-blue-500">upload_file</span> CSV Import</>}
                {activeTab === 'bulk-select' && <><span className="material-symbols-rounded text-purple-500">checklist</span> Bulk Multi-Select</>}
                {activeTab === 'reassign' && <><span className="material-symbols-rounded text-orange-500">swap_horiz</span> Reassign Team</>}
                {activeTab === 'autobalance' && <><span className="material-symbols-rounded text-amber-500">balance</span> Auto-Balance</>}
                {!activeTab && <><span className="material-symbols-rounded text-gray-400">apps</span> Select Method</>}
              </span>
              <span className={`material-symbols-rounded transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}>expand_more</span>
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-20 overflow-hidden">
                {[
                  { key: 'manual', label: 'Manual', icon: 'touch_app', color: 'text-emerald-500', bg: 'hover:bg-emerald-50' },
                  { key: 'csv', label: 'CSV Import', icon: 'upload_file', color: 'text-blue-500', bg: 'hover:bg-blue-50' },
                  { key: 'bulk-select', label: 'Bulk Multi-Select', icon: 'checklist', color: 'text-purple-500', bg: 'hover:bg-purple-50' },
                  { key: 'reassign', label: 'Reassign Team', icon: 'swap_horiz', color: 'text-orange-500', bg: 'hover:bg-orange-50' },
                  { key: 'autobalance', label: 'Auto-Balance', icon: 'balance', color: 'text-amber-500', bg: 'hover:bg-amber-50' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => {
                      setActiveTab(opt.key as any);
                      setDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-3 flex items-center gap-3 font-figtree text-left ${opt.bg} transition-colors ${activeTab === opt.key ? 'bg-gray-50' : ''}`}
                  >
                    <span className={`material-symbols-rounded ${opt.color}`}>{opt.icon}</span>
                    <span className="text-[#0f172a]">{opt.label}</span>
                    {activeTab === opt.key && <span className="material-symbols-rounded text-[#5425FF] ml-auto">check</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Form Content Based on Selection */}
          {!activeTab && (
            <div className="text-center py-8">
              <span className="material-symbols-rounded text-5xl text-gray-200 mb-3 block">assignment_add</span>
              <p className="text-sm text-[#94a3b8] font-figtree">Select a method above to create assignments</p>
            </div>
          )}

          {/* Manual Assignment */}
          {activeTab === 'manual' && (
            <div className="space-y-4">
              <p className="text-sm text-[#64748b] font-figtree">Select judge and team to create assignment</p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">Judge</label>
                  <select
                    value={selectedJudge}
                    onChange={(e) => setSelectedJudge(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-[#5425FF] focus:border-transparent bg-white"
                    disabled={loadingData}
                  >
                    <option value="">-- Choose Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>
                        {judge.firstName} {judge.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">Team</label>
                  <select
                    value={selectedTeam}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-[#5425FF] focus:border-transparent bg-white"
                    disabled={loadingData}
                  >
                    <option value="">-- Choose Team --</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={addAssignment}
                  disabled={!selectedJudge || !selectedTeam || loadingData}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#5425FF] text-white font-figtree font-semibold text-sm hover:bg-[#4319CC] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-rounded text-sm">add</span>
                  Add to List
                </button>
              </div>

              {/* Assignment List */}
              {assignments.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-figtree font-semibold text-[#64748b] uppercase tracking-wide">
                      Queue ({assignments.length})
                    </span>
                    <button onClick={() => setAssignments([])} className="text-xs text-red-500 hover:text-red-600 font-figtree">Clear</button>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {assignments.map((a, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg text-sm">
                        <span className="font-figtree text-[#0f172a] truncate flex-1">{a.judgeName} → {a.teamName}</span>
                        <button onClick={() => removeAssignment(i)} className="text-red-500 hover:text-red-600 ml-2">
                          <span className="material-symbols-rounded text-sm">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={createAssignments}
                    disabled={working || assignments.length === 0}
                    className="w-full mt-3 px-4 py-3 rounded-lg bg-emerald-500 text-white font-figtree font-semibold hover:bg-emerald-600 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {working ? (
                      <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Creating...</>
                    ) : (
                      <><span className="material-symbols-rounded text-sm">check_circle</span> Create {assignments.length} Assignment{assignments.length !== 1 ? 's' : ''}</>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* CSV Import */}
          {activeTab === 'csv' && (
            <div className="space-y-4">
              <p className="text-sm text-[#64748b] font-figtree">Upload CSV with judge emails and team names</p>
              
              <button
                onClick={downloadCSVTemplate}
                className="text-xs text-[#5425FF] hover:text-[#4319CC] font-figtree font-semibold flex items-center gap-1"
              >
                <span className="material-symbols-rounded text-sm">download</span>
                Download Template
              </button>

              <div>
                <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">CSV File</label>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCSVUpload}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-[#5425FF] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-blue-500 file:text-white file:text-xs file:font-semibold file:cursor-pointer hover:file:bg-blue-600"
                />
              </div>

              {csvPreview.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-3 max-h-32 overflow-y-auto">
                  <p className="text-xs font-figtree font-semibold text-[#64748b] mb-2">{csvPreview.length} assignments found</p>
                  <div className="space-y-1">
                    {csvPreview.slice(0, 5).map((item, idx) => (
                      <p key={idx} className="text-xs text-[#0f172a] font-figtree truncate">{item.judgeName} → {item.teamName}</p>
                    ))}
                    {csvPreview.length > 5 && <p className="text-xs text-[#94a3b8]">...and {csvPreview.length - 5} more</p>}
                  </div>
                </div>
              )}

              {csvErrors.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-xs font-figtree font-semibold text-amber-700 mb-1">Warnings:</p>
                  {csvErrors.slice(0, 3).map((err, idx) => (
                    <p key={idx} className="text-xs text-amber-600 font-figtree">{err}</p>
                  ))}
                </div>
              )}

              <button
                disabled={working || csvPreview.length === 0}
                onClick={runCSVImport}
                className="w-full px-4 py-3 rounded-lg bg-blue-500 text-white font-figtree font-semibold hover:bg-blue-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {working ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Processing...</>
                ) : (
                  <><span className="material-symbols-rounded text-sm">upload</span> Import {csvPreview.length} Assignment{csvPreview.length !== 1 ? 's' : ''}</>
                )}
              </button>
            </div>
          )}

          {/* Bulk Multi-Select */}
          {activeTab === 'bulk-select' && (
            <div className="space-y-4">
              <p className="text-sm text-[#64748b] font-figtree">Select one judge and multiple teams</p>

              <div>
                <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">Judge</label>
                <select
                  value={selectedJudgeForBulk}
                  onChange={(e) => setSelectedJudgeForBulk(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-[#5425FF] bg-white"
                  disabled={loadingData}
                >
                  <option value="">-- Choose Judge --</option>
                  {judges.map((judge) => (
                    <option key={judge.id} value={judge.id}>{judge.firstName} {judge.lastName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">
                  Teams ({selectedTeamsForBulk.length} selected)
                </label>
                <div className="border border-gray-200 rounded-lg p-2 max-h-48 overflow-y-auto bg-white">
                  {teams.length === 0 ? (
                    <p className="text-xs text-[#94a3b8] font-figtree text-center py-3">No teams available</p>
                  ) : (
                    <div className="space-y-1">
                      <label className="flex items-center gap-2 p-2 rounded hover:bg-purple-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedTeamsForBulk.length === teams.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTeamsForBulk(teams.map(t => t.id));
                            } else {
                              setSelectedTeamsForBulk([]);
                            }
                          }}
                          className="w-4 h-4 text-purple-500 rounded focus:ring-purple-500"
                        />
                        <span className="font-figtree font-semibold text-xs text-purple-600">Select All</span>
                      </label>
                      {teams.map((team) => (
                        <label key={team.id} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedTeamsForBulk.includes(team.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedTeamsForBulk([...selectedTeamsForBulk, team.id]);
                              } else {
                                setSelectedTeamsForBulk(selectedTeamsForBulk.filter(id => id !== team.id));
                              }
                            }}
                            className="w-4 h-4 text-purple-500 rounded focus:ring-purple-500"
                          />
                          <span className="font-figtree text-sm text-[#0f172a]">{team.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                disabled={working || !selectedJudgeForBulk || selectedTeamsForBulk.length === 0}
                onClick={runBulkMultiSelect}
                className="w-full px-4 py-3 rounded-lg bg-purple-500 text-white font-figtree font-semibold hover:bg-purple-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {working ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Creating...</>
                ) : (
                  <><span className="material-symbols-rounded text-sm">check_circle</span> Assign {selectedTeamsForBulk.length} Team{selectedTeamsForBulk.length !== 1 ? 's' : ''}</>
                )}
              </button>
            </div>
          )}

          {/* Reassign Team */}
          {activeTab === 'reassign' && (
            <div className="space-y-4">
              <p className="text-sm text-[#64748b] font-figtree">Move a team from one judge to another</p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">Team</label>
                  <select
                    value={reassignForm.teamId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, teamId: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    <option value="">-- Select Team --</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">Current Judge</label>
                  <select
                    value={reassignForm.oldJudgeId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, oldJudgeId: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    <option value="">-- Current Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>{judge.firstName} {judge.lastName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-figtree font-semibold text-[#64748b] mb-1.5 uppercase tracking-wide">New Judge</label>
                  <select
                    value={reassignForm.newJudgeId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, newJudgeId: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg font-figtree text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    <option value="">-- New Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>{judge.firstName} {judge.lastName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                disabled={working}
                onClick={runReassign}
                className="w-full px-4 py-3 rounded-lg bg-orange-500 text-white font-figtree font-semibold hover:bg-orange-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {working ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Working...</>
                ) : (
                  <><span className="material-symbols-rounded text-sm">swap_horiz</span> Reassign Team</>
                )}
              </button>
            </div>
          )}

          {/* Auto-Balance */}
          {activeTab === 'autobalance' && (
            <div className="space-y-4">
              <p className="text-sm text-[#64748b] font-figtree">Automatically redistribute to balance workloads</p>
              
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-rounded text-amber-500">info</span>
                  <div>
                    <p className="text-sm font-figtree font-semibold text-amber-800">How it works</p>
                    <p className="text-xs text-amber-700 font-figtree mt-1">This will analyze current assignments and redistribute teams to ensure each judge has a similar workload.</p>
                  </div>
                </div>
              </div>
              
              <button
                onClick={runAutoBalance}
                disabled={working}
                className="w-full px-4 py-3 rounded-lg bg-amber-500 text-white font-figtree font-semibold hover:bg-amber-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {working ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Balancing...</>
                ) : (
                  <><span className="material-symbols-rounded text-sm">balance</span> Run Auto-Balance</>
                )}
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}


