import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Play, Pause, Square, Clock, BookOpen, Target, TrendingUp, Calendar, Award } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { format, subDays, startOfDay, eachDayOfInterval } from 'date-fns';
import StudySummaryCharts from './StudySummaryCharts';
import { encryptNullableField, decryptNullableField } from '@/lib/crypto';
import { studySessionSchema, getFirstZodError } from '@/lib/validation';

interface StudySession {
  id: string;
  date: string;
  duration_minutes: number;
  notes: string | null;
  created_at: string | null;
}

interface YearlyTrackerProps {
  userId: string;
}

const YearlyTracker = ({ userId }: YearlyTrackerProps) => {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notes, setNotes] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSessions, setSelectedSessions] = useState<StudySession[]>([]);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  const fetchSessions = useCallback(async () => {
    const oneYearAgo = format(subDays(new Date(), 365), 'yyyy-MM-dd');
    const { data, error } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('date', oneYearAgo)
      .order('date', { ascending: false });

    if (error) {
      toast({ title: 'Error fetching sessions', description: error.message, variant: 'destructive' });
      return;
    }

    const decrypted = await Promise.all(
      (data || []).map(async (session) => ({
        ...session,
        notes: await decryptNullableField(session.notes, userId, 'study_sessions:notes'),
      }))
    );
    setSessions(decrypted);
  }, [userId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (isRunning) {
      startTimeRef.current = Date.now() - elapsedSeconds * 1000;
      intervalRef.current = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning]);

  const handleStart = () => {
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleStop = () => {
    if (elapsedSeconds < 60) {
      toast({
        title: 'Session too short',
        description: 'Study for at least 1 minute to save.',
        variant: 'destructive',
      });
      setIsRunning(false);
      setElapsedSeconds(0);
      return;
    }
    setIsRunning(false);
    setShowNotesModal(true);
  };

  const handleSaveSession = async () => {
    const durationMinutes = Math.floor(elapsedSeconds / 60);
    const parsed = studySessionSchema.safeParse({
      duration_minutes: durationMinutes,
      notes,
    });

    if (!parsed.success) {
      toast({
        title: 'Invalid session input',
        description: getFirstZodError(parsed.error),
        variant: 'destructive',
      });
      return;
    }

    const encryptedNotes = await encryptNullableField(
      parsed.data.notes,
      userId,
      'study_sessions:notes'
    );

    const { error } = await supabase.from('study_sessions').insert({
      user_id: userId,
      date: format(new Date(), 'yyyy-MM-dd'),
      duration_minutes: parsed.data.duration_minutes,
      notes: encryptedNotes,
    });

    if (error) {
      toast({ title: 'Error saving session', description: error.message, variant: 'destructive' });
    } else {
      toast({
        title: 'Session encrypted & saved!',
        description: `Logged ${parsed.data.duration_minutes} minutes of study.`,
      });
      setElapsedSeconds(0);
      setNotes('');
      setShowNotesModal(false);
      fetchSessions();
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs
        .toString()
        .padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const today = new Date();
  const daysInYear = eachDayOfInterval({
    start: subDays(today, 364),
    end: today,
  });

  const sessionMap = new Map<string, number>();
  sessions.forEach((s) => {
    const current = sessionMap.get(s.date) || 0;
    sessionMap.set(s.date, current + s.duration_minutes);
  });

  const getLevel = (minutes: number) => {
    if (minutes === 0) return 0;
    if (minutes < 30) return 1;
    if (minutes < 60) return 2;
    if (minutes < 120) return 3;
    return 4;
  };

  const heatmapData = daysInYear.map((day) => {
    const dateKey = format(day, 'yyyy-MM-dd');
    const minutes = sessionMap.get(dateKey) || 0;
    return {
      date: day,
      dateKey,
      minutes,
      level: getLevel(minutes),
    };
  });

  const weeks: (typeof heatmapData[0])[][] = [];
  for (let i = 0; i < heatmapData.length; i += 7) {
    weeks.push(heatmapData.slice(i, i + 7));
  }

  const getHeatmapColor = (level: number) => {
    const colors = [
      'bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800',
      'bg-indigo-200 dark:bg-indigo-950/80',
      'bg-indigo-400 dark:bg-indigo-800',
      'bg-indigo-600 dark:bg-indigo-600',
      'bg-indigo-700 dark:bg-indigo-500',
    ];
    return colors[level] || colors[0];
  };

  const handleDayClick = (day: typeof heatmapData[0]) => {
    const daySessions = sessions.filter((s) => s.date === day.dateKey);
    setSelectedDate(day.date);
    setSelectedSessions(daySessions);
    setShowDetailsModal(true);
  };

  const totalMinutes = sessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  const totalHours = Math.floor(totalMinutes / 60);
  const avgMinutesPerDay = sessions.length > 0 ? Math.round(totalMinutes / sessions.length) : 0;
  const currentStreak = (() => {
    let streak = 0;
    const startToday = startOfDay(new Date());
    for (let i = 0; i <= 365; i++) {
      const checkDate = format(subDays(startToday, i), 'yyyy-MM-dd');
      if (sessions.some((s) => s.date === checkDate)) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }
    return streak;
  })();

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Study Tracker & Heatmap Analytics
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Track daily focus duration, study consistency, and view yearly heatmaps
        </p>
      </div>

      {/* Timer Section */}
      <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
        <CardHeader className="p-0 pb-4 border-b border-slate-100 dark:border-slate-800">
          <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl">
              <Clock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            Active Study Timer
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0 pt-5 sm:pt-6">
          <div className="flex flex-col items-center space-y-5 sm:space-y-6">
            <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full border-4 border-indigo-600 dark:border-indigo-500 bg-slate-50 dark:bg-slate-900/80 flex flex-col items-center justify-center shadow-xs">
              <span className="text-3xl sm:text-4xl font-mono font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                {formatTime(elapsedSeconds)}
              </span>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 font-semibold uppercase tracking-wider">
                {isRunning ? 'Session Active' : 'Ready to Focus'}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3 w-full">
              {!isRunning ? (
                <Button
                  onClick={handleStart}
                  size="lg"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs sm:text-sm px-5 sm:px-6 shadow-sm h-10 sm:h-11"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Start Timer
                </Button>
              ) : (
                <Button
                  onClick={handlePause}
                  size="lg"
                  className="bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl text-xs sm:text-sm px-5 sm:px-6 shadow-sm h-10 sm:h-11"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  Pause
                </Button>
              )}
              <Button
                onClick={handleStop}
                size="lg"
                variant="destructive"
                disabled={elapsedSeconds === 0}
                className="rounded-xl text-xs sm:text-sm px-5 sm:px-6 font-semibold shadow-sm h-10 sm:h-11"
              >
                <Square className="h-4 w-4 mr-2" />
                Stop & Save
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <Card className="card-corporate p-3 sm:p-4 bg-white dark:bg-[#111827]">
          <CardContent className="p-0 flex items-center gap-2.5 sm:gap-3">
            <div className="p-2 sm:p-2.5 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl shrink-0">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
                {totalHours}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                Total Hours
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="card-corporate p-3 sm:p-4 bg-white dark:bg-[#111827]">
          <CardContent className="p-0 flex items-center gap-2.5 sm:gap-3">
            <div className="p-2 sm:p-2.5 bg-blue-50 dark:bg-blue-950/60 rounded-xl shrink-0">
              <Target className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
                {sessions.length}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                Total Sessions
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="card-corporate p-3 sm:p-4 bg-white dark:bg-[#111827]">
          <CardContent className="p-0 flex items-center gap-2.5 sm:gap-3">
            <div className="p-2 sm:p-2.5 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl shrink-0">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
                {avgMinutesPerDay}m
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                Avg / Session
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="card-corporate p-3 sm:p-4 bg-white dark:bg-[#111827]">
          <CardContent className="p-0 flex items-center gap-2.5 sm:gap-3">
            <div className="p-2 sm:p-2.5 bg-amber-50 dark:bg-amber-950/60 rounded-xl shrink-0">
              <Award className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
                {currentStreak}d
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                Current Streak
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Yearly Heatmap */}
      <Card className="card-corporate p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl shrink-0">
              <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            Yearly Activity Matrix (365 Days)
          </CardTitle>
          <span className="sm:hidden text-[11px] text-slate-400 font-medium shrink-0">
            Swipe heatmap →
          </span>
        </CardHeader>
        <CardContent className="p-0 pt-2">
          <div className="overflow-x-auto pb-2 custom-scrollbar">
            <div className="flex gap-1 min-w-max">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-1">
                  {week.map((day) => (
                    <button
                      type="button"
                      key={day.dateKey}
                      onClick={() => handleDayClick(day)}
                      aria-label={`${format(day.date, 'MMM d, yyyy')}: ${day.minutes} mins`}
                      className={`w-3.5 h-3.5 sm:w-3 sm:h-3 rounded-xs ${getHeatmapColor(
                        day.level
                      )} hover:ring-1 hover:ring-indigo-500 transition-all cursor-pointer`}
                      title={`${format(day.date, 'MMM d, yyyy')}: ${day.minutes} mins`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span>Less</span>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((level) => (
                <div key={level} className={`w-3 h-3 rounded-xs ${getHeatmapColor(level)}`} />
              ))}
            </div>
            <span>More</span>
          </div>
        </CardContent>
      </Card>

      {/* Summary Charts */}
      <StudySummaryCharts sessions={sessions} />

      {/* Notes Modal */}
      <Dialog open={showNotesModal} onOpenChange={setShowNotesModal}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
              Log Session Notes (Encrypted)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-xs text-slate-500">
              Completed{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {Math.floor(elapsedSeconds / 60)} minutes
              </strong>{' '}
              of study. Add optional notes below:
            </p>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Topics covered, chapters read..."
              rows={3}
              maxLength={2000}
              className="rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-base sm:text-sm"
            />
          </div>
          <DialogFooter className="pt-2">
            <Button
              onClick={handleSaveSession}
              className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold"
            >
              Save Session Log
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
              {selectedDate && format(selectedDate, 'EEEE, MMMM d, yyyy')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2 max-h-60 overflow-y-auto">
            {selectedSessions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No study sessions recorded for this day.
              </p>
            ) : (
              selectedSessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1"
                >
                  <div className="flex justify-between text-xs font-bold text-slate-900 dark:text-slate-100">
                    <span>Focus Duration</span>
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {s.duration_minutes} mins
                    </span>
                  </div>
                  {s.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                      {s.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default YearlyTracker;
