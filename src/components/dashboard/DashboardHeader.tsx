import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Menu, X, Search, Command, Clock, CheckCircle2 } from 'lucide-react';
import ThemeSelector from '../ThemeSelector';

interface DashboardHeaderProps {
  profile: any;
  userEmail: string;
  onSignOut: () => void;
  mobileMenuOpen: boolean;
  onMobileMenuToggle: () => void;
  onOpenCommandPalette?: () => void;
}

const DashboardHeader = ({ 
  profile, 
  userEmail, 
  onSignOut, 
  mobileMenuOpen, 
  onMobileMenuToggle,
  onOpenCommandPalette
}: DashboardHeaderProps) => {
  const [timeString, setTimeString] = useState('');
  const [dateString, setDateString] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeString(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setDateString(now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <header className="h-16 bg-white dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800/80 sticky top-0 z-40 transition-colors duration-200">
      <div className="h-full px-4 sm:px-6 flex justify-between items-center">
        
        {/* Left: Mobile Menu Trigger + Clock */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onMobileMenuToggle}
            className="md:hidden h-9 w-9 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          {/* Mobile Brand Title */}
          <div className="flex md:hidden items-center gap-2">
            <img src="/campus-nexus-logo.png" alt="Campus Nexus" className="h-7 w-7 rounded-lg object-cover" />
            <span className="font-bold text-sm bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">
              Campus Nexus
            </span>
          </div>

          {/* Live Date / Time Clock */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs text-slate-600 dark:text-slate-300 font-medium">
            <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>{dateString}</span>
            <span className="text-slate-400 dark:text-slate-500">•</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{timeString}</span>
          </div>
        </div>

        {/* Center: Command Palette Trigger */}
        {onOpenCommandPalette && (
          <button
            onClick={onOpenCommandPalette}
            className="flex items-center gap-3 px-4 py-2 bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 transition-all shadow-xs w-64 md:w-80 justify-between group"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-indigo-500 group-hover:scale-110 transition-transform" />
              <span>Search commands, tasks, CGPA...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-500 dark:text-slate-400 shadow-2xs">
              <Command className="h-2.5 w-2.5" /> K
            </kbd>
          </button>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          {/* Active Status Badge */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Active Semester</span>
          </div>

          <ThemeSelector />

          {/* User Profile */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
            <Avatar className="h-9 w-9 ring-1 ring-slate-200 dark:ring-slate-700">
              <AvatarImage src={profile?.avatar_url} className="object-cover" />
              <AvatarFallback className="bg-indigo-600 text-white text-xs font-bold">
                {profile?.full_name ? getInitials(profile.full_name) : getInitials(userEmail)}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>

      </div>
    </header>
  );
};

export default DashboardHeader;
