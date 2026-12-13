import React from 'react';
import {
  TrendingUp,
  CalendarDays,
  Calculator,
  Timer,
  Target,
  BookOpen,
  Wallet,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { isSafeAvatarUrl } from '@/lib/validation';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  profile: { full_name?: string | null; major?: string | null; avatar_url?: string | null } | null;
  userEmail: string;
  onSignOut: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobile?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  profile,
  userEmail,
  onSignOut,
  isCollapsed,
  onToggleCollapse,
  isMobile = false,
  onMobileClose,
}) => {
  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const navGroups = [
    {
      title: 'DASHBOARD',
      items: [{ id: 'overview', label: 'Overview', icon: TrendingUp }],
    },
    {
      title: 'ACADEMICS',
      items: [
        { id: 'tracker', label: 'Study Tracker', icon: CalendarDays },
        { id: 'cgpa', label: 'CGPA & Targets', icon: Calculator },
        { id: 'courses', label: 'Course Manager', icon: BookOpen },
      ],
    },
    {
      title: 'PRODUCTIVITY',
      items: [
        { id: 'pomodoro', label: 'Focus Timer', icon: Timer },
        { id: 'tasks', label: 'Task Board', icon: Target },
      ],
    },
    {
      title: 'CAMPUS LIFE',
      items: [
        { id: 'budget', label: 'Budget & Finance', icon: Wallet },
        { id: 'community', label: 'Campus Chat', icon: Users },
        { id: 'profile', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const safeAvatar = isSafeAvatarUrl(profile?.avatar_url) ? profile?.avatar_url : undefined;

  return (
    <aside
      className={`${
        isMobile
          ? 'w-full h-full bg-white dark:bg-[#0b0f19] flex flex-col relative'
          : `fixed left-0 top-0 bottom-0 z-50 bg-white dark:bg-[#0b0f19] border-r border-slate-200 dark:border-slate-800/80 transition-all duration-300 flex flex-col ${
              isCollapsed ? 'w-16' : 'w-64'
            }`
      }`}
    >
      {/* Desktop Floating Collapse Toggle Pill on Border */}
      {!isMobile && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="absolute -right-3 top-5 z-50 h-6 w-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-transform hover:scale-110"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {/* Brand Header */}
      <div
        className={`h-16 shrink-0 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 ${
          isCollapsed && !isMobile ? 'justify-center px-0' : 'px-4'
        }`}
      >
        <div
          onClick={() => {
            onTabChange('overview');
            if (isMobile && onMobileClose) onMobileClose();
          }}
          className="flex items-center gap-3 cursor-pointer group flex-1 min-w-0"
        >
          <div className="relative h-9 w-9 rounded-xl bg-white ring-1 ring-slate-200/80 dark:ring-slate-700/80 overflow-hidden shadow-xs shrink-0">
            <img
              src="/campus-nexus-logo.png"
              alt="Campus Nexus Logo"
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          {(!isCollapsed || isMobile) && (
            <div className="flex flex-col truncate">
              <span className="font-bold text-base text-slate-900 dark:text-white tracking-tight truncate">
                Campus Nexus
              </span>
              <span className="text-[10px] uppercase font-semibold text-indigo-600 dark:text-indigo-400 tracking-wider">
                Student OS
              </span>
            </div>
          )}
        </div>

        {/* Mobile Close Button */}
        {isMobile && onMobileClose && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onMobileClose}
            aria-label="Close Menu"
            className="h-9 w-9 p-0 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg shrink-0 ml-2"
            title="Close Menu"
          >
            <X className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Navigation Items */}
      <div className="flex-1 min-h-0 p-2 space-y-5 overflow-y-auto custom-scrollbar">
        {navGroups.map((group, groupIdx) => (
          <div key={groupIdx} className="space-y-1">
            {(!isCollapsed || isMobile) && (
              <span className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase block">
                {group.title}
              </span>
            )}

            <div className="space-y-1 mt-1">
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onTabChange(item.id);
                      if (isMobile && onMobileClose) onMobileClose();
                    }}
                    className={`w-full flex items-center py-2.5 min-h-[42px] rounded-xl font-medium text-xs transition-all relative group ${
                      isCollapsed && !isMobile ? 'justify-center px-0' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                    title={isCollapsed && !isMobile ? item.label : undefined}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isActive
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                      }`}
                    />

                    {(!isCollapsed || isMobile) && (
                      <span className="flex-1 text-left truncate">{item.label}</span>
                    )}

                    {isActive && (
                      <div className="absolute left-0 top-2 bottom-2 w-1 bg-indigo-600 dark:bg-indigo-400 rounded-r-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom User Card */}
      <div
        className={`shrink-0 p-2.5 pb-safe border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 ${
          isCollapsed && !isMobile ? 'flex justify-center' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <div
            className={`flex items-center gap-2.5 overflow-hidden ${
              isCollapsed && !isMobile ? 'justify-center w-full' : ''
            }`}
          >
            <Avatar className="h-8 w-8 ring-1 ring-slate-200 dark:ring-slate-700 shrink-0">
              <AvatarImage src={safeAvatar} className="object-cover" />
              <AvatarFallback className="bg-indigo-600 text-white text-xs font-bold">
                {profile?.full_name ? getInitials(profile.full_name) : getInitials(userEmail)}
              </AvatarFallback>
            </Avatar>

            {(!isCollapsed || isMobile) && (
              <div className="flex flex-col text-left truncate">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {profile?.full_name || userEmail.split('@')[0]}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {profile?.major || 'Student'}
                </span>
              </div>
            )}
          </div>

          {(!isCollapsed || isMobile) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onSignOut}
              aria-label="Sign Out"
              className="h-9 w-9 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg shrink-0"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
};
