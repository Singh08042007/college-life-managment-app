import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Coffee, 
  Focus,
  Settings,
  Volume2,
  VolumeX,
  Sparkles,
  Award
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
    longBreakInterval: 4
  });

  const [mode, setMode] = useState<'work' | 'shortBreak' | 'longBreak'>('work');
  const [timeLeft, setTimeLeft] = useState(settings.workTime * 60);
  const [isActive, setIsActive] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const getTotalTimeForMode = () => {
    switch (mode) {
      case 'work': return settings.workTime * 60;
      case 'shortBreak': return settings.shortBreak * 60;
      case 'longBreak': return settings.longBreak * 60;
    }
  };

  const totalTime = getTotalTimeForMode();
  const progressPercent = ((totalTime - timeLeft) / totalTime) * 100;

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(t => t - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      handleComplete();
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isActive, timeLeft]);

  const handleComplete = () => {
    setIsActive(false);
    if (soundEnabled) {
      playBeepSound();
    }

    if (mode === 'work') {
      const completed = sessionsCompleted + 1;
      setSessionsCompleted(completed);
      if (completed % settings.longBreakInterval === 0) {
        switchMode('longBreak');
        toast.success(`Great focus! Take a ${settings.longBreak}-minute Long Break ☕`);
      } else {
        switchMode('shortBreak');
        toast.success(`Session finished! Take a ${settings.shortBreak}-minute Short Break 🧘`);
      }
    } else {
      switchMode('work');
      toast.success('Break finished! Ready to focus again? 🚀');
    }
  };

  const playBeepSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5 note
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    } catch (e) {
      // Audio context might be restricted
    }
  };

  const switchMode = (newMode: 'work' | 'shortBreak' | 'longBreak') => {
    setMode(newMode);
    setIsActive(false);
    let mins = settings.workTime;
    if (newMode === 'shortBreak') mins = settings.shortBreak;
    if (newMode === 'longBreak') mins = settings.longBreak;
    setTimeLeft(mins * 60);
  };

  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft(getTotalTimeForMode());
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl shadow-lg rounded-2xl overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Focus className="h-5 w-5 text-purple-600" />
            Pomodoro Focus Hub
          </CardTitle>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="h-8 w-8 p-0 rounded-lg text-slate-500"
              title={soundEnabled ? "Mute alert sound" : "Enable alert sound"}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-purple-500" /> : <VolumeX className="h-4 w-4" />}
            </Button>

            <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg text-slate-500">
                  <Settings className="h-4 w-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold">Timer Settings</DialogTitle>
                  <DialogDescription>Customize duration intervals (minutes)</DialogDescription>
                </DialogHeader>
                <div className="space-y-3 pt-2">
                  <div>
                    <Label className="text-xs">Focus Duration (mins)</Label>
                    <Input
                      type="number"
                      value={settings.workTime}
                      onChange={(e) => setSettings({ ...settings, workTime: Number(e.target.value) || 25 })}
                      className="rounded-xl h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Short Break (mins)</Label>
                    <Input
                      type="number"
                      value={settings.shortBreak}
                      onChange={(e) => setSettings({ ...settings, shortBreak: Number(e.target.value) || 5 })}
                      className="rounded-xl h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Long Break (mins)</Label>
                    <Input
                      type="number"
                      value={settings.longBreak}
                      onChange={(e) => setSettings({ ...settings, longBreak: Number(e.target.value) || 15 })}
                      className="rounded-xl h-8 text-xs"
                    />
                  </div>
                  <Button 
                    onClick={() => {
                      setSettingsOpen(false);
                      switchMode(mode);
                    }} 
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl h-8 text-xs font-semibold"
                  >
                    Save Changes
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 text-center space-y-6">
        {/* Mode Selector Tabs */}
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/60">
          <button
            onClick={() => switchMode('work')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              mode === 'work' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Focus className="h-3.5 w-3.5 inline mr-1" /> Focus (25m)
          </button>
          <button
            onClick={() => switchMode('shortBreak')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              mode === 'shortBreak' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Coffee className="h-3.5 w-3.5 inline mr-1" /> Short Break
          </button>
          <button
            onClick={() => switchMode('longBreak')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              mode === 'longBreak' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Coffee className="h-3.5 w-3.5 inline mr-1" /> Long Break
          </button>
        </div>

        {/* Circular SVG Ring Countdown */}
        <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {/* Background Track */}
            <circle
              cx="50"
              cy="50"
              r="42"
              className="stroke-slate-200 dark:stroke-slate-800 fill-none"
              strokeWidth="6"
            />
            {/* Animated Progress Ring */}
            <circle
              cx="50"
              cy="50"
              r="42"
              className={`fill-none transition-all duration-500 ${
                mode === 'work' ? 'stroke-purple-600' : mode === 'shortBreak' ? 'stroke-emerald-500' : 'stroke-indigo-500'
              }`}
              strokeWidth="6"
              strokeDasharray={264}
              strokeDashoffset={264 - (264 * progressPercent) / 100}
              strokeLinecap="round"
            />
          </svg>

          {/* Center Display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1">
            <span className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 font-mono">
              {formatTime(timeLeft)}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {mode === 'work' ? 'Stay Focused' : 'Relax & Recharge'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex justify-center items-center gap-3">
          <Button
            onClick={toggleTimer}
            size="lg"
            className={`px-8 h-12 rounded-2xl font-bold shadow-lg transition-all ${
              isActive 
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20' 
                : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-purple-500/25'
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
            className="h-12 w-12 rounded-2xl border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            title="Reset Timer"
          >
            <RotateCcw className="h-5 w-5" />
          </Button>
        </div>

        {/* Focus Stats Badge */}
        <div className="pt-2 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Award className="h-4 w-4 text-purple-500" />
          <span>Sessions completed today: <strong className="text-purple-600 dark:text-purple-400">{sessionsCompleted}</strong></span>
        </div>
      </CardContent>
    </Card>
  );
};

export default PomodoroTimer;
