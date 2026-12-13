import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Download, X } from 'lucide-react';
import { toast } from 'sonner';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PWAInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    if (window.matchMedia('(display-mode: standalone)').matches || nav.standalone) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
      toast.success('Campus Nexus installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      toast.info('To install on iOS: Tap Share → Add to Home Screen');
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setIsInstallable(false);
      toast.success('App installed to your home screen!');
    }
    setDeferredPrompt(null);
  };

  if (isInstalled || isDismissed || !isInstallable) {
    return null;
  }

  return (
    <div className="bg-indigo-50 dark:bg-indigo-950/60 border-b border-indigo-200/80 dark:border-indigo-800/60 text-slate-900 dark:text-white px-3 sm:px-4 py-2.5 transition-all animate-fade-in">
      <div className="max-w-7xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 font-medium min-w-0">
          <div className="h-7 w-7 rounded-lg bg-white ring-1 ring-slate-200/80 overflow-hidden shrink-0">
            <img src="/campus-nexus-logo.png" alt="Campus Nexus" className="h-full w-full object-cover" />
          </div>
          <div className="truncate">
            <span className="font-bold">Install Campus Nexus</span>
            <span className="hidden sm:inline text-slate-600 dark:text-indigo-200 ml-1.5">
              — Download app for fast offline access
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <Button
            size="sm"
            onClick={handleInstallClick}
            className="h-8 px-3 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install</span>
          </Button>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Dismiss banner"
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-indigo-300 dark:hover:text-white hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-lg transition-colors"
            title="Dismiss banner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
