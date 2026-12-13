import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval, eachWeekOfInterval, getDay, isWithinInterval } from 'date-fns';
import { TrendingUp, BarChart3, PieChart as PieChartIcon, Clock } from 'lucide-react';

interface StudySession {
  id: string;
  date: string;
  duration_minutes: number;
  notes: string | null;
  created_at: string | null;
}

interface StudySummaryChartsProps {
  sessions: StudySession[];
}

const CORPORATE_COLORS = ['#4f46e5', '#2563eb', '#0284c7', '#059669', '#d97706', '#dc2626', '#7c3aed'];

const StudySummaryCharts = ({ sessions }: StudySummaryChartsProps) => {
  const [view, setView] = useState<'weekly' | 'monthly'>('weekly');

  // Weekly data - last 7 days
  const weeklyData = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({
      start: subDays(today, 6),
      end: today
    });

    return days.map(day => {
      const dateKey = format(day, 'yyyy-MM-dd');
      const dayMinutes = sessions
        .filter(s => s.date === dateKey)
        .reduce((sum, s) => sum + s.duration_minutes, 0);
      
      return {
        name: format(day, 'EEE'),
        fullDate: format(day, 'MMM d'),
        minutes: dayMinutes,
        hours: Math.round(dayMinutes / 60 * 10) / 10
      };
    });
  }, [sessions]);

  // Monthly data - last 4 weeks
  const monthlyData = useMemo(() => {
    const today = new Date();
    const weeks = eachWeekOfInterval({
      start: subDays(today, 27),
      end: today
    }, { weekStartsOn: 1 });

    return weeks.map((weekStart, index) => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const weekMinutes = sessions
        .filter(s => {
          const sessionDate = new Date(s.date);
          return isWithinInterval(sessionDate, { start: weekStart, end: weekEnd });
        })
        .reduce((sum, s) => sum + s.duration_minutes, 0);

      return {
        name: `Week ${index + 1}`,
        range: `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d')}`,
        minutes: weekMinutes,
        hours: Math.round(weekMinutes / 60 * 10) / 10
      };
    });
  }, [sessions]);

  // Day of week distribution
  const dayDistribution = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const distribution = Array(7).fill(0);

    sessions.forEach(s => {
      const dayIndex = getDay(new Date(s.date));
      distribution[dayIndex] += s.duration_minutes;
    });

    return days.map((name, index) => ({
      name,
      minutes: distribution[index],
      hours: Math.round(distribution[index] / 60 * 10) / 10
    }));
  }, [sessions]);

  // Weekly stats
  const weeklyStats = useMemo(() => {
    const totalMinutes = weeklyData.reduce((sum, d) => sum + d.minutes, 0);
    const avgPerDay = Math.round(totalMinutes / 7);
    const maxDay = weeklyData.reduce((max, d) => d.minutes > max.minutes ? d : max, weeklyData[0]);
    const studyDays = weeklyData.filter(d => d.minutes > 0).length;
    
    return { totalMinutes, avgPerDay, maxDay, studyDays };
  }, [weeklyData]);

  // Monthly stats
  const monthlyStats = useMemo(() => {
    const totalMinutes = monthlyData.reduce((sum, d) => sum + d.minutes, 0);
    const avgPerWeek = Math.round(totalMinutes / 4);
    const maxWeek = monthlyData.reduce((max, d) => d.minutes > max.minutes ? d : max, monthlyData[0]);
    
    const prevMonthMinutes = 0; // Baseline comparison
    const trend = totalMinutes - prevMonthMinutes;

    return { totalMinutes, avgPerWeek, maxWeek, trend };
  }, [monthlyData]);

  const formatMinutes = (mins: number) => {
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    if (hours === 0) return `${mins}m`;
    if (remainingMins === 0) return `${hours}h`;
    return `${hours}h ${remainingMins}m`;
  };

  interface ChartTooltipProps {
    active?: boolean;
    payload?: Array<{ payload: { fullDate?: string; range?: string; minutes: number } }>;
    label?: string;
  }

  const CustomTooltip = ({ active, payload, label }: ChartTooltipProps) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-lg text-white text-xs">
          <p className="font-bold">{data.fullDate || data.range || label}</p>
          <p className="text-indigo-400 mt-1">
            Focus: <strong>{formatMinutes(data.minutes)}</strong>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
      <CardHeader className="p-0 pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
        <CardTitle className="flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
          <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl shrink-0">
            <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          Study Summary & Trends
        </CardTitle>

        <Tabs value={view} onValueChange={(v) => setView(v as 'weekly' | 'monthly')} className="w-full sm:w-auto">
          <TabsList className="grid grid-cols-2 w-full sm:w-auto bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <TabsTrigger value="weekly" className="text-xs rounded-lg font-semibold">Weekly</TabsTrigger>
            <TabsTrigger value="monthly" className="text-xs rounded-lg font-semibold">Monthly</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="p-0 pt-5 sm:pt-6">
        <Tabs value={view} className="space-y-5 sm:space-y-6">
          
          {/* Weekly View */}
          <TabsContent value="weekly" className="space-y-5 sm:space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Total Focus</p>
                <p className="text-base sm:text-lg font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">{formatMinutes(weeklyStats.totalMinutes)}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Daily Avg</p>
                <p className="text-base sm:text-lg font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">{formatMinutes(weeklyStats.avgPerDay)}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Peak Day</p>
                <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{weeklyStats.maxDay?.name || '-'}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Active Days</p>
                <p className="text-base sm:text-lg font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">{weeklyStats.studyDays} / 7</p>
              </div>
            </div>

            {/* Weekly Bar Chart */}
            <div className="h-56 sm:h-64 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="m" width={36} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="minutes" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

          {/* Monthly View */}
          <TabsContent value="monthly" className="space-y-5 sm:space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Monthly Total</p>
                <p className="text-base sm:text-lg font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">{formatMinutes(monthlyStats.totalMinutes)}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Weekly Avg</p>
                <p className="text-base sm:text-lg font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">{formatMinutes(monthlyStats.avgPerWeek)}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Best Week</p>
                <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{monthlyStats.maxWeek?.name || '-'}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-500">Overall Trend</p>
                <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">Active Track</p>
              </div>
            </div>

            {/* Weekly Area Chart */}
            <div className="h-56 sm:h-64 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="m" width={36} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="minutes" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.2} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

        </Tabs>
      </CardContent>
    </Card>
  );
};

export default StudySummaryCharts;
