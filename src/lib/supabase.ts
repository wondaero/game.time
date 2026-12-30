import { createClient } from '@supabase/supabase-js';

const DEFAULT_URL = 'https://baipbgcwswnzbidhbmon.supabase.co';
// Supabase publishable key (client-safe; all writes are enforced by RLS & Postgres RPCs)
const DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_HiPnKpT9_xNQxPTYGcb4cA_O6Bv5iWP';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
