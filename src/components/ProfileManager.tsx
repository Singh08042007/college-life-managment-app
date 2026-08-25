import React, { useState, useEffect, useRef } from 'react';
import { User } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
  Sparkles
} from 'lucide-react';

interface Profile {
  id: string;
  full_name: string;
  student_id: string;
  major: string;
  year: string;
  gpa: number;
  phone: string;
  address: string;
  bio: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}

interface ProfileManagerProps {
  user: User;
  onProfileUpdate: () => void;
}

const ProfileManager = ({ user, onProfileUpdate }: ProfileManagerProps) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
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

  useEffect(() => {
    fetchProfile();
  }, [user.id]);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error);
        return;
      }

      if (data) {
        setProfile(data);
        setFormData({
          full_name: data.full_name || '',
          student_id: data.student_id || '',
          major: data.major || '',
          year: data.year || '',
          gpa: data.gpa || 0,
          phone: data.phone || '',
          address: data.address || '',
          bio: data.bio || '',
          avatar_url: data.avatar_url || '',
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  // Direct Device Image Upload Handler
  const handleDeviceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WEBP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image file size must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setFormData(prev => ({ ...prev, avatar_url: result }));
      toast.success('Photo uploaded from device! Don\'t forget to click Save Settings.');
    };
    reader.onerror = () => {
      toast.error('Failed to read image file');
    };
    reader.readAsDataURL(file);
  };

  const triggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const profileData = {
        id: user.id,
        full_name: formData.full_name,
        student_id: formData.student_id,
        major: formData.major,
        year: formData.year,
        gpa: formData.gpa,
        phone: formData.phone,
        address: formData.address,
        bio: formData.bio,
        avatar_url: formData.avatar_url,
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
          toast.success('Profile updated successfully!');
          fetchProfile();
          onProfileUpdate();
        }
      } else {
        const { error } = await supabase
          .from('profiles')
          .insert({
            ...profileData,
            created_at: new Date().toISOString(),
          });

        if (error) {
          toast.error('Error creating profile');
        } else {
          toast.success('Profile created successfully!');
          fetchProfile();
          onProfileUpdate();
        }
      }
    } catch (error) {
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div className="space-y-6">
      {/* Hidden Device File Picker Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleDeviceImageUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Student Profile Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your personal information, contact details, and avatar picture
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        
        {/* Profile Avatar Card */}
        <Card className="card-corporate p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <CardHeader className="text-center p-0 pb-4">
            <div className="relative w-28 h-28 mx-auto mb-4 group cursor-pointer" onClick={triggerFileInput}>
              <Avatar className="w-28 h-28 ring-4 ring-indigo-500/20 group-hover:ring-indigo-500 transition-all shadow-md">
                <AvatarImage src={formData.avatar_url} className="object-cover" />
                <AvatarFallback className="bg-indigo-600 text-white text-2xl font-bold">
                  {formData.full_name ? getInitials(formData.full_name) : getInitials(user.email || 'U')}
                </AvatarFallback>
              </Avatar>

              {/* Hover Overlay Button */}
              <div className="absolute inset-0 bg-slate-900/80 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white">
                <Camera className="h-6 w-6 text-indigo-400 mb-1" />
                <span className="text-[10px] font-bold">Change Photo</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerFileInput}
              className="w-full border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-600 hover:text-white rounded-xl text-xs font-semibold gap-2 transition-all"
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

            <CardTitle className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-4">
              {formData.full_name || 'Complete Your Profile'}
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400 text-xs">
              {formData.major && formData.year ? `${formData.major} • ${formData.year}` : 'Student'}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                <Mail className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span className="truncate">{user.email}</span>
              </div>
              {formData.phone && (
                <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                  <Phone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>{formData.phone}</span>
                </div>
              )}
              {formData.student_id && (
                <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                  <UserIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Student ID: {formData.student_id}</span>
                </div>
              )}
              {formData.gpa > 0 && (
                <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                  <GraduationCap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>GPA: {formData.gpa.toFixed(2)}</span>
                </div>
              )}
            </div>

            {formData.bio && (
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">"{formData.bio}"</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profile Information Form */}
        <Card className="lg:col-span-2 card-corporate p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-lg font-extrabold text-slate-900 dark:text-slate-100">Personal & Academic Details</CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400 text-xs">
              Update your details, graduation track, and contact information
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0">
            <form onSubmit={handleSubmit} className="space-y-4">
              
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="full_name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="e.g. Deepinder Singh"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="student_id" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Student ID Number</Label>
                  <Input
                    id="student_id"
                    value={formData.student_id}
                    onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                    placeholder="e.g. 2501003291"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="major" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Academic Major / Specialization</Label>
                  <Input
                    id="major"
                    value={formData.major}
                    onChange={(e) => setFormData({ ...formData, major: e.target.value })}
                    placeholder="e.g. AI & Data Science"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="year" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Academic Standing</Label>
                  <Select
                    value={formData.year}
                    onValueChange={(value) => setFormData({ ...formData, year: value })}
                  >
                    <SelectTrigger className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1">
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

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="gpa" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Cumulative GPA / CGPA</Label>
                  <Input
                    id="gpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={formData.gpa || ''}
                    onChange={(e) => setFormData({ ...formData, gpa: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 8.5"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="phone" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. 8699037981"
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                  />
                </div>
              </div>

              {/* Device Upload / Avatar URL Controls */}
              <div className="space-y-1">
                <Label htmlFor="avatar_url" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Profile Photo / Avatar</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    id="avatar_url"
                    value={formData.avatar_url}
                    onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                    placeholder="Upload from device below or paste Image URL..."
                    className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs flex-1"
                  />
                  <Button
                    type="button"
                    onClick={triggerFileInput}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold gap-1.5 shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" /> Device Upload
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="bio" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bio & Goals</Label>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Share a short bio or academic placement goals..."
                  rows={3}
                  className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium text-xs mt-1"
                />
              </div>

              <Button 
                type="submit" 
                disabled={isLoading} 
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl h-11 shadow-sm"
              >
                <Save className="h-4 w-4 mr-2" />
                {isLoading ? 'Saving Changes...' : 'Save Profile Settings'}
              </Button>
            </form>
          </CardContent>
        </Card>

      </div>
    </div>
  );
};

export default ProfileManager;
