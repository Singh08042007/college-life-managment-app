import React, { useState, useEffect } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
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

interface DashboardProps {
  user: User;
  session: Session;
}

const Dashboard = ({ user, session }: DashboardProps) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    totalCourses: 0,
    upcomingDeadlines: 0,
    totalBudget: 0,
    totalExpenses: 0
  });

  useEffect(() => {
    fetchProfile();
    fetchStats();
  }, [user.id]);

  // Global keyboard shortcut for Command Palette (Cmd + K or Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('status')
        .eq('user_id', user.id);

      const { data: courses } = await supabase
        .from('courses')
        .select('id')
        .eq('user_id', user.id);

      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      const { data: upcomingTasks } = await supabase
        .from('tasks')
        .select('due_date')
        .eq('user_id', user.id)
        .gte('due_date', today.toISOString().split('T')[0])
        .lte('due_date', nextWeek.toISOString().split('T')[0]);

      const { data: budgets } = await supabase
        .from('budgets')
        .select('amount')
        .eq('user_id', user.id);

      const { data: expenses } = await supabase
        .from('expenses')
        .select('amount')
        .eq('user_id', user.id);

      setStats({
        totalTasks: tasks?.length || 0,
        completedTasks: tasks?.filter(task => task.status === 'completed').length || 0,
        totalCourses: courses?.length || 0,
        upcomingDeadlines: upcomingTasks?.length || 0,
        totalBudget: budgets?.reduce((sum, b) => sum + Number(b.amount), 0) || 0,
        totalExpenses: expenses?.reduce((sum, e) => sum + Number(e.amount), 0) || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error('Error signing out');
      } else {
        toast.success('Signed out successfully');
      }
    } catch (error) {
      toast.error('Error signing out');
    }
  };

  const userName = profile?.full_name || user.email?.split('@')[0] || 'User';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
      
      {/* Desktop & Tablet Left Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          profile={profile}
          userEmail={user.email || ''}
          onSignOut={handleSignOut}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>

      {/* Main Content Body */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
        sidebarCollapsed ? 'md:ml-16' : 'md:ml-64'
      }`}>

        <PWAInstallPrompt />

        <DashboardHeader
          profile={profile}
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
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            {/* Drawer Container */}
            <div className="relative z-50 w-72 max-w-[85vw] h-full bg-white dark:bg-[#0b0f19] shadow-2xl border-r border-slate-200 dark:border-slate-800/80">
              <Sidebar
                activeTab={activeTab}
                onTabChange={(tab) => {
                  setActiveTab(tab);
                  setMobileMenuOpen(false);
                }}
                profile={profile}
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
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {activeTab === 'overview' && (
            <OverviewTab 
              userId={user.id}
              userName={userName}
              stats={stats}
              onTabChange={setActiveTab}
            />
          )}
          {activeTab === 'tracker' && (
            <div className="max-w-5xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-3xl font-extrabold bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">Yearly Study Heatmap</h2>
                <p className="text-sm text-slate-400">
                  Track your daily study progress and visualize your yearly achievements
                </p>
              </div>
              <YearlyTracker userId={user.id} />
            </div>
          )}
          {activeTab === 'cgpa' && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-3xl font-extrabold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">CGPA Calculator & Goal Simulator</h2>
                <p className="text-sm text-slate-400">
                  Calculate your predicted CGPA and simulate your graduation score target
                </p>
              </div>
              <CGPACalculator userId={user.id} />
            </div>
          )}
          {activeTab === 'pomodoro' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-3xl font-extrabold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">Pomodoro Focus Timer</h2>
                <p className="text-sm text-slate-400">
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
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-3xl font-extrabold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Campus Community Chat</h2>
                <p className="text-sm text-slate-400">
                  Connect and discuss with fellow students across campus
                </p>
              </div>
              <Community user={user} userName={userName} />
            </div>
          )}
          {activeTab === 'profile' && <ProfileManager user={user} onProfileUpdate={fetchProfile} />}
        </main>
      </div>

    </div>
  );
};

export default Dashboard;
