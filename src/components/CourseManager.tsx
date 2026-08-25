import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { 
  Plus, 
  BookOpen, 
  Edit2, 
  Trash2,
  Clock,
  User,
  MapPin,
  Award
} from 'lucide-react';

interface Course {
  id: string;
  name: string;
  code: string;
  instructor: string;
  schedule: string;
  location: string;
  credits: number;
  description: string;
  created_at: string;
}

interface CourseManagerProps {
  userId: string;
  onStatsUpdate: () => void;
}

const CourseManager = ({ userId, onStatsUpdate }: CourseManagerProps) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    instructor: '',
    schedule: '',
    location: '',
    credits: 3,
    description: '',
  });

  useEffect(() => {
    fetchCourses();
  }, [userId]);

  const fetchCourses = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        toast.error('Error fetching courses');
      } else {
        setCourses(data || []);
      }
    } catch (error) {
      toast.error('Error fetching courses');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (editingCourse) {
        const { error } = await supabase
          .from('courses')
          .update({
            name: formData.name,
            code: formData.code,
            instructor: formData.instructor,
            schedule: formData.schedule,
            location: formData.location,
            credits: formData.credits,
            description: formData.description,
          })
          .eq('id', editingCourse.id);

        if (error) {
          toast.error('Error updating course');
        } else {
          toast.success('Course updated successfully');
          setIsDialogOpen(false);
          setEditingCourse(null);
          fetchCourses();
          onStatsUpdate();
        }
      } else {
        const { error } = await supabase
          .from('courses')
          .insert({
            name: formData.name,
            code: formData.code,
            instructor: formData.instructor,
            schedule: formData.schedule,
            location: formData.location,
            credits: formData.credits,
            description: formData.description,
            user_id: userId,
          });

        if (error) {
          toast.error('Error creating course');
        } else {
          toast.success('Course added successfully');
          setIsDialogOpen(false);
          fetchCourses();
          onStatsUpdate();
        }
      }
    } catch (error) {
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const deleteCourse = async (courseId: string) => {
    try {
      const { error } = await supabase
        .from('courses')
        .delete()
        .eq('id', courseId);

      if (error) {
        toast.error('Error deleting course');
      } else {
        toast.success('Course deleted');
        fetchCourses();
        onStatsUpdate();
      }
    } catch (error) {
      toast.error('Error deleting course');
    }
  };

  const openEditDialog = (course: Course) => {
    setEditingCourse(course);
    setFormData({
      name: course.name,
      code: course.code,
      instructor: course.instructor,
      schedule: course.schedule,
      location: course.location || '',
      credits: course.credits,
      description: course.description || '',
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingCourse(null);
    setFormData({
      name: '',
      code: '',
      instructor: '',
      schedule: '',
      location: '',
      credits: 3,
      description: '',
    });
    setIsDialogOpen(true);
  };

  const totalCredits = courses.reduce((sum, c) => sum + (c.credits || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Course Catalog & Schedule
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your registered academic courses, instructors, and lecture timings
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
            <Award className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Total Enrolled: {totalCredits} Credits</span>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold">
                <Plus className="h-4 w-4 mr-1.5" /> Add Course
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {editingCourse ? 'Edit Course Details' : 'Enroll New Course'}
                </DialogTitle>
                <DialogDescription>
                  Enter lecture schedule, instructor, and credit details
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-3 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Course Code</Label>
                    <Input
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      placeholder="e.g. CS101"
                      className="rounded-xl text-xs"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Credits</Label>
                    <Input
                      type="number"
                      value={formData.credits}
                      onChange={(e) => setFormData({ ...formData, credits: Number(e.target.value) || 3 })}
                      className="rounded-xl text-xs"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-500">Course Name</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Data Structures & Algorithms"
                    className="rounded-xl text-xs"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-500">Instructor Name</Label>
                  <Input
                    value={formData.instructor}
                    onChange={(e) => setFormData({ ...formData, instructor: e.target.value })}
                    placeholder="e.g. Prof. Alan Turing"
                    className="rounded-xl text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Schedule Time</Label>
                    <Input
                      value={formData.schedule}
                      onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                      placeholder="e.g. Mon, Wed 10:00 AM"
                      className="rounded-xl text-xs"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Classroom Location</Label>
                    <Input
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. Science Block - Room 302"
                      className="rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-500">Notes / Syllabus (Optional)</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Course objectives, grading criteria..."
                    rows={2}
                    className="rounded-xl text-xs"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <Button type="submit" disabled={isLoading} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs">
                    {isLoading ? 'Saving...' : editingCourse ? 'Update Course' : 'Save Course'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="rounded-xl text-xs">
                    Cancel
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Courses Grid */}
      {isLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="text-xs text-slate-500 mt-2">Loading courses...</p>
        </div>
      ) : courses.length === 0 ? (
        <Card className="card-corporate p-12 text-center border-dashed">
          <BookOpen className="h-10 w-10 text-slate-400 mx-auto mb-2" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">No courses added yet</h3>
          <p className="text-xs text-slate-500 mt-1">Click 'Add Course' to register your semester subjects.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Card key={course.id} className="card-corporate group hover:border-indigo-500/40 bg-white dark:bg-[#111827]">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <Badge variant="outline" className="text-[10px] font-mono border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-semibold">
                      {course.code}
                    </Badge>
                    <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {course.name}
                    </CardTitle>
                  </div>

                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(course)}
                      className="h-7 w-7 p-0 text-slate-400 hover:text-indigo-600 rounded-lg"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteCourse(course.id)}
                      className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 rounded-lg"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 pt-2 space-y-3">
                {course.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {course.description}
                  </p>
                )}

                <div className="space-y-1.5 text-xs border-t border-slate-100 dark:border-slate-800/80 pt-3">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <User className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{course.instructor}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-blue-500" />
                    <span>{course.schedule}</span>
                  </div>
                  {course.location && (
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                      <span>{course.location}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {course.credits} Credits
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default CourseManager;
