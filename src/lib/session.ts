import { supabase } from "@/integrations/supabase/client";

/** UI routing only: the client refreshes its persisted session. Server functions and RLS still authenticate all data access. */
export async function restoredUser() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error; // A temporary refresh error is not proof that the user signed out.
  return data.session?.user ?? null;
}
