import { supabase } from '@/integrations/supabase/client';

/**
 * Sends a lightweight query to Supabase to keep session active
 * and log database heartbeat.
 */
export const pingSupabase = async (): Promise<boolean> => {
  try {
    const lastPing = localStorage.getItem('supabase_last_ping');
    const now = Date.now();

    // Only send ping if last ping was more than 12 hours ago
    if (lastPing && now - parseInt(lastPing, 10) < 12 * 60 * 60 * 1000) {
      return true;
    }

    // Lightweight query
    const { error } = await supabase
      .from('community_messages')
      .select('id')
      .limit(1);

    if (!error) {
      localStorage.setItem('supabase_last_ping', now.toString());
      console.log('⚡ Supabase keep-alive heartbeat successful');
      return true;
    }
  } catch (err) {
    console.warn('Supabase ping check failed silently:', err);
  }
  return false;
};
