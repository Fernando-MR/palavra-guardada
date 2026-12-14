import { createClient } from "@supabase/supabase-js";

// Endereço e chave PÚBLICA do projeto (podem ficar no navegador).
// Nunca coloque a service role key aqui nem em nenhum arquivo do site.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://efntgovdsqqxhomhckxr.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_QEfWRRxOWqO-aZQMt4wiMw_7JL0RsDF";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  checkin_interval_months: 3 | 6 | 12;
  terms_accepted_at: string | null;
};

export type Recipient = { id: string; full_name: string; email: string; phone: string };
export type Guardian = Recipient;

export type Message = {
  id: string;
  title: string;
  recipient_id: string;
  content_html: string;
  testament_note: string | null;
  updated_at: string;
};
