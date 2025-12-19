'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentUser, getMyHackathons, createHackathon, updateHackathon } from '@/lib/api';
import { useHackathon } from '@/lib/HackathonContext';

interface Hackathon {
  id: string;
  name: string;
  submission_deadline: string;
  max_team_size: number;
  created_at: string;
  status?: string;
}

export default function AdminHackathonsPage() {
  const router = useRouter();
  const { setActiveHackathonId } = useHackathon();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hackathons, setHackathons] = useState<Hackathon[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    submission_deadline: '',
    max_team_size: 4,
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        // Check auth and role
        const me = await getCurrentUser();
        if (!me.user) {
          router.replace('/login');
          return;
        }
        if (me.user.role !== 'admin') {
          router.replace('/');
          return;
        }

        // Load admin's hackathons
        const result = await getMyHackathons();
        if (result.error) {
          setError(result.error);
        } else {
          setHackathons(result.hackathons || []);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load hackathons');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router]);

  const handleSelectHackathon = (hackathonId: string) => {
    setActiveHackathonId(hackathonId);
    router.push('/admin');
  };

  const handleCreateHackathon = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreating(true);

    try {
      const result = await createHackathon({
        name: formData.name,
        submission_deadline: formData.submission_deadline,
        max_team_size: formData.max_team_size,
      });

      if (result.error) {
        setFormError(result.error);
      } else {
        // Refresh the list
        const updatedResult = await getMyHackathons();
        if (updatedResult.hackathons) {
          setHackathons(updatedResult.hackathons);
        }
        setShowCreateModal(false);
        setFormData({ name: '', submission_deadline: '', max_team_size: 4 });
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to create hackathon');
    } finally {
      setCreating(false);
    }
  };

  const handleActivateHackathon = async (hackathonId: string) => {
    try {
      setLoading(true);
      const resp = await updateHackathon(hackathonId, { status: 'active' });
      if (resp.error) {
        setError(resp.error);
      } else {
        const updated = await getMyHackathons();
        setHackathons(updated.hackathons || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to activate hackathon');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5]">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading hackathons...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#E9E3FF] to-[#E9FFE5] px-4">
        <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
          <p className="text-xl font-figtree text-red-600 mb-4">Error Loading Hackathons</p>
          <p className="text-gray-700 font-figtree mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-[#5425FF] text-white py-3 rounded-xl font-figtree font-semibold hover:bg-[#4319CC]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-silkscreen text-[#0f172a]">
              My Hackathons
            </h1>
            <p className="text-[#64748b] font-figtree mt-2">
              Manage your hackathons and select one to enter manager mode
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center gap-2"
          >
            <span className="material-symbols-rounded">add</span>
            Create New Hackathon
          </button>
        </div>

        {/* Hackathons Grid */}
        {hackathons.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-100 text-center">
            <span className="material-symbols-rounded text-6xl text-[#94a3b8] mb-4 block">event_busy</span>
            <h2 className="text-xl font-figtree font-semibold text-[#0f172a] mb-2">
              No Hackathons Yet
            </h2>
            <p className="text-[#64748b] font-figtree mb-6">
              Create your first hackathon to get started managing events.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-6 py-3 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors"
            >
              Create Hackathon
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {hackathons.map((hackathon) => {
              const daysUntilDeadline = Math.ceil(
                (new Date(hackathon.submission_deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              );
              const isActive = daysUntilDeadline > 0;

              return (
                <div
                  key={hackathon.id}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-[#5425FF] hover:shadow-md transition-all cursor-pointer group"
                  onClick={() => handleSelectHackathon(hackathon.id)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#EFEAFF] flex items-center justify-center">
                        <span className="material-symbols-rounded text-2xl text-[#5425FF]">
                          event
                        </span>
                      </div>
                      <div>
                        <h2 className="text-lg font-figtree font-semibold text-[#0f172a] group-hover:text-[#5425FF]">
                          {hackathon.name}
                        </h2>
                        {/* Status toggle: stops card click and toggles active/pending */}
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            const current = hackathon.status || (isActive ? 'active' : 'pending');
                            const nextStatus = current === 'active' ? 'pending' : 'active';
                            setLoading(true);
                            try {
                              const resp = await updateHackathon(hackathon.id, { status: nextStatus });
                              if (resp.error) setError(resp.error);
                              else {
                                const updated = await getMyHackathons();
                                setHackathons(updated.hackathons || []);
                              }
                            } catch (err: any) {
                              setError(err.message || 'Failed to update status');
                            } finally {
                              setLoading(false);
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-figtree font-semibold ${
                            (hackathon.status || (isActive ? 'active' : 'pending')) === 'active'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {(hackathon.status || (isActive ? 'active' : 'pending')) === 'active' ? 'Active' : 'Pending'}
                        </button>
                      </div>
                    </div>
                    <span className="material-symbols-rounded text-[#5425FF] group-hover:translate-x-1 transition-transform">
                      arrow_forward
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">schedule</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Deadline: </span>
                        <span className="font-semibold text-[#0f172a]">
                          {new Date(hackathon.submission_deadline).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">timer</span>
                      <div className="flex-1">
                        <span className={`font-semibold ${isActive ? 'text-[#5425FF]' : 'text-gray-500'}`}>
                          {isActive
                            ? `${daysUntilDeadline} ${daysUntilDeadline === 1 ? 'day' : 'days'} left`
                            : 'Ended'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">groups</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Max Team Size: </span>
                        <span className="font-semibold text-[#0f172a]">{hackathon.max_team_size}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-figtree">
                      <span className="material-symbols-rounded text-lg text-[#64748b]">calendar_today</span>
                      <div className="flex-1">
                        <span className="text-[#64748b]">Created: </span>
                        <span className="font-semibold text-[#0f172a]">
                          {new Date(hackathon.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 flex gap-3">
                    <button className="flex-1 py-2 px-4 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center justify-center gap-2"
                      onClick={() => handleSelectHackathon(hackathon.id)}>
                      <span>Enter Manager Mode</span>
                      <span className="material-symbols-rounded text-lg">arrow_forward</span>
                    </button>
                    {hackathon.status !== 'active' && (
                      <button
                        onClick={() => handleActivateHackathon(hackathon.id)}
                        className="px-4 py-2 rounded-xl border border-green-500 text-green-700 font-figtree font-semibold hover:bg-green-50"
                      >
                        Activate
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* Create Hackathon Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-silkscreen text-[#0f172a]">Create Hackathon</h2>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setFormError(null);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <span className="material-symbols-rounded">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateHackathon} className="space-y-4">
              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Hackathon Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:border-[#5425FF]"
                  placeholder="Winter Hack 2024"
                />
              </div>

              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Submission Deadline
                </label>
                <input
                  type="datetime-local"
                  required
                  value={formData.submission_deadline}
                  onChange={(e) => setFormData({ ...formData, submission_deadline: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:border-[#5425FF]"
                />
              </div>

              <div>
                <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                  Max Team Size
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="10"
                  value={formData.max_team_size}
                  onChange={(e) => setFormData({ ...formData, max_team_size: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:border-[#5425FF]"
                />
              </div>

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm font-figtree text-red-600">{formError}</p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setFormError(null);
                  }}
                  className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-figtree font-semibold hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 px-4 py-3 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

