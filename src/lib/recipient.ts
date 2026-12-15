import type { Recipient } from "./supabase";

/** "Ana" ou "Ana, aos cuidados de Maria". */
export function recipientLabel(r: Pick<Recipient, "full_name" | "care_of_name">) {
  return r.care_of_name ? `${r.full_name}, aos cuidados de ${r.care_of_name}` : r.full_name;
}
