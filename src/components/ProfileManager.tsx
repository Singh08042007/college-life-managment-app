import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  User as UserIcon,
  Mail,
  GraduationCap,
  Phone,
  Save,
  Camera,
  Upload,
  Trash2,
  ShieldCheck,
  Lock,
  KeyRound,
  LogOut,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  encryptField,
  encryptNullableField,
  decryptNullableField,
  isEncrypted,
  clearEncryptionKeyCache,
} from '@/lib/crypto';
import { secureStorage } from '@/lib/secureStorage';
import {
  profileSchema,
  changePasswordSchema,
  compressAvatarFile,
  isSafeAvatarUrl,
  checkPasswordStrength,
  getFirstZodError,
} from '@/lib/validation';

interface Profile {
  id: string;
  full_name: string | null;
  student_id: string | null;
  major: string | null;
  year: string | null;
  gpa: number | null;
  phone: string | null;
  address: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface ProfileManagerProps {
  user: User;
  onProfileUpdate: () => void;
  onSignOutAll?: () => Promise<void> | void;
}

const ProfileManager = ({ user, onProfileUpdate, onSignOutAll }: ProfileManagerProps) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState({
    full_name: '',
    student_id: '',
    major: '',
    year: '',
    gpa: 0,
    phone: '',
    address: '',
    bio: '',
    avatar_url: '',
  });

