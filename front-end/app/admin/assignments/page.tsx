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
  const [activeTab, setActiveTab] = useState<'manual' | 'csv' | 'bulk-select' | 'reassign' | 'autobalance'>('manual');
  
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
    setActiveTab('manual');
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
          { label: 'Judges', value: totals.totalJudges, color: '#5425FF' },
          { label: 'Total Assigned', value: totals.totalAssigned, color: '#3B82F6' },
          { label: 'Completed', value: totals.totalCompleted, color: '#10B981' },
          { label: 'Pending', value: totals.totalPending, color: '#F59E0B' },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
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

      {/* Assignment Methods - Tabbed Interface */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Tab Headers */}
        <div className="flex border-b border-gray-200 overflow-x-auto">
          <button
            onClick={() => setActiveTab('manual')}
            className={`flex-1 min-w-[160px] px-6 py-3 font-figtree font-semibold text-base transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'manual'
                ? 'bg-[#7B61FF] text-white'
                : 'bg-white text-[#64748b] hover:bg-gray-50'
            }`}
          >
            <span className="material-symbols-rounded text-xl">touch_app</span>
            Manual
          </button>
          <button
            onClick={() => setActiveTab('csv')}
            className={`flex-1 min-w-[160px] px-6 py-3 font-figtree font-semibold text-base transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'csv'
                ? 'bg-[#7B61FF] text-white'
                : 'bg-white text-[#64748b] hover:bg-gray-50'
            }`}
          >
            <span className="material-symbols-rounded text-xl">upload_file</span>
            CSV Import
          </button>
          <button
            onClick={() => setActiveTab('bulk-select')}
            className={`flex-1 min-w-[160px] px-6 py-3 font-figtree font-semibold text-base transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'bulk-select'
                ? 'bg-[#7B61FF] text-white'
                : 'bg-white text-[#64748b] hover:bg-gray-50'
            }`}
          >
            <span className="material-symbols-rounded text-xl">checklist</span>
            Bulk Multi-Select
          </button>

          <button
            onClick={() => setActiveTab('reassign')}
            className={`flex-1 min-w-[160px] px-6 py-3 font-figtree font-semibold text-base transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'reassign'
                ? 'bg-[#7B61FF] text-white'
                : 'bg-white text-[#64748b] hover:bg-gray-50'
            }`}
          >
            <span className="material-symbols-rounded text-xl">swap_horiz</span>
            Reassign Team
          </button>

          <button
            onClick={() => setActiveTab('autobalance')}
            className={`flex-1 min-w-[160px] px-6 py-3 font-figtree font-semibold text-base transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'autobalance'
                ? 'bg-[#7B61FF] text-white'
                : 'bg-white text-[#64748b] hover:bg-gray-50'
            }`}
          >
            <span className="material-symbols-rounded text-xl">balance</span>
            Auto-Balance
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {/* Manual Assignment Tab */}
          {activeTab === 'manual' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-silkscreen text-[#5425FF] mb-2 flex items-center gap-2">
                  <span className="material-symbols-rounded">assignment_add</span>
                  Create New Assignments
                </h2>
                <p className="text-sm text-[#64748b] font-figtree">
                  Select judges and teams from the dropdowns below to create assignments
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                    Select Judge
                  </label>
                  <select
                    value={selectedJudge}
                    onChange={(e) => setSelectedJudge(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] bg-white"
                    disabled={loadingData}
                  >
                    <option value="">-- Choose a Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>
                        {judge.firstName} {judge.lastName} ({judge.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                    Select Team
                  </label>
                  <select
                    value={selectedTeam}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] bg-white"
                    disabled={loadingData}
                  >
                    <option value="">-- Choose a Team --</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    onClick={addAssignment}
                    disabled={!selectedJudge || !selectedTeam || loadingData}
                    className="w-full px-5 py-3 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-rounded text-sm">add</span>
                    Add to List
                  </button>
                </div>
              </div>

              {/* Assignment List */}
              {assignments.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-figtree font-semibold text-[#0f172a]">
                      Assignments to Create ({assignments.length})
                    </h3>
                    <button
                      onClick={() => setAssignments([])}
                      className="text-sm text-red-600 hover:text-red-700 font-figtree font-semibold"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-figtree font-semibold text-[#64748b] uppercase tracking-wider">
                            Judge
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-figtree font-semibold text-[#64748b] uppercase tracking-wider">
                            Team
                          </th>
                          <th className="px-4 py-3 text-right text-xs font-figtree font-semibold text-[#64748b] uppercase tracking-wider">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {assignments.map((assignment, index) => (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-4 py-3 font-figtree text-sm text-[#0f172a]">
                              {assignment.judgeName}
                            </td>
                            <td className="px-4 py-3 font-figtree text-sm text-[#0f172a]">
                              {assignment.teamName}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => removeAssignment(index)}
                                className="text-red-600 hover:text-red-700 font-figtree text-sm font-semibold"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={createAssignments}
                  disabled={working || assignments.length === 0}
                  className="flex-1 px-6 py-4 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50 disabled:cursor-not-allowed text-lg flex items-center justify-center gap-2"
                >
                  {working ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-rounded">check_circle</span>
                      Create {assignments.length} Assignment{assignments.length !== 1 ? 's' : ''}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* CSV Import Tab */}
          {activeTab === 'csv' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-silkscreen text-[#5425FF] mb-2 flex items-center gap-2">
                  <span className="material-symbols-rounded">upload_file</span>
                  CSV Import
                </h2>
                <p className="text-sm text-[#64748b] font-figtree mb-4">
                  Upload a CSV file with judge emails and team names. The system will automatically match them to the database.
                </p>
                <button
                  onClick={downloadCSVTemplate}
                  className="text-sm text-[#5425FF] hover:text-[#4319CC] font-figtree font-semibold flex items-center gap-1"
                >
                  <span className="material-symbols-rounded text-sm">download</span>
                  Download CSV Template
                </button>
              </div>

              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Upload CSV File
                </label>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCSVUpload}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#5425FF] file:text-white file:font-semibold file:cursor-pointer hover:file:bg-[#4319CC]"
                />
                <p className="text-xs text-[#64748b] font-figtree mt-2">
                  Expected format: judge_email, team_name
                </p>
              </div>

              {/* CSV Preview */}
              {csvPreview.length > 0 && (
                <div>
                  <h3 className="text-lg font-figtree font-semibold text-[#0f172a] mb-3">
                    Preview ({csvPreview.length} assignments)
                  </h3>
                  <div className="border border-gray-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-figtree font-semibold text-[#64748b] uppercase">Judge Email</th>
                          <th className="px-4 py-3 text-left text-xs font-figtree font-semibold text-[#64748b] uppercase">Team Name</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {csvPreview.map((item, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm font-figtree text-[#0f172a]">{item.judgeName}</td>
                            <td className="px-4 py-3 text-sm font-figtree text-[#0f172a]">{item.teamName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CSV Errors */}
              {csvErrors.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                  <p className="text-sm font-figtree font-semibold text-yellow-800 mb-2">Validation Warnings:</p>
                  <ul className="list-disc list-inside space-y-1">
                    {csvErrors.map((err, idx) => (
                      <li key={idx} className="text-sm text-yellow-700 font-figtree">{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                disabled={working || csvPreview.length === 0}
                onClick={runCSVImport}
                className="w-full px-6 py-4 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50 text-lg flex items-center justify-center gap-2"
              >
                {working ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    Processing...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-rounded">upload</span>
                    Import {csvPreview.length} Assignment{csvPreview.length !== 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          )}

          {/* Bulk Multi-Select Tab */}
          {activeTab === 'bulk-select' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-silkscreen text-[#5425FF] mb-2 flex items-center gap-2">
                  <span className="material-symbols-rounded">checklist</span>
                  Bulk Multi-Select
                </h2>
                <p className="text-sm text-[#64748b] font-figtree">
                  Select one judge and multiple teams to create assignments in bulk
                </p>
              </div>

              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Select Judge
                </label>
                <select
                  value={selectedJudgeForBulk}
                  onChange={(e) => setSelectedJudgeForBulk(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] bg-white"
                  disabled={loadingData}
                >
                  <option value="">-- Choose a Judge --</option>
                  {judges.map((judge) => (
                    <option key={judge.id} value={judge.id}>
                      {judge.firstName} {judge.lastName} ({judge.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Select Teams ({selectedTeamsForBulk.length} selected)
                </label>
                <div className="border border-gray-300 rounded-xl p-4 max-h-96 overflow-y-auto bg-white">
                  {teams.length === 0 ? (
                    <p className="text-sm text-[#94a3b8] font-figtree text-center py-4">No verified teams available</p>
                  ) : (
                    <div className="space-y-2">
                      <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-[#5425FF]">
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
                          className="w-5 h-5 text-[#5425FF] rounded focus:ring-[#5425FF]"
                        />
                        <span className="font-figtree font-semibold text-[#5425FF]">Select All</span>
                      </label>
                      {teams.map((team) => (
                        <label
                          key={team.id}
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-gray-300"
                        >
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
                            className="w-5 h-5 text-[#5425FF] rounded focus:ring-[#5425FF]"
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
                className="w-full px-6 py-4 rounded-xl bg-[#5425FF] text-white font-figtree font-semibold hover:bg-[#4319CC] disabled:opacity-50 text-lg flex items-center justify-center gap-2"
              >
                {working ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    Creating...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-rounded">check_circle</span>
                    Assign {selectedTeamsForBulk.length} Team{selectedTeamsForBulk.length !== 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          )}

          {/* Reassign Tab (inline) */}
          {activeTab === 'reassign' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-silkscreen text-[#5425FF] mb-2 flex items-center gap-2">
                  <span className="material-symbols-rounded">swap_horiz</span>
                  Reassign Team
                </h2>
                <p className="text-sm text-[#64748b] font-figtree">Move a team from one judge to another.</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">Team</label>
                  <select
                    value={reassignForm.teamId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, teamId: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Select Team --</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">Current Judge</label>
                  <select
                    value={reassignForm.oldJudgeId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, oldJudgeId: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Select Current Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>
                        {judge.firstName} {judge.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">New Judge</label>
                  <select
                    value={reassignForm.newJudgeId}
                    onChange={(e) => setReassignForm((p) => ({ ...p, newJudgeId: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Select New Judge --</option>
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>
                        {judge.firstName} {judge.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                disabled={working}
                onClick={runReassign}
                className="mt-2 w-full px-5 py-3 rounded-xl bg-blue-500 text-white font-figtree font-semibold hover:bg-blue-600 disabled:opacity-50"
              >
                {working ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white inline-block mr-2" />
                    Working...
                  </>
                ) : (
                  'Reassign Team'
                )}
              </button>
            </div>
          )}

          {/* Auto-Balance Tab (inline) */}
          {activeTab === 'autobalance' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-silkscreen text-[#5425FF] mb-2 flex items-center gap-2">
                  <span className="material-symbols-rounded">balance</span>
                  Auto-Balance
                </h2>
                <p className="text-sm text-[#64748b] font-figtree">Automatically redistribute assignments to balance judge workloads.</p>
              </div>
              <div>
                <button
                  onClick={runAutoBalance}
                  disabled={working}
                  className="px-6 py-4 rounded-xl border-2 border-yellow-500 text-yellow-600 font-figtree font-semibold hover:bg-yellow-500 hover:text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {working ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-yellow-600 inline-block mr-2" />
                      Working...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-rounded">balance</span>
                      Run Auto-Balance
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      

      {/* Assignment Matrix */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-silkscreen text-[#5425FF] flex items-center gap-2">
            <span className="material-symbols-rounded">grid_view</span>
            Assignment Matrix
          </h2>
          <button
            onClick={load}
            className="px-4 py-2 rounded-xl border border-gray-300 text-[#0f172a] font-figtree font-semibold hover:bg-gray-50 flex items-center gap-2"
          >
            <span className="material-symbols-rounded text-sm">refresh</span>
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-[#5425FF] font-figtree">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5425FF]" />
            <span className="ml-3">Loading...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {matrix.map((j: any) => (
              <div key={j.judgeId} className="border border-gray-200 rounded-2xl p-4 hover:border-[#5425FF] transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-figtree font-semibold text-[#0f172a] text-lg">
                      {j.judgeName || j.judgeEmail || j.judgeId}
                    </p>
                    <p className="text-sm text-[#64748b] font-figtree mt-1 flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-rounded text-xs">assignment</span>
                        Total: <strong>{j.totalLoad || 0}</strong>
                      </span>
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(j.teamsAssigned || []).map((t: any) => (
                    <span
                      key={t.teamId}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 text-gray-800 text-sm font-figtree"
                    >
                      <span className="material-symbols-rounded text-xs text-[#5425FF]">group</span>
                      {t.teamName || t.teamId}
                    </span>
                  ))}
                  {(j.teamsAssigned || []).length === 0 && (
                    <span className="text-sm text-[#94a3b8] font-figtree italic">No teams assigned yet</span>
                  )}
                </div>
              </div>
            ))}
            {matrix.length === 0 && (
              <div className="text-center py-10">
                <span className="material-symbols-rounded text-6xl text-gray-300 mb-3">assignment_late</span>
                <p className="text-lg text-[#94a3b8] font-figtree">No judges found. Create judge accounts first.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


