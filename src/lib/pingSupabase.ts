import { supabase } from '@/integrations/supabase/client';
import { secureStorage } from '@/lib/secureStorage';

const PING_INTERVAL_MS = 12 * 60 * 60 * 1000;

/**
 * Sends a lightweight authenticated query to Supabase to keep the project active.
 */
export const pingSupabase = async (): Promise<boolean> => {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      return false;
    }

    const lastPing = await secureStorage.getItem('supabase_last_ping');
    const now = Date.now();

    if (lastPing && now - parseInt(lastPing, 10) < PING_INTERVAL_MS) {
      return true;
    }

    const { error } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (!error) {
      await secureStorage.setItem('supabase_last_ping', now.toString());
      return true;
    }
  } catch {
    // Silent failure for background heartbeat
  }
  return false;
};
