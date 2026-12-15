import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ButtonLink, Card, Spinner } from "@/components/ui";
import { CvvNote } from "@/components/Layout";
import { supabase, type Guardian, type Message, type Recipient } from "@/lib/supabase";
import { recipientLabel } from "@/lib/recipient";
import { MAX_MESSAGES } from "@/lib/validation";

type Row = Pick<Message, "id" | "title" | "recipient_id" | "updated_at">;

export default function Painel() {
  const [messages, setMessages] = useState<Row[] | null>(null);
  const [recipients, setRecipients] = useState<Record<string, Recipient>>({});
  const [guardian, setGuardian] = useState<Guardian | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [m, r, g] = await Promise.all([
        supabase.from("messages").select("id, title, recipient_id, updated_at").order("updated_at", { ascending: false }),
        supabase.from("recipients").select("id, full_name, email, phone, care_of_name"),
        supabase.from("guardians").select("id, full_name, email, phone").maybeSingle(),
      ]);
      if (m.error || r.error || g.error) {
        setError("Não conseguimos carregar seus dados. Atualize a página.");
        return;
      }
      setMessages(m.data as Row[]);
      setRecipients(Object.fromEntries((r.data as Recipient[]).map((x) => [x.id, x])));
      setGuardian(g.data as Guardian | null);
    })();
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!messages) return <Spinner />;
  const atLimit = messages.length >= MAX_MESSAGES;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-semibold">Suas palavras guardadas</h1>

      <section className="flex flex-col gap-4">
        {messages.length === 0 ? (
          <Card>
            <p>Você ainda não guardou nenhuma palavra.</p>
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {messages.map((m) => (
              <li key={m.id}>
                <Link to={`/mensagem/${m.id}`} className="block rounded-2xl border border-borda bg-white/70 p-5 hover:border-terracota">
                  <p className="font-display text-xl font-semibold">{m.title}</p>
                  <p className="text-sm text-ameixa/75">
                    Para {recipients[m.recipient_id] ? recipientLabel(recipients[m.recipient_id]) : "—"} · última edição{" "}
                    {new Date(m.updated_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col items-start gap-2">
          {atLimit ? (
            <>
              <button disabled className="inline-flex min-h-11 cursor-not-allowed items-center rounded-xl bg-terracota px-5 py-2.5 font-semibold text-white opacity-50">
                Guardar uma palavra
              </button>
              <p className="text-sm">Você atingiu o limite de 3 mensagens do beta.</p>
            </>
          ) : (
            <ButtonLink to="/mensagem/nova">Guardar uma palavra</ButtonLink>
          )}
        </div>
      </section>

      <Card className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Seu Guardião</h2>
        {guardian ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{guardian.full_name}</p>
            <ButtonLink to="/guardiao" variant="secondary">Editar</ButtonLink>
          </div>
        ) : (
          <div>
            <ButtonLink to="/guardiao" variant="secondary">Escolher um Guardião</ButtonLink>
          </div>
        )}
        <p className="text-sm text-ameixa/80">
          O Guardião é quem vai confirmar a sua partida. Ele nunca lê suas mensagens e não será avisado agora: só
          entraremos em contato se for necessário.
        </p>
      </Card>

      <CvvNote />
    </div>
  );
}
