import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://qcbspzocfjdtyimdmheq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFjYnNwem9jZmpkdHlpbWRtaGVxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTIyMTM0MzgsImV4cCI6MjA2Nzc4OTQzOH0.KkrdJqajIhdRBOvXrukZJ5jCo6vaZ4sFrbJY0R17igo";

if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  console.warn('Supabase environment variables are missing! Using fallback configuration. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your .env file.');
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: window ? localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
  }
});
