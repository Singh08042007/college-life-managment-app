import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Timer, 
  Target, 
  BookOpen, 
  Wallet, 
  Clock, 
  Sparkles, 
  CheckCircle2, 
  ChevronRight, 
  ArrowUpRight,
  Award
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import PomodoroTimer from '../PomodoroTimer';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays, startOfDay, eachDayOfInterval } from 'date-fns';

interface Stats {
  totalTasks: number;
  completedTasks: number;
  totalCourses: number;
  upcomingDeadlines: number;
  totalBudget: number;
  totalExpenses: number;
}

interface OverviewTabProps {
  userId?: string;
  userName: string;
  stats: Stats;
  onTabChange: (tab: string) => void;
}

const OverviewTab = ({ userId, userName, stats, onTabChange }: OverviewTabProps) => {
  const [weeklyStudyData, setWeeklyStudyData] = useState<{ day: string; hours: number; date: string }[]>([]);
  const [studyStreak, setStudyStreak] = useState<number>(0);
  const [totalWeeklyHours, setTotalWeeklyHours] = useState<number>(0);

  useEffect(() => {
    if (userId) {
      fetchOverviewData();
    } else {
      // Default placeholder if userId is pending
      buildFallbackWeeklyData([]);
    }
  }, [userId]);

  const fetchOverviewData = async () => {
    try {
      const oneYearAgo = format(subDays(new Date(), 365), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', oneYearAgo)
        .order('date', { ascending: true });

      if (error) {
        console.error('Error fetching study sessions for overview:', error);
        buildFallbackWeeklyData([]);
        return;
      }

      const sessions = data || [];

      // Calculate streak
      const today = startOfDay(new Date());
      let streak = 0;
      for (let i = 0; i <= 365; i++) {
        const checkDate = format(subDays(today, i), 'yyyy-MM-dd');
        if (sessions.some(s => s.date === checkDate)) {
          streak++;
        } else if (i > 0) {
          break;
        }
      }
      setStudyStreak(streak);

      // Build 7-day study chart data
      const last7Days = eachDayOfInterval({
        start: subDays(new Date(), 6),
        end: new Date(),
      });

      let weekSum = 0;
      const chartPoints = last7Days.map(day => {
        const dateKey = format(day, 'yyyy-MM-dd');
        const dayMinutes = sessions
          .filter(s => s.date === dateKey)
          .reduce((sum, s) => sum + s.duration_minutes, 0);
        
        const hours = Math.round((dayMinutes / 60) * 10) / 10;
        weekSum += hours;

        return {
          day: format(day, 'EEE'),
          date: format(day, 'MMM d'),
          hours: hours,
        };
      });

      setWeeklyStudyData(chartPoints);
      setTotalWeeklyHours(Math.round(weekSum * 10) / 10);
    } catch (err) {
      console.error('Error fetching overview data:', err);
      buildFallbackWeeklyData([]);
    }
  };

  const buildFallbackWeeklyData = (sessions: any[]) => {
    const last7Days = eachDayOfInterval({
      start: subDays(new Date(), 6),
      end: new Date(),
    });

    const chartPoints = last7Days.map(day => ({
      day: format(day, 'EEE'),
      date: format(day, 'MMM d'),
      hours: 0,
    }));

    setWeeklyStudyData(chartPoints);
    setStudyStreak(0);
    setTotalWeeklyHours(0);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning 🌅';
    if (hour < 18) return 'Good Afternoon 🌤️';
    return 'Good Evening 🌙';
  };

  const taskCompletionRate = stats.totalTasks > 0 
    ? Math.round((stats.completedTasks / stats.totalTasks) * 100) 
    : 100;

  return (
    <div className="space-y-6">
      
      {/* Bento Grid Container */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">

        {/* BENTO CARD 1: Hero Academic Banner (Spans 3 cols on lg) */}
        <div className="md:col-span-3 lg:col-span-3 card-corporate p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge className="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 px-3 py-1 text-xs font-semibold rounded-xl">
                <Sparkles className="h-3.5 w-3.5 mr-1 text-indigo-600 dark:text-indigo-400 inline" /> Enterprise Academic Portal
              </Badge>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Overall Progress: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{taskCompletionRate}%</strong>
              </div>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                {getGreeting()}, <span className="text-indigo-600 dark:text-indigo-400">{userName}</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mt-1.5 font-normal">
                You have <strong className="text-slate-900 dark:text-slate-200 font-semibold">{stats.upcomingDeadlines} tasks due this week</strong> across {stats.totalCourses} enrolled courses.
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5 pt-2 max-w-md">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Task Execution Rate</span>
                <span>{stats.completedTasks} / {stats.totalTasks} Completed</span>
              </div>
              <Progress value={taskCompletionRate} className="h-2 bg-slate-100 dark:bg-slate-800" />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                onClick={() => onTabChange('pomodoro')}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm"
              >
                <Timer className="h-3.5 w-3.5 mr-1.5" /> Start Focus Timer
              </Button>
              <Button
                onClick={() => onTabChange('tasks')}
                variant="outline"
                className="border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold"
              >
                View Tasks <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </div>

        {/* BENTO CARD 2: Daily Streak Card (Spans 1 col) */}
        <div className="card-corporate p-6 flex flex-col justify-between bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Study Streak</span>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/50 rounded-xl">
              <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
          </div>

          <div className="my-4">
            <h2 className="text-4xl font-extrabold text-slate-900 dark:text-slate-100 font-mono">
              {studyStreak} {studyStreak === 1 ? 'Day' : 'Days'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {studyStreak > 0 ? 'Active consecutive study streak' : 'Start a session to build a streak'}
            </p>
          </div>

          <Button
            onClick={() => onTabChange('tracker')}
            variant="outline"
            size="sm"
            className="w-full text-xs text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 justify-between rounded-xl"
          >
            <span>View Heatmap</span>
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </div>

        {/* BENTO CARD 3: 4 Stat Cards Row (Spans all cols) */}
        <div className="md:col-span-3 lg:col-span-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Stat 1: Total Tasks */}
          <div 
            onClick={() => onTabChange('tasks')}
            className="card-corporate p-4 cursor-pointer hover:border-indigo-500/50 transition-all bg-white dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Tasks</span>
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl">
                <Target className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">{stats.totalTasks}</h3>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1">
              <CheckCircle2 className="h-3 w-3" /> {stats.completedTasks} Completed
            </span>
          </div>

          {/* Stat 2: Active Courses */}
          <div 
            onClick={() => onTabChange('courses')}
            className="card-corporate p-4 cursor-pointer hover:border-indigo-500/50 transition-all bg-white dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Enrolled Courses</span>
              <div className="p-2 bg-blue-50 dark:bg-blue-950/60 rounded-xl">
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">{stats.totalCourses}</h3>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">Active semester</span>
          </div>

          {/* Stat 3: Upcoming Deadlines */}
          <div 
            onClick={() => onTabChange('tasks')}
            className="card-corporate p-4 cursor-pointer hover:border-amber-500/50 transition-all bg-white dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Due This Week</span>
              <div className="p-2 bg-amber-50 dark:bg-amber-950/60 rounded-xl">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">{stats.upcomingDeadlines}</h3>
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1">Priority deadlines</span>
          </div>

          {/* Stat 4: Expenses */}
          <div 
            onClick={() => onTabChange('budget')}
            className="card-corporate p-4 cursor-pointer hover:border-emerald-500/50 transition-all bg-white dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Monthly Expenses</span>
              <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl">
                <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">₹{stats.totalExpenses.toFixed(0)}</h3>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">Budget: ₹{stats.totalBudget.toFixed(0)}</span>
          </div>
        </div>

        {/* BENTO CARD 4: Study Analytics Area Chart (Spans 2 cols on lg) */}
        <div className="md:col-span-3 lg:col-span-2 card-corporate p-5 space-y-4 bg-white dark:bg-[#111827]">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Real-time Study Duration
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total this week: <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">{totalWeeklyHours} hrs</strong>
              </p>
            </div>
            <Badge variant="outline" className="text-xs border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">Last 7 Days</Badge>
          </div>

          <div className="h-48 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyStudyData}>
                <defs>
                  <linearGradient id="indigoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="h" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '0.75rem', color: '#fff', fontSize: '12px' }}
                  formatter={(value: any) => [`${value} hours`, 'Study Time']}
                  labelFormatter={(label: any, items: any) => {
                    const item = items?.[0]?.payload;
                    return item ? `${item.date} (${label})` : label;
                  }}
                />
                <Area type="monotone" dataKey="hours" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#indigoGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* BENTO CARD 5: Mini Pomodoro Focus Timer Station (Spans 2 cols on lg) */}
        <div className="md:col-span-3 lg:col-span-2">
          <PomodoroTimer />
        </div>

      </div>
    </div>
  );
};

export default OverviewTab;
