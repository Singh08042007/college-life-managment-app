import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { TrendingUp, Target, Timer, Wallet, Menu } from 'lucide-react';
import TaskManager from './TaskManager';
import ProfileManager from './ProfileManager';
import CourseManager from './CourseManager';
import BudgetManager from './BudgetManager';
import PomodoroTimer from './PomodoroTimer';
import YearlyTracker from './YearlyTracker';
import CGPACalculator from './CGPACalculator';
import Community from './Community';
import DashboardHeader from './dashboard/DashboardHeader';
import OverviewTab from './dashboard/OverviewTab';
import { Sidebar } from './dashboard/Sidebar';
import { CommandPalette } from './CommandPalette';
import { PWAInstallPrompt } from './PWAInstallPrompt';
import { clearEncryptionKeyCache } from '@/lib/crypto';
import { secureStorage } from '@/lib/secureStorage';
import { isSafeAvatarUrl } from '@/lib/validation';

interface DashboardProps {
  user: User;
  session: Session;
}

interface UserProfileSummary {
  id?: string;
  full_name?: string | null;
  major?: string | null;
  avatar_url?: string | null;
}

const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 60 minutes

const Dashboard = ({ user, session: _session }: DashboardProps) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState<UserProfileSummary | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    totalCourses: 0,
    upcomingDeadlines: 0,
    totalBudget: 0,
    totalExpenses: 0,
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

      setProfile(data);
    } catch {
      // Handled gracefully
    }
  }, [user.id]);

  const fetchStats = useCallback(async () => {
    try {
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      const todayStr = today.toISOString().split('T')[0];
      const nextWeekStr = nextWeek.toISOString().split('T')[0];

      const [
        { data: tasks },
        { data: courses },
        { data: upcomingTasks },
        { data: budgets },
        { data: expenses },
      ] = await Promise.all([
        supabase.from('tasks').select('status').eq('user_id', user.id),
        supabase.from('courses').select('id').eq('user_id', user.id),
        supabase
          .from('tasks')
          .select('due_date')
          .eq('user_id', user.id)
          .gte('due_date', todayStr)
          .lte('due_date', nextWeekStr),
        supabase.from('budgets').select('amount').eq('user_id', user.id),
        supabase.from('expenses').select('amount').eq('user_id', user.id),
      ]);

      setStats({
        totalTasks: tasks?.length || 0,
        completedTasks: tasks?.filter((task) => task.status === 'completed').length || 0,
        totalCourses: courses?.length || 0,
        upcomingDeadlines: upcomingTasks?.length || 0,
        totalBudget: budgets?.reduce((sum, b) => sum + Number(b.amount), 0) || 0,
        totalExpenses: expenses?.reduce((sum, e) => sum + Number(e.amount), 0) || 0,
      });
    } catch {
      // Handled gracefully
    }
  }, [user.id]);

  useEffect(() => {
    fetchProfile();
    fetchStats();
  }, [fetchProfile, fetchStats]);

  const performSignOut = useCallback(
    async (reason?: string) => {
      try {
        clearEncryptionKeyCache();
        await secureStorage.clearSensitiveStorage();
        queryClient.clear();
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_CACHE' });
        }
        const { error } = await supabase.auth.signOut();
        if (error) {
          toast.error('Error signing out');
        } else if (reason) {
          toast.info(reason);
        } else {
          toast.success('Signed out successfully');
        }
      } catch {
        toast.error('Error signing out');
      }
    },
    [queryClient]
  );

  const handleSignOut = useCallback(() => {
    void performSignOut();
  }, [performSignOut]);

  // Global keyboard shortcut for Command Palette (Cmd+K / Ctrl+K) and Escape drawer close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Lock body scroll while mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Idle session inactivity protection (60 minutes)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void performSignOut('Session locked due to inactivity');
      }, IDLE_TIMEOUT_MS);
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [performSignOut]);

  const safeProfile = useMemo(() => {
    if (!profile) return null;
    return {
      ...profile,
      avatar_url: isSafeAvatarUrl(profile.avatar_url) ? profile.avatar_url : '',
    };
  }, [profile]);

  const userName = safeProfile?.full_name || user.email?.split('@')[0] || 'User';

  const mobileNavItems = [
    { id: 'overview', label: 'Home', icon: TrendingUp },
    { id: 'tasks', label: 'Tasks', icon: Target },
    { id: 'pomodoro', label: 'Focus', icon: Timer },
    { id: 'budget', label: 'Budget', icon: Wallet },
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
      {/* Desktop & Tablet Left Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          profile={safeProfile}
          userEmail={user.email || ''}
          onSignOut={handleSignOut}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>

      {/* Main Content Body */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          sidebarCollapsed ? 'md:ml-16' : 'md:ml-64'
        }`}
      >
        <PWAInstallPrompt />

        <DashboardHeader
          profile={safeProfile}
          userEmail={user.email || ''}
          onSignOut={handleSignOut}
          mobileMenuOpen={mobileMenuOpen}
          onMobileMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        />

        <CommandPalette
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onSelectTab={setActiveTab}
          onSignOut={handleSignOut}
        />

        {/* Mobile Navigation Drawer Overlay */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex animate-fade-in">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-72 max-w-[85vw] h-[100dvh] bg-white dark:bg-[#0b0f19] shadow-2xl border-r border-slate-200 dark:border-slate-800/80">
              <Sidebar
                activeTab={activeTab}
                onTabChange={(tab) => {
                  setActiveTab(tab);
                  setMobileMenuOpen(false);
                }}
                profile={safeProfile}
                userEmail={user.email || ''}
                onSignOut={handleSignOut}
                isCollapsed={false}
                onToggleCollapse={() => setMobileMenuOpen(false)}
                isMobile={true}
                onMobileClose={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-24 md:pb-8">
          {activeTab === 'overview' && (
            <OverviewTab
              userId={user.id}
              userName={userName}
              stats={stats}
              onTabChange={setActiveTab}
            />
          )}
          {activeTab === 'tracker' && (
            <div className="max-w-5xl mx-auto">
              <YearlyTracker userId={user.id} />
            </div>
          )}
          {activeTab === 'cgpa' && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                  CGPA Calculator & Goal Simulator
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Calculate your predicted CGPA and simulate your graduation score target
                </p>
              </div>
              <CGPACalculator userId={user.id} />
            </div>
          )}
          {activeTab === 'pomodoro' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                  Pomodoro Focus Timer
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Use scientifically proven focus cycles to stay productive and prevent burnout
                </p>
              </div>
              <PomodoroTimer />
            </div>
          )}
          {activeTab === 'tasks' && <TaskManager userId={user.id} onStatsUpdate={fetchStats} />}
          {activeTab === 'courses' && <CourseManager userId={user.id} onStatsUpdate={fetchStats} />}
          {activeTab === 'budget' && <BudgetManager userId={user.id} onStatsUpdate={fetchStats} />}
          {activeTab === 'community' && (
            <div className="max-w-3xl mx-auto">
              <Community user={user} userName={userName} />
            </div>
          )}
          {activeTab === 'profile' && (
            <ProfileManager
              user={user}
              onProfileUpdate={fetchProfile}
              onSignOutAll={() => performSignOut('Signed out from all devices')}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0b0f19]/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-5 h-16 px-1">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[11px] leading-none">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                mobileMenuOpen || !mobileNavItems.some((i) => i.id === activeTab)
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Menu className="h-5 w-5" />
              <span className="text-[11px] leading-none">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};

export default Dashboard;
