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

    // Safety timeout: Never keep user stuck on loading screen longer than 1.5s
    const safetyTimer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
      }
    }, 1500);

    // Send automated keep-alive ping silently
    pingSupabase().catch(() => {});

    // Set up auth state listener
    let subscription: any = null;
    try {
      const authListener = supabase.auth.onAuthStateChange(
        (event, currentSession) => {
          if (!mounted) return;
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          setLoading(false);
        }
      );
      subscription = authListener.data.subscription;
    } catch (err) {
      console.warn('Auth state change listener error:', err);
      if (mounted) setLoading(false);
    }

    // Check for existing session
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error getting session:', error);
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
      <div className="min-h-screen bg-slate-900 dark:bg-[#0b0f19] flex items-center justify-center">
        <div className="text-center space-y-3">
          <img src="/campus-nexus-logo.png" alt="Campus Nexus" className="h-12 w-12 rounded-xl mx-auto object-cover animate-pulse" />
          <p className="text-slate-300 dark:text-slate-400 text-xs font-semibold">Loading Campus Nexus...</p>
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
