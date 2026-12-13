import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Plus,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit2,
  Trash2,
  Search,
  LayoutGrid,
  List,
  AlertTriangle,
} from 'lucide-react';
import { encryptField, decryptField, encryptNullableField, decryptNullableField } from '@/lib/crypto';
import { taskSchema, getFirstZodError } from '@/lib/validation';

interface Task {
  id: string;
  title: string;
  description: string | null;
  due_date: string;
  priority: string;
  status: string;
  created_at: string | null;
  updated_at: string | null;
  user_id: string;
}

interface TaskManagerProps {
  userId: string;
  onStatsUpdate: () => void;
}

const TaskManager = ({ userId, onStatsUpdate }: TaskManagerProps) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'kanban'>('grid');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    due_date: '',
    priority: 'Medium',
  });

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .order('due_date', { ascending: true });

      if (error) {
        toast.error('Error fetching tasks');
        return;
      }

      const decrypted = await Promise.all(
        (data || []).map(async (task) => ({
          ...task,
          title: await decryptField(task.title, userId, 'tasks:title'),
          description: await decryptNullableField(task.description, userId, 'tasks:description'),
        }))
      );
      setTasks(decrypted);
    } catch {
      toast.error('Error fetching tasks');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    let filtered = tasks;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (task) =>
          task.title.toLowerCase().includes(q) ||
          (task.description && task.description.toLowerCase().includes(q))
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((task) => task.status === statusFilter);
    }

    if (priorityFilter !== 'all') {
      filtered = filtered.filter((task) => task.priority === priorityFilter);
    }

    setFilteredTasks(filtered);
  }, [tasks, searchTerm, statusFilter, priorityFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = taskSchema.safeParse(formData);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    setIsLoading(true);
    try {
      const encryptedTitle = await encryptField(parsed.data.title, userId, 'tasks:title');
      const encryptedDesc = await encryptNullableField(
        parsed.data.description,
        userId,
        'tasks:description'
      );

      if (editingTask) {
        const { error } = await supabase
          .from('tasks')
          .update({
            title: encryptedTitle,
            description: encryptedDesc,
            due_date: parsed.data.due_date,
            priority: parsed.data.priority,
          })
          .eq('id', editingTask.id)
          .eq('user_id', userId);

        if (error) {
          toast.error('Error updating task');
        } else {
          toast.success('Task updated securely');
          setIsDialogOpen(false);
          setEditingTask(null);
          await fetchTasks();
          onStatsUpdate();
        }
      } else {
        const { error } = await supabase.from('tasks').insert({
          title: encryptedTitle,
          description: encryptedDesc,
          due_date: parsed.data.due_date,
          priority: parsed.data.priority,
          user_id: userId,
          status: 'active',
        });

        if (error) {
          toast.error('Error creating task');
        } else {
          toast.success('Task encrypted & created');
          setIsDialogOpen(false);
          await fetchTasks();
          onStatsUpdate();
        }
      }
    } catch {
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTaskStatus = async (task: Task) => {
    const newStatus = task.status === 'active' ? 'completed' : 'active';

    try {
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', task.id)
        .eq('user_id', userId);

      if (error) {
        toast.error('Error updating task status');
      } else {
        toast.success(`Task ${newStatus === 'completed' ? 'completed' : 'reactivated'}`);
        await fetchTasks();
        onStatsUpdate();
      }
    } catch {
      toast.error('Error updating task status');
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', userId);

      if (error) {
        toast.error('Error deleting task');
      } else {
        toast.success('Task deleted');
        await fetchTasks();
        onStatsUpdate();
      }
    } catch {
      toast.error('Error deleting task');
    }
  };

  const openEditDialog = (task: Task) => {
    setEditingTask(task);
    setFormData({
      title: task.title,
      description: task.description || '',
      due_date: task.due_date,
      priority: task.priority,
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingTask(null);
    setFormData({
      title: '',
      description: '',
      due_date: new Date().toISOString().split('T')[0],
      priority: 'Medium',
    });
    setIsDialogOpen(true);
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'High':
        return (
          <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800">
            High
          </Badge>
        );
      case 'Medium':
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800">
            Medium
          </Badge>
        );
      case 'Low':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">
            Low
          </Badge>
        );
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const isOverdue = (dueDate: string, status: string) => {
    if (status === 'completed') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    return due < today;
  };

  const activeTasks = filteredTasks.filter((t) => t.status === 'active');
  const completedTasks = filteredTasks.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Task & Assignment Manager
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Track homework, exams, and project deadlines with encrypted storage
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          {/* View Mode Toggle */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className="h-8 px-2.5 rounded-lg text-xs"
            >
              <LayoutGrid className="h-3.5 w-3.5 mr-1" /> Grid
            </Button>
            <Button
              variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('kanban')}
              className="h-8 px-2.5 rounded-lg text-xs"
            >
              <List className="h-3.5 w-3.5 mr-1" /> Kanban
            </Button>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button
                onClick={openCreateDialog}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm text-xs sm:text-sm h-10 px-4"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <DialogHeader>
                <DialogTitle className="text-lg sm:text-xl font-bold">
                  {editingTask ? 'Edit Task Details' : 'Create New Academic Task'}
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm">
                  Keep your coursework, labs, and study targets encrypted and organized
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label htmlFor="title" className="text-xs font-semibold">
                    Task Title
                  </Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g., CS101 Lab Assignment 3"
                    className="rounded-xl text-base sm:text-sm h-10"
                    maxLength={200}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description" className="text-xs font-semibold">
                    Description (Optional)
                  </Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Enter submission guidelines or topic details..."
                    rows={3}
                    className="rounded-xl text-base sm:text-sm"
                    maxLength={2000}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="due_date" className="text-xs font-semibold">
                      Due Date
                    </Label>
                    <Input
                      id="due_date"
                      type="date"
                      value={formData.due_date}
                      onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                      className="rounded-xl text-base sm:text-sm h-10"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="priority" className="text-xs font-semibold">
                      Priority
                    </Label>
                    <Select
                      value={formData.priority}
                      onValueChange={(value) => setFormData({ ...formData, priority: value })}
                    >
                      <SelectTrigger className="rounded-xl h-10 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Low">Low</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-2 pt-3">
                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white h-10"
                  >
                    {isLoading ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    className="rounded-xl h-10"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 backdrop-blur-md rounded-2xl shadow-sm">
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search tasks by title or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-10 text-base sm:text-sm rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
              />
            </div>
            <div className="grid grid-cols-2 sm:flex gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-36 h-10 rounded-xl text-xs sm:text-sm">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-full sm:w-36 h-10 rounded-xl text-xs sm:text-sm">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="Low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tasks View: Grid / Kanban */}
      {isLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto" />
          <p className="text-slate-500 text-sm mt-3">Decrypting & loading tasks...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card className="border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-900/50">
          <CardContent className="text-center py-12 px-4">
            <div className="mx-auto w-12 h-12 bg-indigo-100 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center mb-3">
              <Calendar className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
              No tasks found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
              {tasks.length === 0
                ? "You haven't added any tasks yet. Click 'Add Task' to get started."
                : 'No tasks match your current filter settings.'}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Circle className="h-4 w-4 text-indigo-500" />
                Active Tasks ({activeTasks.length})
              </h3>
            </div>
            <div className="space-y-3">
              {activeTasks.map((task) => renderTaskCard(task))}
              {activeTasks.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400 border border-dashed rounded-xl">
                  No active tasks!
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Completed ({completedTasks.length})
              </h3>
            </div>
            <div className="space-y-3">
              {completedTasks.map((task) => renderTaskCard(task))}
              {completedTasks.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400 border border-dashed rounded-xl">
                  No completed tasks yet!
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.map((task) => renderTaskCard(task))}
        </div>
      )}
    </div>
  );

  function renderTaskCard(task: Task) {
    const overdue = isOverdue(task.due_date, task.status);
    return (
      <Card
        key={task.id}
        className={`group transition-all duration-200 border rounded-2xl overflow-hidden hover:shadow-lg ${
          task.status === 'completed'
            ? 'opacity-70 bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
            : overdue
            ? 'border-red-300 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/10'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
        }`}
      >
        <CardHeader className="p-4 pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => toggleTaskStatus(task)}
                aria-label={
                  task.status === 'completed' ? 'Mark task active' : 'Mark task completed'
                }
                className="mt-0.5 text-slate-400 hover:text-indigo-600 transition-colors shrink-0"
              >
                {task.status === 'completed' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                ) : (
                  <Circle className="h-5 w-5" />
                )}
              </button>
              <div className="min-w-0">
                <h4
                  className={`text-sm font-semibold text-slate-900 dark:text-slate-100 break-words ${
                    task.status === 'completed' ? 'line-through text-slate-400' : ''
                  }`}
                >
                  {task.title}
                </h4>
                {overdue && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 mt-0.5">
                    <AlertTriangle className="h-3 w-3" /> Overdue
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEditDialog(task)}
                aria-label="Edit task"
                className="h-8 w-8 p-0 text-slate-400 hover:text-indigo-600 rounded-lg"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteTask(task.id)}
                aria-label="Delete task"
                className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 rounded-lg"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-1 space-y-3">
          {task.description && (
            <p
              className={`text-xs text-slate-600 dark:text-slate-400 line-clamp-2 break-words ${
                task.status === 'completed' ? 'line-through' : ''
              }`}
            >
              {task.description}
            </p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            {getPriorityBadge(task.priority)}

            <div
              className={`flex items-center gap-1 font-medium ${
                overdue
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Clock className="h-3 w-3" />
              <span>
                {new Date(task.due_date).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
};

export default TaskManager;
