import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Focus,
  Settings,
  Volume2,
  VolumeX,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { pomodoroSettingsSchema, getFirstZodError } from '@/lib/validation';

interface PomodoroSettings {
  workTime: number;
  shortBreak: number;
  longBreak: number;
  longBreakInterval: number;
}

const PomodoroTimer = () => {
  const [settings, setSettings] = useState<PomodoroSettings>({
    workTime: 25,
    shortBreak: 5,
    longBreak: 15,
    longBreakInterval: 4,
  });
  const [draftSettings, setDraftSettings] = useState<PomodoroSettings>(settings);

  const [mode, setMode] = useState<'work' | 'shortBreak' | 'longBreak'>('work');
  const [timeLeft, setTimeLeft] = useState(settings.workTime * 60);
  const [isActive, setIsActive] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const getTotalTimeForMode = useCallback(
    (targetMode = mode, targetSettings = settings) => {
      switch (targetMode) {
        case 'work':
          return targetSettings.workTime * 60;
        case 'shortBreak':
          return targetSettings.shortBreak * 60;
        case 'longBreak':
          return targetSettings.longBreak * 60;
      }
    },
    [mode, settings]
  );

  const totalTime = getTotalTimeForMode();
  const progressPercent = totalTime > 0 ? ((totalTime - timeLeft) / totalTime) * 100 : 0;

  const playBeepSound = () => {
    try {
      const win = window as Window & { webkitAudioContext?: typeof AudioContext };
      const AudioCtx = window.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    } catch {
      // Audio context may be restricted
    }
  };

  const switchMode = useCallback(
    (newMode: 'work' | 'shortBreak' | 'longBreak', activeSettings = settings) => {
      setMode(newMode);
      setIsActive(false);
      let mins = activeSettings.workTime;
      if (newMode === 'shortBreak') mins = activeSettings.shortBreak;
      if (newMode === 'longBreak') mins = activeSettings.longBreak;
      setTimeLeft(mins * 60);
    },
    [settings]
  );

  const handleComplete = useCallback(() => {
    setIsActive(false);
    if (soundEnabled) {
      playBeepSound();
    }

    if (mode === 'work') {
      const completed = sessionsCompleted + 1;
      setSessionsCompleted(completed);
      if (completed % settings.longBreakInterval === 0) {
        switchMode('longBreak');
        toast.success(`Great focus! Take a ${settings.longBreak}-minute Long Break`);
      } else {
        switchMode('shortBreak');
        toast.success(`Session finished! Take a ${settings.shortBreak}-minute Short Break`);
      }
    } else {
      switchMode('work');
      toast.success('Break finished! Ready to focus again?');
    }
  }, [mode, sessionsCompleted, settings, soundEnabled, switchMode]);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((t) => t - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      handleComplete();
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isActive, timeLeft, handleComplete]);

  const toggleTimer = () => setIsActive((prev) => !prev);

  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft(getTotalTimeForMode());
  };

  const handleSaveSettings = () => {
    const parsed = pomodoroSettingsSchema.safeParse(draftSettings);
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    const validated: PomodoroSettings = {
      workTime: parsed.data.workTime,
      shortBreak: parsed.data.shortBreak,
      longBreak: parsed.data.longBreak,
      longBreakInterval: parsed.data.longBreakInterval,
    };
    setSettings(validated);
    setSettingsOpen(false);
    switchMode(mode, validated);
    toast.success('Timer durations updated');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm rounded-2xl overflow-hidden">
      <CardHeader className="p-4 sm:p-6 pb-2">
        <div className="flex justify-between items-center gap-2">
          <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Focus className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Pomodoro Focus Hub
          </CardTitle>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
              className="h-8 w-8 p-0 rounded-lg text-slate-500"
              title={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-indigo-500" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </Button>

            <Dialog
              open={settingsOpen}
              onOpenChange={(open) => {
                if (open) setDraftSettings(settings);
                setSettingsOpen(open);
              }}
            >
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Timer settings"
                  className="h-8 w-8 p-0 rounded-lg text-slate-500"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold">Timer Settings</DialogTitle>
                  <DialogDescription className="text-xs">
                    Customize duration intervals (1–120 minutes)
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3 pt-2">
                  <div>
                    <Label className="text-xs">Focus Duration (mins)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      value={draftSettings.workTime}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          workTime: Number(e.target.value),
                        })
                      }
                      className="rounded-xl h-9 text-base sm:text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Short Break (mins)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={60}
                      value={draftSettings.shortBreak}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          shortBreak: Number(e.target.value),
                        })
                      }
                      className="rounded-xl h-9 text-base sm:text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Long Break (mins)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={90}
                      value={draftSettings.longBreak}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          longBreak: Number(e.target.value),
                        })
                      }
                      className="rounded-xl h-9 text-base sm:text-xs mt-1"
                    />
                  </div>
                  <Button
                    onClick={handleSaveSettings}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-9 text-xs font-semibold"
                  >
                    Save Changes
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 text-center space-y-5 sm:space-y-6">
        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-3 w-full max-w-sm mx-auto gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/60">
          <button
            type="button"
            onClick={() => switchMode('work')}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-all truncate ${
              mode === 'work'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Focus className="h-3.5 w-3.5 inline mr-1" />
            <span className="sm:hidden">Focus</span>
            <span className="hidden sm:inline">Focus ({settings.workTime}m)</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('shortBreak')}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-all truncate ${
              mode === 'shortBreak'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Coffee className="h-3.5 w-3.5 inline mr-1" />
            <span className="sm:hidden">Short</span>
            <span className="hidden sm:inline">Short Break</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('longBreak')}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-all truncate ${
              mode === 'longBreak'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Coffee className="h-3.5 w-3.5 inline mr-1" />
            <span className="sm:hidden">Long</span>
            <span className="hidden sm:inline">Long Break</span>
          </button>
        </div>

        {/* Circular SVG Ring Countdown */}
        <div className="relative w-44 h-44 sm:w-48 sm:h-48 mx-auto flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="42"
              className="stroke-slate-200 dark:stroke-slate-800 fill-none"
              strokeWidth="6"
            />
            <circle
              cx="50"
              cy="50"
              r="42"
              className={`fill-none transition-all duration-500 ${
                mode === 'work'
                  ? 'stroke-indigo-600'
                  : mode === 'shortBreak'
                  ? 'stroke-emerald-500'
                  : 'stroke-blue-500'
              }`}
              strokeWidth="6"
              strokeDasharray={264}
              strokeDashoffset={264 - (264 * progressPercent) / 100}
              strokeLinecap="round"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 font-mono">
              {formatTime(timeLeft)}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {mode === 'work' ? 'Stay Focused' : 'Relax & Recharge'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap justify-center items-center gap-3">
          <Button
            onClick={toggleTimer}
            size="lg"
            className={`px-7 sm:px-8 h-11 sm:h-12 rounded-2xl font-bold shadow-md transition-all ${
              isActive
                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {isActive ? (
              <>
                <Pause className="h-5 w-5 mr-2 fill-current" /> Pause
              </>
            ) : (
              <>
                <Play className="h-5 w-5 mr-2 fill-current" /> Start Focus
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={resetTimer}
            aria-label="Reset Timer"
            className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            title="Reset Timer"
          >
            <RotateCcw className="h-5 w-5" />
          </Button>
        </div>

        <div className="pt-1 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Award className="h-4 w-4 text-indigo-500" />
          <span>
            Sessions completed today:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400">{sessionsCompleted}</strong>
          </span>
        </div>
      </CardContent>
    </Card>
  );
};

export default PomodoroTimer;