  const fetchProfile = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        return;
      }

      if (data) {
        const [studentId, phone, address, bio] = await Promise.all([
          decryptNullableField(data.student_id, user.id, 'profiles:student_id'),
          decryptNullableField(data.phone, user.id, 'profiles:phone'),
          decryptNullableField(data.address, user.id, 'profiles:address'),
          decryptNullableField(data.bio, user.id, 'profiles:bio'),
        ]);

        setProfile(data);
        setFormData({
          full_name: data.full_name || '',
          student_id: studentId || '',
          major: data.major || '',
          year: data.year || '',
          gpa: data.gpa || 0,
          phone: phone || '',
          address: address || '',
          bio: bio || '',
          avatar_url: isSafeAvatarUrl(data.avatar_url) ? data.avatar_url || '' : '',
        });
      }
    } catch {
      toast.error('Failed to load profile');
    }
  }, [user.id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleDeviceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressAvatarFile(file);
      setFormData((prev) => ({ ...prev, avatar_url: compressedDataUrl }));
      toast.success("Photo compressed & staged! Click 'Save Profile Settings' to apply.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to process image file');
    } finally {
      e.target.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = profileSchema.safeParse(formData);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    setIsLoading(true);
    try {
      const [encStudentId, encPhone, encAddress, encBio] = await Promise.all([
        encryptNullableField(parsed.data.student_id, user.id, 'profiles:student_id'),
        encryptNullableField(parsed.data.phone, user.id, 'profiles:phone'),
        encryptNullableField(parsed.data.address, user.id, 'profiles:address'),
        encryptNullableField(parsed.data.bio, user.id, 'profiles:bio'),
      ]);

      const profileData = {
        id: user.id,
        full_name: parsed.data.full_name || null,
        student_id: encStudentId,
        major: parsed.data.major || null,
        year: parsed.data.year || null,
        gpa: parsed.data.gpa,
        phone: encPhone,
        address: encAddress,
        bio: encBio,
        avatar_url: parsed.data.avatar_url || null,
        updated_at: new Date().toISOString(),
      };

      if (profile) {
        const { error } = await supabase
          .from('profiles')
          .update(profileData)
          .eq('id', user.id);

        if (error) {
          toast.error('Error updating profile');
        } else {
          toast.success('Profile encrypted & updated successfully!');
          await fetchProfile();
          onProfileUpdate();
        }
      } else {
        const { error } = await supabase.from('profiles').insert({
          ...profileData,
          created_at: new Date().toISOString(),
        });

        if (error) {
          toast.error('Error creating profile');
        } else {
          toast.success('Profile encrypted & created successfully!');
          await fetchProfile();
          onProfileUpdate();
        }
      }
    } catch {
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEncryptLegacyRecords = async () => {
    setIsMigrating(true);
    let upgradedCount = 0;

    try {
      // 1. Profiles PII
      const { data: prof } = await supabase
        .from('profiles')
        .select('id, student_id, phone, address, bio')
        .eq('id', user.id)
        .maybeSingle();

      if (prof) {
        const updates: Record<string, string | null> = {};
        if (prof.student_id && !isEncrypted(prof.student_id)) {
          updates.student_id = await encryptField(prof.student_id, user.id, 'profiles:student_id');
        }
        if (prof.phone && !isEncrypted(prof.phone)) {
          updates.phone = await encryptField(prof.phone, user.id, 'profiles:phone');
        }
        if (prof.address && !isEncrypted(prof.address)) {
          updates.address = await encryptField(prof.address, user.id, 'profiles:address');
        }
        if (prof.bio && !isEncrypted(prof.bio)) {
          updates.bio = await encryptField(prof.bio, user.id, 'profiles:bio');
        }
        if (Object.keys(updates).length > 0) {
          await supabase.from('profiles').update(updates).eq('id', user.id);
          upgradedCount += 1;
        }
      }

      // 2. Tasks
      const { data: taskRows } = await supabase
        .from('tasks')
        .select('id, title, description')
        .eq('user_id', user.id);

      for (const row of taskRows || []) {
        const updates: Record<string, string | null> = {};
        if (row.title && !isEncrypted(row.title)) {
          updates.title = await encryptField(row.title, user.id, 'tasks:title');
        }
        if (row.description && !isEncrypted(row.description)) {
          updates.description = await encryptField(row.description, user.id, 'tasks:description');
        }
        if (Object.keys(updates).length > 0) {
          await supabase.from('tasks').update(updates).eq('id', row.id).eq('user_id', user.id);
          upgradedCount += 1;
        }
      }

      // 3. Courses
      const { data: courseRows } = await supabase
        .from('courses')
        .select('id, description')
        .eq('user_id', user.id);

      for (const row of courseRows || []) {
        if (row.description && !isEncrypted(row.description)) {
          const encrypted = await encryptField(row.description, user.id, 'courses:description');
          await supabase
            .from('courses')
            .update({ description: encrypted })
            .eq('id', row.id)
            .eq('user_id', user.id);
          upgradedCount += 1;
        }
      }

      // 4. Expenses
      const { data: expenseRows } = await supabase
        .from('expenses')
        .select('id, description')
        .eq('user_id', user.id);

      for (const row of expenseRows || []) {
        if (row.description && !isEncrypted(row.description)) {
          const encrypted = await encryptField(row.description, user.id, 'expenses:description');
          await supabase
            .from('expenses')
            .update({ description: encrypted })
            .eq('id', row.id)
            .eq('user_id', user.id);
          upgradedCount += 1;
        }
      }

      // 5. Study Sessions
      const { data: sessionRows } = await supabase
        .from('study_sessions')
        .select('id, notes')
        .eq('user_id', user.id);

      for (const row of sessionRows || []) {
        if (row.notes && !isEncrypted(row.notes)) {
          const encrypted = await encryptField(row.notes, user.id, 'study_sessions:notes');
          await supabase
            .from('study_sessions')
            .update({ notes: encrypted })
            .eq('id', row.id)
            .eq('user_id', user.id);
          upgradedCount += 1;
        }
      }

      if (upgradedCount === 0) {
        toast.success('All your records are already encrypted with AES-256-GCM!');
      } else {
        toast.success(`Encrypted ${upgradedCount} legacy record(s) with AES-256-GCM.`);
      }
      await fetchProfile();
    } catch {
      toast.error('Failed to encrypt some legacy records');
    } finally {
      setIsMigrating(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(passwordForm);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
      });
      if (error) {
        toast.error(error.message || 'Unable to update password');
      } else {
        toast.success('Password updated successfully!');
        setPasswordForm({ newPassword: '', confirmPassword: '' });
      }
    } catch {
      toast.error('Unable to update password right now');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleGlobalSignOut = async () => {
    try {
      clearEncryptionKeyCache();
      await secureStorage.clearSensitiveStorage();
      await supabase.auth.signOut({ scope: 'global' });
      if (onSignOutAll) {
        await onSignOutAll();
      } else {
        toast.success('Signed out from all devices');
      }
    } catch {
      toast.error('Failed to sign out all sessions');
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const safeAvatar = isSafeAvatarUrl(formData.avatar_url) ? formData.avatar_url : '';
  const pwStrength = checkPasswordStrength(passwordForm.newPassword);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Hidden Device File Picker Input (raster images only, SVG excluded) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleDeviceImageUpload}
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
      />

      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Student Profile & Security Settings
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Manage your encrypted personal details, avatar, password, and encryption status
        </p>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        {/* Profile Avatar Card */}
        <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <CardHeader className="text-center p-0 pb-4">
            <div
              className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-4 group cursor-pointer"
              onClick={triggerFileInput}
            >
              <Avatar className="w-24 h-24 sm:w-28 sm:h-28 ring-4 ring-indigo-500/20 group-hover:ring-indigo-500 transition-all shadow-md">
                <AvatarImage src={safeAvatar} className="object-cover" />
                <AvatarFallback className="bg-indigo-600 text-white text-2xl font-bold">
                  {formData.full_name
                    ? getInitials(formData.full_name)
                    : getInitials(user.email || 'U')}
                </AvatarFallback>
              </Avatar>

              <div className="absolute inset-0 bg-slate-900/75 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white">
                <Camera className="h-6 w-6 text-indigo-300 mb-1" />
                <span className="text-[10px] font-bold">Change Photo</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerFileInput}
              className="w-full h-9 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-600 hover:text-white rounded-xl text-xs font-semibold gap-2 transition-all"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Photo from Device
            </Button>

            {formData.avatar_url && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFormData({ ...formData, avatar_url: '' })}
                className="mt-2 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove Avatar
              </Button>
            )}

            <CardTitle className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-4">
              {formData.full_name || 'Complete Your Profile'}
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400 text-xs">
              {formData.major && formData.year ? `${formData.major} • ${formData.year}` : 'Student'}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Mail className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="truncate">{user.email}</span>
              </div>
              {formData.phone && (
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Phone className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{formData.phone}</span>
                </div>
              )}
              {formData.student_id && (
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <UserIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">Student ID: {formData.student_id}</span>
                </div>
              )}
              {formData.gpa > 0 && (
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <GraduationCap className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>GPA: {Number(formData.gpa).toFixed(2)}</span>
                </div>
              )}
            </div>

            {formData.bio && (
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400 italic break-words">
                  &ldquo;{formData.bio}&rdquo;
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profile Information Form */}
        <Card className="lg:col-span-2 card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
              Personal & Academic Details
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400 text-xs">
              Student ID, phone, address, and bio are encrypted locally with AES-256-GCM before upload
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
                <div>
                  <Label
                    htmlFor="full_name"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Full Name
                  </Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="e.g. Alex Morgan"
                    maxLength={100}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                  />
                </div>
                <div>
                  <Label
                    htmlFor="student_id"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Student ID Number (Encrypted)
                  </Label>
                  <Input
                    id="student_id"
                    value={formData.student_id}
                    onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                    placeholder="e.g. 2501003291"
                    maxLength={50}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
                <div>
                  <Label
                    htmlFor="major"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Academic Major / Specialization
                  </Label>
                  <Input
                    id="major"
                    value={formData.major}
                    onChange={(e) => setFormData({ ...formData, major: e.target.value })}
                    placeholder="e.g. AI & Data Science"
                    maxLength={100}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                  />
                </div>
                <div>
                  <Label
                    htmlFor="year"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Academic Standing
                  </Label>
                  <Select
                    value={formData.year}
                    onValueChange={(value) => setFormData({ ...formData, year: value })}
                  >
                    <SelectTrigger className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs sm:text-sm h-10 mt-1">
                      <SelectValue placeholder="Select year" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
                      <SelectItem value="Freshman (1st Year)">Freshman (1st Year)</SelectItem>
                      <SelectItem value="Sophomore (2nd Year)">Sophomore (2nd Year)</SelectItem>
                      <SelectItem value="Junior (3rd Year)">Junior (3rd Year)</SelectItem>
                      <SelectItem value="Senior (4th Year)">Senior (4th Year)</SelectItem>
                      <SelectItem value="Graduate / Masters">Graduate / Masters</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
                <div>
                  <Label
                    htmlFor="gpa"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Cumulative GPA / CGPA
                  </Label>
                  <Input
                    id="gpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={formData.gpa || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, gpa: parseFloat(e.target.value) || 0 })
                    }
                    placeholder="e.g. 8.5"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                  />
                </div>
                <div>
                  <Label
                    htmlFor="phone"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Phone Number (Encrypted)
                  </Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. +1 555-0199"
                    maxLength={30}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                  />
                </div>
              </div>

              <div>
                <Label
                  htmlFor="address"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Campus / Mailing Address (Encrypted)
                </Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Dorm / Street address..."
                  maxLength={300}
                  className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 mt-1"
                />
              </div>

              {/* Device Upload / Avatar URL Controls */}
              <div className="space-y-1">
                <Label
                  htmlFor="avatar_url"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Profile Photo / Avatar (HTTPS URL or Device Upload)
                </Label>
                <div className="flex flex-col sm:flex-row gap-2 mt-1">
                  <Input
                    id="avatar_url"
                    value={formData.avatar_url}
                    onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                    placeholder="https://... or upload from device"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm h-10 flex-1"
                  />
                  <Button
                    type="button"
                    onClick={triggerFileInput}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold gap-1.5 h-10 shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" /> Device Upload
                  </Button>
                </div>
              </div>

              <div>
                <Label
                  htmlFor="bio"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Bio & Goals (Encrypted)
                </Label>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Share a short bio or academic placement goals..."
                  rows={3}
                  maxLength={600}
                  className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-base sm:text-sm mt-1"
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl h-11 shadow-sm"
              >
                <Save className="h-4 w-4 mr-2" />
                {isLoading ? 'Encrypting & Saving...' : 'Save Profile Settings'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Security & Encryption Center */}
      <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
        <CardHeader className="p-0 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                Security & Encryption Center
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Client-side Web Crypto encryption, session protection, and password management
              </CardDescription>
            </div>
            <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Protected
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0 pt-5 space-y-6">
          {/* Status Pills */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Field-Level Encryption
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                AES-256-GCM Active
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Browser Token Vault
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Non-Extractable Key
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Authentication Flow
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                PKCE + 60m Idle Lock
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Change Password */}
            <form
              onSubmit={handleChangePassword}
              className="space-y-3 p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800"
            >
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Update Account Password
              </h4>
              <div>
                <Label htmlFor="new-password" className="text-xs font-medium">
                  New Password
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                  placeholder="8+ chars, upper, lower, number, symbol"
                  className="rounded-xl h-10 text-base sm:text-sm mt-1"
                />
                {passwordForm.newPassword.length > 0 && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Strength: <strong>{pwStrength.label}</strong>
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="confirm-new-password" className="text-xs font-medium">
                  Confirm New Password
                </Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                  placeholder="Re-enter new password"
                  className="rounded-xl h-10 text-base sm:text-sm mt-1"
                />
              </div>
              <Button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold"
              >
                {isUpdatingPassword ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>

            {/* Legacy Data Migration & Session Controls */}
            <div className="space-y-4 p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Data & Session Protection
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Upgrade any older plaintext tasks, profile fields, course notes, expenses, or
                  study logs in your account to AES-256-GCM ciphertext, or revoke all active
                  sessions.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleEncryptLegacyRecords}
                  disabled={isMigrating}
                  className="w-full h-10 rounded-xl text-xs sm:text-sm font-semibold border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${isMigrating ? 'animate-spin' : ''}`}
                  />
                  {isMigrating ? 'Encrypting Records...' : 'Encrypt Legacy Records'}
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleGlobalSignOut}
                  className="w-full h-10 rounded-xl text-xs sm:text-sm font-semibold"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out All Devices
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfileManager;
