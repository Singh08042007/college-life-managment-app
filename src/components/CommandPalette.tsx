import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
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
  PlusCircle, 
  Sun, 
  Moon, 
  LogOut,
  Sparkles
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tabId: string) => void;
  onSignOut: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTab,
  onSignOut,
}) => {
  const { theme, setTheme } = useTheme();

  const handleSelect = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <CommandDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <CommandInput
        placeholder="Type a command or search sections..."
        className="text-base sm:text-sm"
      />
      <CommandList className="max-h-[60dvh] sm:max-h-[350px] overflow-y-auto">
        <CommandEmpty>No results found.</CommandEmpty>
        
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('overview'))}>
            <TrendingUp className="mr-2 h-4 w-4 text-purple-500" />
            <span>Dashboard Overview</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('tracker'))}>
            <CalendarDays className="mr-2 h-4 w-4 text-emerald-500" />
            <span>Study Tracker & Heatmap</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('cgpa'))}>
            <Calculator className="mr-2 h-4 w-4 text-teal-500" />
            <span>CGPA Calculator & Target Simulator</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('pomodoro'))}>
            <Timer className="mr-2 h-4 w-4 text-pink-500" />
            <span>Pomodoro Focus Timer</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('tasks'))}>
            <Target className="mr-2 h-4 w-4 text-indigo-500" />
            <span>Task & Assignment Manager</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('courses'))}>
            <BookOpen className="mr-2 h-4 w-4 text-amber-500" />
            <span>Course Manager</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('budget'))}>
            <Wallet className="mr-2 h-4 w-4 text-emerald-600" />
            <span>Budget & Expense Tracker</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('community'))}>
            <Users className="mr-2 h-4 w-4 text-blue-500" />
            <span>Campus Community Chat</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('profile'))}>
            <Settings className="mr-2 h-4 w-4 text-gray-500" />
            <span>Student Profile Settings</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Quick Actions">
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('tasks'))}>
            <PlusCircle className="mr-2 h-4 w-4 text-purple-600" />
            <span>Create New Task</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('budget'))}>
            <PlusCircle className="mr-2 h-4 w-4 text-emerald-600" />
            <span>Add New Expense</span>
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(() => onSelectTab('pomodoro'))}>
            <Sparkles className="mr-2 h-4 w-4 text-pink-500" />
            <span>Start 25m Focus Timer</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Preferences & System">
          <CommandItem onSelect={() => handleSelect(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}>
            {theme === 'dark' ? (
              <>
                <Sun className="mr-2 h-4 w-4 text-amber-400" />
                <span>Switch to Light Theme</span>
              </>
            ) : (
              <>
                <Moon className="mr-2 h-4 w-4 text-indigo-400" />
                <span>Switch to Dark Theme</span>
              </>
            )}
          </CommandItem>
          <CommandItem onSelect={() => handleSelect(onSignOut)}>
            <LogOut className="mr-2 h-4 w-4 text-red-500" />
            <span>Sign Out</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};
