// Envia os e-mails da fila (email_outbox) pelo Resend.
// Chamada pelo pg_cron a cada 5 minutos, com o segredo x-cron-secret guardado no banco.
// Precisa do segredo RESEND_API_KEY (Edge Functions → Secrets); sem ele, não envia nada.
// Nunca registre conteúdo de mensagens nem links com token nos logs.
import { createClient } from "npm:@supabase/supabase-js@2";
import { NEEDS_REPLY_TO, render, type MailConfig } from "./templates.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const { data: authorized } = await db.rpc("cron_secret_ok", { p_secret: req.headers.get("x-cron-secret") ?? "" });
  if (authorized !== true) return json({ error: "unauthorized" }, 401);

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return json({ skipped: "RESEND_API_KEY ausente" });

  const { data: cfg, error: cfgError } = await db.rpc("mail_config");
  if (cfgError || !cfg) return json({ error: "config" }, 500);
  const config = cfg as MailConfig;

  const { data: rows, error } = await db.rpc("claim_outbox", { p_limit: 20 });
  if (error) return json({ error: "claim" }, 500);

  let sent = 0, failed = 0, held = 0;
  for (const row of rows ?? []) {
    if (NEEDS_REPLY_TO.has(row.template) && !config.reply_to) {
      await db.rpc("mark_outbox", { p_id: row.id, p_ok: false, p_error: "falta reply_to_email na config", p_retry: false });
      held++;
      continue;
    }
    try {
      const mail = render(row.template, row.payload ?? {}, config);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": String(row.dedupe_key ?? row.id).slice(0, 256),
        },
        body: JSON.stringify({
          from: config.email_from,
          to: [row.to_email],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          ...(config.reply_to ? { reply_to: config.reply_to } : {}),
        }),
      });
      if (res.ok) {
        await db.rpc("mark_outbox", { p_id: row.id, p_ok: true, p_error: null });
        sent++;
      } else {
        const detail = (await res.text()).slice(0, 300);
        await db.rpc("mark_outbox", { p_id: row.id, p_ok: false, p_error: `HTTP ${res.status}: ${detail}` });
        failed++;
      }
    } catch (e) {
      await db.rpc("mark_outbox", { p_id: row.id, p_ok: false, p_error: String(e).slice(0, 300) });
      failed++;
    }
    await sleep(600); // o plano grátis do Resend aceita poucas chamadas por segundo
  }
  return json({ sent, failed, held });
});
