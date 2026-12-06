import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

/** True once the real project URL and key have been pasted into config.js */
export const isConfigured =
  !SUPABASE_URL.includes('YOUR-PROJECT-REF') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');

export const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

/** Throws a friendly error when the site has not been connected yet. */
export function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add your project URL and anon key in js/config.js.');
  }
  return supabase;
}
