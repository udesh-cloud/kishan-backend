'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, updatePassword, updateEmailPreferences, updateProfile, logout } from '@/lib/api';

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'preferences'>('profile');

  // Profile form state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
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

  // Password form state
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    old: false,
    new: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Email preferences state
  const [allowMarketingEmails, setAllowMarketingEmails] = useState(false);
  const [isUpdatingEmailPrefs, setIsUpdatingEmailPrefs] = useState(false);

  // Handle file selection for avatar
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

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        const me = await getCurrentUser();
        if (!me.user) {
          router.push('/login');
          return;
        }
        
        const userData = me.user as any;
        
        // Handle Supabase's nested structure
        if (userData.Profiles) {
          const profiles = Array.isArray(userData.Profiles) ? userData.Profiles[0] : userData.Profiles;
          setCurrentUser({ ...userData, Profiles: profiles || null });
          
          // Initialize profile form
          setProfileForm({
            first_name: profiles?.first_name || '',
            last_name: profiles?.last_name || '',
            bio: profiles?.bio || '',
            phone: profiles?.phone || '',
            linkedin_url: profiles?.linkedin_url || '',
            github_url: profiles?.github_url || '',
          });
        } else {
          setCurrentUser(userData);
        }
        
        // Load email preferences
        if (me.user.allow_marketing !== undefined) {
          setAllowMarketingEmails(me.user.allow_marketing);
        }
      } catch (err: any) {
        console.error('Failed to load user data:', err);
        setError(err.message || 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [router]);

  // Handle profile field changes
  const handleProfileFieldChange = (field: string, value: string) => {
    setProfileForm(prev => ({ ...prev, [field]: value }));
  };

  // Save profile
  const handleSaveProfile = async () => {
    try {
      setSavingProfile(true);
      setError(null);
      
      const dataToSave: any = { ...profileForm };
      
      if (previewImage) {
        dataToSave.avatar_url = previewImage;
      }
      
      const result = await updateProfile(dataToSave);
      
      if (result.error) {
        setError(result.error);
        return;
      }
      
      // Update local state
      setCurrentUser((prev: any) => prev ? {
        ...prev,
        Profiles: {
          ...prev.Profiles,
          ...profileForm,
          avatar_url: previewImage || prev.Profiles?.avatar_url || null,
        }
      } : null);
      
      setSuccessMessage('Profile updated successfully!');
      setIsEditingProfile(false);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  // Cancel profile editing
  const handleCancelProfileEdit = () => {
    const profile = currentUser?.Profiles;
    setProfileForm({
      first_name: profile?.first_name || '',
      last_name: profile?.last_name || '',
      bio: profile?.bio || '',
      phone: profile?.phone || '',
      linkedin_url: profile?.linkedin_url || '',
      github_url: profile?.github_url || '',
    });
    setPreviewImage(null);
    setIsEditingProfile(false);
  };

  const validatePassword = (password: string): string[] => {
    const errors: string[] = [];
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain an uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain a lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain a number');
    }
    return errors;
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setPasswordErrors([]);

    if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setError('All password fields are required');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('New password and confirm password do not match');
      return;
    }

    const validationErrors = validatePassword(passwordForm.newPassword);
    if (validationErrors.length > 0) {
      setPasswordErrors(validationErrors);
      return;
    }

    setIsUpdatingPassword(true);

    try {
      const result = await updatePassword(passwordForm.oldPassword, passwordForm.newPassword);
      
      if (result.error) {
        setError(result.error);
      } else {
        setSuccessMessage('Password updated successfully! You will be logged out shortly...');
        setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
        
        setTimeout(async () => {
          await logout();
          router.replace('/login');
        }, 2000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update password');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleEmailPreferencesChange = async () => {
    setError(null);
    setSuccessMessage(null);
    setIsUpdatingEmailPrefs(true);

    try {
      const result = await updateEmailPreferences(allowMarketingEmails);
      
      if (result.error) {
        setError(result.error);
        setAllowMarketingEmails(!allowMarketingEmails);
      } else {
        setSuccessMessage('Email preferences updated successfully!');
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update email preferences');
      setAllowMarketingEmails(!allowMarketingEmails);
    } finally {
      setIsUpdatingEmailPrefs(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
        <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
          <div className="px-6 pt-8 pb-6">
            <div className="text-2xl font-silkscreen text-[#5425FF]">
              Participant Portal
            </div>
          </div>
        </aside>
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-3 text-[#5425FF] font-figtree">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5425FF]" />
            <span>Loading settings...</span>
          </div>
        </div>
      </div>
    );
  }

  const profile = currentUser?.Profiles;
  const displayAvatar = previewImage || profile?.avatar_url;
  const fullName = isEditingProfile 
    ? `${profileForm.first_name} ${profileForm.last_name}`.trim() || 'Your Name'
    : profile 
      ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Not set'
      : 'Not set';

  return (
    <div className="min-h-screen bg-[#f8f8ff] text-[#0f172a] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
        <div className="px-6 pt-8 pb-6">
          <div className="text-2xl font-silkscreen text-[#5425FF]">
            Participant Portal
          </div>
        </div>
        <nav className="flex-1 flex flex-col gap-3 text-[#475569] font-figtree px-6 overflow-y-auto">
          <Link href="/participant/discover" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100">
            <span className="material-symbols-rounded text-lg">explore</span> Switch Event
          </Link>
          <Link
            href="/participant/dashboard"
            className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100"
          >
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
          <Link href="/participant/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#EFEAFF] text-[#5425FF] font-semibold">
            <span className="material-symbols-rounded text-lg">settings</span> Settings
          </Link>
        </nav>
        <div className="px-6 py-6 border-t border-gray-100">
          <button
            onClick={async () => {
              try {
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
      <main className="flex-1 px-8 py-8 space-y-6 overflow-y-auto">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-silkscreen text-[#5425FF] flex items-center gap-2">
            <span className="material-symbols-rounded">settings</span>
            Settings
          </h1>
          <p className="text-[#64748b] font-figtree mt-1">
            Manage your profile, security, and preferences
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 border-b border-gray-200 pb-0">
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2.5 font-figtree font-semibold text-sm rounded-t-xl transition-colors ${
              activeTab === 'profile'
                ? 'bg-white text-[#5425FF] border border-gray-200 border-b-white -mb-px'
                : 'text-[#64748b] hover:text-[#5425FF]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-rounded text-lg">person</span>
              Profile
            </span>
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-4 py-2.5 font-figtree font-semibold text-sm rounded-t-xl transition-colors ${
              activeTab === 'security'
                ? 'bg-white text-[#5425FF] border border-gray-200 border-b-white -mb-px'
                : 'text-[#64748b] hover:text-[#5425FF]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-rounded text-lg">lock</span>
              Security
            </span>
          </button>
          <button
            onClick={() => setActiveTab('preferences')}
            className={`px-4 py-2.5 font-figtree font-semibold text-sm rounded-t-xl transition-colors ${
              activeTab === 'preferences'
                ? 'bg-white text-[#5425FF] border border-gray-200 border-b-white -mb-px'
                : 'text-[#64748b] hover:text-[#5425FF]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-rounded text-lg">tune</span>
              Preferences
            </span>
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl font-figtree flex items-center gap-2">
            <span className="material-symbols-rounded">error</span>
            {error}
            <button onClick={() => setError(null)} className="ml-auto">
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
        )}
        {successMessage && (
          <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-xl font-figtree flex items-center gap-2">
            <span className="material-symbols-rounded">check_circle</span>
            {successMessage}
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Avatar & Name Card */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-silkscreen text-[#5425FF] flex items-center gap-2">
                  <span className="material-symbols-rounded">account_circle</span>
                  Profile Picture
                </h2>
                {!isEditingProfile && (
                  <button
                    onClick={() => setIsEditingProfile(true)}
                    className="px-4 py-2 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors flex items-center gap-2 text-sm"
                  >
                    <span className="material-symbols-rounded text-lg">edit</span>
                    Edit Profile
                  </button>
                )}
              </div>
              
              <div className="flex items-center gap-6">
                <div 
                  className={`relative group ${isEditingProfile ? 'cursor-pointer' : ''} ${isDragging ? 'scale-105' : ''} transition-transform`}
                  onDragOver={isEditingProfile ? handleDragOver : undefined}
                  onDragLeave={isEditingProfile ? handleDragLeave : undefined}
                  onDrop={isEditingProfile ? handleDrop : undefined}
                  onClick={() => isEditingProfile && fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleInputChange}
                    className="hidden"
                    disabled={!isEditingProfile}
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
                  {isEditingProfile && (
                    <div className={`absolute inset-0 rounded-full bg-black/50 ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity flex items-center justify-center`}>
                      <div className="text-center">
                        <span className="material-symbols-rounded text-white text-2xl">photo_camera</span>
                        <p className="text-white text-xs font-figtree mt-1">
                          {isDragging ? 'Drop here' : 'Click or drag'}
                        </p>
                      </div>
                    </div>
                  )}
                  {isEditingProfile && (
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#5425FF] text-white flex items-center justify-center shadow-lg">
                      <span className="material-symbols-rounded text-sm">edit</span>
                    </div>
                  )}
                </div>
                
                <div className="flex-1">
                  <h2 className="text-2xl font-silkscreen text-[#5425FF]">{fullName}</h2>
                  <p className="text-[#64748b] font-figtree text-sm mt-1">
                    {currentUser?.email}
                  </p>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 mt-2 rounded-full bg-[#EFEAFF] text-[#5425FF] text-sm font-figtree">
                    <span className="material-symbols-rounded text-sm">badge</span>
                    {currentUser?.role ? currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1) : 'Participant'}
                  </span>
                </div>
              </div>
            </div>

            {/* Basic Information */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">info</span>
                Basic Information
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="text-sm font-figtree text-[#64748b] mb-1 block">First Name</label>
                  {isEditingProfile ? (
                    <input
                      type="text"
                      value={profileForm.first_name}
                      onChange={(e) => handleProfileFieldChange('first_name', e.target.value)}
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
                  {isEditingProfile ? (
                    <input
                      type="text"
                      value={profileForm.last_name}
                      onChange={(e) => handleProfileFieldChange('last_name', e.target.value)}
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
                  {isEditingProfile ? (
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => handleProfileFieldChange('phone', e.target.value)}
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
                    {currentUser?.email || 'Not set'}
                  </p>
                  {isEditingProfile && (
                    <p className="text-xs text-[#94a3b8] mt-1">Email cannot be changed</p>
                  )}
                </div>
              </div>
            </div>

            {/* Bio */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">description</span>
                Bio
              </h2>
              {isEditingProfile ? (
                <textarea
                  value={profileForm.bio}
                  onChange={(e) => handleProfileFieldChange('bio', e.target.value)}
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

            {/* Social Links */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">link</span>
                Social Links
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="text-sm font-figtree text-[#64748b] mb-1 block flex items-center gap-2">
                    <span className="material-symbols-rounded text-base">code</span>
                    GitHub URL
                  </label>
                  {isEditingProfile ? (
                    <input
                      type="url"
                      value={profileForm.github_url}
                      onChange={(e) => handleProfileFieldChange('github_url', e.target.value)}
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
                  {isEditingProfile ? (
                    <input
                      type="url"
                      value={profileForm.linkedin_url}
                      onChange={(e) => handleProfileFieldChange('linkedin_url', e.target.value)}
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

            {/* Save/Cancel Buttons */}
            {isEditingProfile && (
              <div className="flex gap-3 justify-end">
                <button
                  onClick={handleCancelProfileEdit}
                  className="px-5 py-2.5 border border-gray-300 text-[#0f172a] rounded-xl font-figtree font-semibold hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-rounded text-lg">close</span>
                  Cancel
                </button>
                <button
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                  className="px-5 py-2.5 bg-[#10B981] text-white rounded-xl font-figtree font-semibold hover:bg-[#059669] transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {savingProfile ? (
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
              </div>
            )}
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Change Password */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">lock</span>
                Change Password
              </h2>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.old ? 'text' : 'password'}
                      value={passwordForm.oldPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] pr-12"
                      placeholder="Enter your current password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({ ...showPasswords, old: !showPasswords.old })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                    >
                      <span className="material-symbols-rounded">
                        {showPasswords.old ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.new ? 'text' : 'password'}
                      value={passwordForm.newPassword}
                      onChange={(e) => {
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value });
                        if (e.target.value) {
                          setPasswordErrors(validatePassword(e.target.value));
                        } else {
                          setPasswordErrors([]);
                        }
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] pr-12"
                      placeholder="Enter your new password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                    >
                      <span className="material-symbols-rounded">
                        {showPasswords.new ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {passwordErrors.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {passwordErrors.map((err, idx) => (
                        <p key={idx} className="text-sm text-red-600 font-figtree flex items-center gap-1">
                          <span className="material-symbols-rounded text-base">error</span>
                          {err}
                        </p>
                      ))}
                    </div>
                  )}
                  {passwordForm.newPassword && passwordErrors.length === 0 && (
                    <p className="mt-2 text-sm text-green-600 font-figtree flex items-center gap-1">
                      <span className="material-symbols-rounded text-base">check_circle</span>
                      Password meets all requirements
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-figtree font-semibold text-[#0f172a] mb-2">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.confirm ? 'text' : 'password'}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl font-figtree focus:outline-none focus:ring-2 focus:ring-[#5425FF] pr-12"
                      placeholder="Confirm your new password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                    >
                      <span className="material-symbols-rounded">
                        {showPasswords.confirm ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {passwordForm.confirmPassword && passwordForm.newPassword !== passwordForm.confirmPassword && (
                    <p className="mt-2 text-sm text-red-600 font-figtree flex items-center gap-1">
                      <span className="material-symbols-rounded text-base">error</span>
                      Passwords do not match
                    </p>
                  )}
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-figtree text-blue-800 font-semibold mb-2">Password Requirements:</p>
                  <ul className="text-xs font-figtree text-blue-700 space-y-1 ml-4 list-disc">
                    <li>Minimum 8 characters</li>
                    <li>At least one uppercase letter</li>
                    <li>At least one lowercase letter</li>
                    <li>At least one number</li>
                  </ul>
                </div>

                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="px-6 py-3 bg-[#5425FF] text-white rounded-xl font-figtree font-semibold hover:bg-[#4319CC] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isUpdatingPassword ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-rounded">lock</span>
                      Update Password
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Account Information */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">shield</span>
                Account Security
              </h2>

              <div className="space-y-3">
                <div className="flex items-center justify-between py-2 border-b border-gray-100">
                  <span className="text-sm font-figtree text-[#64748b]">Email</span>
                  <span className="text-sm font-figtree font-semibold text-[#0f172a]">
                    {currentUser?.email || 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-gray-100">
                  <span className="text-sm font-figtree text-[#64748b]">Role</span>
                  <span className="text-sm font-figtree font-semibold text-[#0f172a] capitalize">
                    {currentUser?.role || 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm font-figtree text-[#64748b]">Account Status</span>
                  <span className={`text-sm font-figtree font-semibold flex items-center gap-1 ${
                    currentUser?.is_verified ? 'text-green-600' : 'text-yellow-600'
                  }`}>
                    <span className="material-symbols-rounded text-base">
                      {currentUser?.is_verified ? 'check_circle' : 'pending'}
                    </span>
                    {currentUser?.is_verified ? 'Verified' : 'Pending Verification'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Preferences Tab */}
        {activeTab === 'preferences' && (
          <div className="space-y-6">
            {/* Email Preferences */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">email</span>
                Email Preferences
              </h2>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div className="flex-1">
                    <h3 className="font-figtree font-semibold text-[#0f172a] mb-1">
                      Marketing Emails
                    </h3>
                    <p className="text-sm font-figtree text-[#64748b]">
                      Receive updates about events, promotions, and announcements
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowMarketingEmails}
                      onChange={(e) => {
                        setAllowMarketingEmails(e.target.checked);
                        handleEmailPreferencesChange();
                      }}
                      disabled={isUpdatingEmailPrefs}
                      className="sr-only peer"
                    />
                    <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5425FF] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#5425FF]"></div>
                  </label>
                </div>

                {isUpdatingEmailPrefs && (
                  <div className="flex items-center gap-2 text-sm text-[#64748b] font-figtree">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#5425FF]" />
                    <span>Updating preferences...</span>
                  </div>
                )}
              </div>
            </div>

            {/* Notification Settings */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-xl font-silkscreen text-[#5425FF] mb-4 flex items-center gap-2">
                <span className="material-symbols-rounded">notifications</span>
                Notification Settings
              </h2>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div className="flex-1">
                    <h3 className="font-figtree font-semibold text-[#0f172a] mb-1">
                      Team Updates
                    </h3>
                    <p className="text-sm font-figtree text-[#64748b]">
                      Get notified when team members join or leave
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5425FF] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#5425FF]"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div className="flex-1">
                    <h3 className="font-figtree font-semibold text-[#0f172a] mb-1">
                      Deadline Reminders
                    </h3>
                    <p className="text-sm font-figtree text-[#64748b]">
                      Receive reminders before important deadlines
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5425FF] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#5425FF]"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div className="flex-1">
                    <h3 className="font-figtree font-semibold text-[#0f172a] mb-1">
                      Announcements
                    </h3>
                    <p className="text-sm font-figtree text-[#64748b]">
                      Get notified about hackathon announcements
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5425FF] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#5425FF]"></div>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
