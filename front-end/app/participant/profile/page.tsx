'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, updateProfile } from '@/lib/api';

interface UserProfile {
  id: string;
  email: string;
  role: string;
  Profiles: {
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    bio: string | null;
    phone: string | null;
    linkedin_url: string | null;
    github_url: string | null;
  } | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    bio: '',
    phone: '',
    linkedin_url: '',
    github_url: '',
  });
  
  // Image upload state
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle file selection
  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  };

  // Load user profile
  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        setLoading(true);
        setError(null);

        const result = await getCurrentUser();
        
        if (result.error || !result.user) {
          setError(result.error || 'Failed to load user profile');
          if (result.error?.includes('Unauthorized') || result.message?.includes('Unauthorized')) {
            router.push('/login');
            return;
          }
          return;
        }

        const userData = result.user as any;
        
        if (userData.Profiles) {
          const profiles = Array.isArray(userData.Profiles) ? userData.Profiles[0] : userData.Profiles;
          setUser({
            ...userData,
            Profiles: profiles || null
          });
          setFormData({
            first_name: profiles?.first_name || '',
            last_name: profiles?.last_name || '',
            bio: profiles?.bio || '',
            phone: profiles?.phone || '',
            linkedin_url: profiles?.linkedin_url || '',
            github_url: profiles?.github_url || '',
          });
        } else {
          setUser({
            ...userData,
            Profiles: null
          });
        }
      } catch (err: any) {
        console.error('Failed to load profile:', err);
        setError(err.message || 'Failed to load user profile');
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, [router]);

  // Handle form field changes
  const handleFieldChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Save profile
  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      
      const dataToSave: any = { ...formData };
      
      // If there's a preview image (base64), include it
      if (previewImage) {
        dataToSave.avatar_url = previewImage;
      }
      
      const result = await updateProfile(dataToSave);
      
      if (result.error) {
        setError(result.error);
        return;
      }
      
      // Update local state with new profile data
      setUser(prev => prev ? {
        ...prev,
        Profiles: {
          ...prev.Profiles,
          ...formData,
          avatar_url: previewImage || prev.Profiles?.avatar_url || null,
        } as any
      } : null);
      
      setSuccess('Profile updated successfully! Changes will reflect on your dashboard.');
      setIsEditing(false);
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  // Cancel editing
  const handleCancel = () => {
    const profile = user?.Profiles;
    setFormData({
      first_name: profile?.first_name || '',
      last_name: profile?.last_name || '',
      bio: profile?.bio || '',
      phone: profile?.phone || '',
      linkedin_url: profile?.linkedin_url || '',
      github_url: profile?.github_url || '',
    });
    setPreviewImage(null);
    setIsEditing(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f8ff] flex items-center justify-center">
        <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5425FF]" />
          <span>Loading profile...</span>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="min-h-screen bg-[#f8f8ff] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white shadow-xl rounded-2xl p-6 text-center">
          <p className="text-xl font-figtree text-red-600 mb-4">Error</p>
          <p className="text-gray-700 font-figtree mb-6">{error}</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => router.refresh()}
              className="w-full bg-[#5425FF] text-white py-3 rounded-xl font-figtree font-semibold hover:bg-[#4319CC]"
            >
              Retry
            </button>
            <Link
              href="/participant/dashboard"
              className="w-full text-center border border-[#5425FF] text-[#5425FF] py-3 rounded-xl font-figtree font-semibold hover:bg-[#F9F9F9]"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const profile = user?.Profiles;
  const displayAvatar = previewImage || profile?.avatar_url;
  const fullName = isEditing 
    ? `${formData.first_name} ${formData.last_name}`.trim() || 'Your Name'
    : profile 
      ? `${profile.first_name} ${profile.last_name}`.trim()
      : 'Not set';

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 px-6 py-8 flex flex-col">
        <div className="text-2xl font-silkscreen text-[#5425FF] mb-6">
          Participant Portal
        </div>
        <nav className="flex flex-col gap-3 text-[#475569] font-figtree">
          <Link href="/participant/discover" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">explore</span> Discover
          </Link>
          <Link href="/participant/dashboard" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">home</span> Dashboard
          </Link>
          <Link href="/participant/teams" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">groups</span> Team
          </Link>
          <Link href="/participant/submission" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">inventory_2</span> Submission
          </Link>
          <Link href="/participant/notifications" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">notifications</span> Notifications
          </Link>
          <Link href="/participant/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">settings</span> Settings
          </Link>
        </nav>
        <div className="mt-auto pt-6">
          <button
            onClick={async () => {
              try {
                const { logout } = await import('@/lib/api');
                await logout();
              } finally {
                router.replace('/login');
              }
            }}
            className="w-full px-4 py-3 rounded-xl bg-red-500 text-white font-figtree font-semibold hover:bg-red-600 transition-colors flex items-center justify-center gap-2"
          >
            <span className="material-symbols-rounded">logout</span> Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 px-8 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-3xl font-silkscreen text-[#0f172a] mb-2">Profile</h1>
            <p className="text-[#64748b] font-figtree">
              {isEditing ? 'Edit your profile information' : 'View and manage your profile information'}
            </p>
          </div>
          <div className="flex gap-3">
            {isEditing ? (
              <>
                <button
                  onClick={handleCancel}
                  className="px-5 py-2.5 border border-gray-300 text-[#0f172a] rounded-xl font-figtree font-semibold hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-rounded text-lg">close</span>
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#10B981] text-white rounded-xl font-figtree font-semibold hover:bg-[#059669] transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-rounded text-lg">check</span>
                      Save Changes
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setIsEditing(true)}
                  className="px-5 py-2.5 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-rounded text-lg">edit</span>
                  Edit Profile
                </button>
                <Link
                  href="/participant/dashboard"
                  className="px-5 py-2.5 border border-gray-300 text-[#0f172a] rounded-xl font-figtree font-semibold hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-rounded text-lg">arrow_back</span>
                  Back
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 font-figtree flex items-center gap-2">
            <span className="material-symbols-rounded">check_circle</span>
            {success}
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 font-figtree flex items-center gap-2">
            <span className="material-symbols-rounded">error</span>
            {error}
            <button onClick={() => setError(null)} className="ml-auto">
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
        )}

        <div className="space-y-6">
          {/* Avatar Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-6">
              <div 
                className={`relative group ${isEditing ? 'cursor-pointer' : ''} ${isDragging ? 'scale-105' : ''} transition-transform`}
                onDragOver={isEditing ? handleDragOver : undefined}
                onDragLeave={isEditing ? handleDragLeave : undefined}
                onDrop={isEditing ? handleDrop : undefined}
                onClick={() => isEditing && fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleInputChange}
                  className="hidden"
                  disabled={!isEditing}
                />
                <div className={`w-24 h-24 rounded-full bg-gradient-to-br from-[#5425FF] to-[#7C3AED] flex items-center justify-center text-white text-3xl font-silkscreen flex-shrink-0 overflow-hidden border-4 ${isDragging ? 'border-[#5425FF] border-dashed' : 'border-transparent'}`}>
                  {displayAvatar ? (
                    <img src={displayAvatar} alt={fullName} className="w-full h-full object-cover" />
                  ) : (
                    <span>
                      {fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U'}
                    </span>
                  )}
                </div>
                {isEditing && (
                  <div className={`absolute inset-0 rounded-full bg-black/50 ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity flex items-center justify-center`}>
                    <div className="text-center">
                      <span className="material-symbols-rounded text-white text-2xl">photo_camera</span>
                      <p className="text-white text-xs font-figtree mt-1">
                        {isDragging ? 'Drop here' : 'Click or drag'}
                      </p>
                    </div>
                  </div>
                )}
                {isEditing && (
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#5425FF] text-white flex items-center justify-center shadow-lg">
                    <span className="material-symbols-rounded text-sm">edit</span>
                  </div>
                )}
              </div>
              
              <div className="flex-1">
                <h2 className="text-2xl font-silkscreen text-[#5425FF]">{fullName}</h2>
                <p className="text-[#64748b] font-figtree text-sm mt-1">
                  {user?.email}
                </p>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 mt-2 rounded-full bg-[#EFEAFF] text-[#5425FF] text-sm font-figtree">
                  <span className="material-symbols-rounded text-sm">badge</span>
                  {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Participant'}
                </span>
              </div>
            </div>
          </div>

          {/* Basic Information Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-silkscreen text-[#5425FF] mb-5 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">info</span>
              Basic Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block">First Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => handleFieldChange('first_name', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF]"
                    placeholder="Enter first name"
                  />
                ) : (
                  <p className="text-base font-figtree font-semibold text-[#0f172a]">
                    {profile?.first_name || 'Not set'}
                  </p>
                )}
              </div>
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block">Last Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => handleFieldChange('last_name', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF]"
                    placeholder="Enter last name"
                  />
                ) : (
                  <p className="text-base font-figtree font-semibold text-[#0f172a]">
                    {profile?.last_name || 'Not set'}
                  </p>
                )}
              </div>
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block">Phone Number</label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleFieldChange('phone', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF]"
                    placeholder="Enter phone number"
                  />
                ) : (
                  <p className="text-base font-figtree font-semibold text-[#0f172a]">
                    {profile?.phone || 'Not set'}
                  </p>
                )}
              </div>
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block">Email Address</label>
                <p className="text-base font-figtree font-semibold text-[#0f172a]">
                  {user?.email || 'Not set'}
                </p>
                {isEditing && (
                  <p className="text-xs text-[#94a3b8] mt-1">Email cannot be changed</p>
                )}
              </div>
            </div>
          </div>

          {/* Bio Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-silkscreen text-[#5425FF] mb-5 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">description</span>
              Bio
            </h3>
            {isEditing ? (
              <textarea
                value={formData.bio}
                onChange={(e) => handleFieldChange('bio', e.target.value)}
                rows={4}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF] resize-none"
                placeholder="Tell us about yourself..."
              />
            ) : (
              <p className="text-base font-figtree text-[#0f172a] whitespace-pre-wrap">
                {profile?.bio || 'No bio added yet'}
              </p>
            )}
          </div>

          {/* Social Links Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-silkscreen text-[#5425FF] mb-5 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">link</span>
              Social Links
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block flex items-center gap-2">
                  <span className="material-symbols-rounded text-base">code</span>
                  GitHub URL
                </label>
                {isEditing ? (
                  <input
                    type="url"
                    value={formData.github_url}
                    onChange={(e) => handleFieldChange('github_url', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF]"
                    placeholder="https://github.com/username"
                  />
                ) : profile?.github_url ? (
                  <a
                    href={profile.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#5425FF] hover:underline font-figtree"
                  >
                    {profile.github_url}
                  </a>
                ) : (
                  <p className="text-[#94a3b8] font-figtree">Not set</p>
                )}
              </div>
              <div>
                <label className="text-sm font-figtree text-[#64748b] mb-1 block flex items-center gap-2">
                  <span className="material-symbols-rounded text-base">work</span>
                  LinkedIn URL
                </label>
                {isEditing ? (
                  <input
                    type="url"
                    value={formData.linkedin_url}
                    onChange={(e) => handleFieldChange('linkedin_url', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF]/20 focus:border-[#5425FF]"
                    placeholder="https://linkedin.com/in/username"
                  />
                ) : profile?.linkedin_url ? (
                  <a
                    href={profile.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#5425FF] hover:underline font-figtree"
                  >
                    {profile.linkedin_url}
                  </a>
                ) : (
                  <p className="text-[#94a3b8] font-figtree">Not set</p>
                )}
              </div>
            </div>
          </div>

          {/* Account Information Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-silkscreen text-[#5425FF] mb-5 flex items-center gap-2">
              <span className="material-symbols-rounded text-xl">account_circle</span>
              Account Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <p className="text-sm font-figtree text-[#64748b] mb-1">User ID</p>
                <p className="text-sm font-figtree font-mono text-[#0f172a] bg-[#F8FAFC] px-3 py-2 rounded-lg">
                  {user?.id || 'Not available'}
                </p>
              </div>
              <div>
                <p className="text-sm font-figtree text-[#64748b] mb-1">Role</p>
                <p className="text-base font-figtree font-semibold text-[#0f172a]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFEAFF] text-[#5425FF]">
                    <span className="material-symbols-rounded text-sm">badge</span>
                    {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Not set'}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
