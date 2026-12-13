import React, { useState, useEffect } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import AuthPage from '@/components/AuthPage';
import Dashboard from '@/components/Dashboard';
import { pingSupabase } from '@/lib/pingSupabase';

const Index: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const safetyTimer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
      }
    }, 1500);

    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const authListener = supabase.auth.onAuthStateChange(
        (_event, currentSession) => {
          if (!mounted) return;
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          setLoading(false);
          if (currentSession) {
            pingSupabase().catch(() => {});
          }
        }
      );
      subscription = authListener.data.subscription;
    } catch {
      if (mounted) setLoading(false);
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setLoading(false);
        if (data.session) {
          pingSupabase().catch(() => {});
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center px-4 transition-colors duration-200">
        <div className="text-center space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/80 p-1 mx-auto overflow-hidden animate-pulse">
            <img
              src="/campus-nexus-logo.png"
              alt="Campus Nexus"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-xs font-semibold">
            Loading Campus Nexus...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !session) {
    return <AuthPage />;
  }

  return <Dashboard user={user} session={session} />;
};

export default Index;
