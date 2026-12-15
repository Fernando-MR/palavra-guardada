import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { PublicShell } from "@/components/PublicShell";
import { CvvNote } from "@/components/Layout";
import { Alert, Button, Card, Spinner } from "@/components/ui";

type Info =
  | { valid: false }
  | { valid: true; purpose: "life_signal" | "guardian_answer"; subject: "client" | "guardian" | null; nome: string | null };

type Choice = "ok" | "deceased" | "unknown";

const INVALID = "Este link não é mais válido. Ele pode ter expirado ou já ter sido usado.";

export default function Acao() {
  const [params] = useSearchParams();
  const token = params.get("t") ?? "";
  const initial = params.get("r");
  const [info, setInfo] = useState<Info | null>(null);
  const [choice, setChoice] = useState<Choice | null>(
    initial === "ok" || initial === "deceased" || initial === "unknown" ? initial : null,
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.rpc("action_token_info", { p_token: token }).then(({ data, error }) => {
      if (!active) return;
      if (error) setError("Não conseguimos abrir este link agora. Tente de novo em alguns minutos.");
      else setInfo((data as Info) ?? { valid: false });
    });
    return () => {
      active = false;
    };
  }, [token]);

  async function confirm(value: string) {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc("use_action_token", { p_token: token, p_choice: value });
    setBusy(false);
    if (error) {
      setError("Não conseguimos registrar sua resposta. Tente de novo em alguns minutos.");
      return;
    }
    setResult((data as { result: string } | null)?.result ?? "invalid");
  }

  const nome = info && info.valid ? info.nome ?? "a pessoa" : "";
  const primeiro = nome.split(/\s+/)[0];

  let body;
  if (error) body = <Alert tone="warning">{error}</Alert>;
  else if (!info) body = <Spinner />;
  else if (result) body = <ResultMessage result={result} nome={nome} />;
  else if (!info.valid) body = <p>{INVALID}</p>;
  else if (info.purpose === "life_signal")
    body = (
      <>
        <h1 className="mb-3 text-3xl font-semibold">
          {info.subject === "guardian" ? `Confirmar que ${nome} está bem` : `Olá, ${primeiro}.`}
        </h1>
        <p className="mb-6">
          {info.subject === "guardian"
            ? `Use este botão só se ${nome} estiver vivo(a) e bem. Isso cancela o processo na hora.`
            : "Confirme que está tudo bem com você. Isso cancela qualquer processo em andamento."}
        </p>
        <Button onClick={() => confirm("alive")} disabled={busy}>
          {busy ? "Registrando..." : info.subject === "guardian" ? `Confirmar que ${primeiro} está bem` : "Confirmar que estou bem"}
        </Button>
      </>
    );
  else
    body = (
      <>
        <h1 className="mb-3 text-3xl font-semibold">Como {nome} está?</h1>
        <p className="mb-6">
          Aqui é a Palavra Guardada. {nome} indicou você como contato de confiança. Escolha a resposta e confirme.
        </p>
        <fieldset className="mb-6 space-y-3">
          <legend className="sr-only">Sua resposta</legend>
          {(
            [
              ["ok", "Está bem"],
              ["deceased", "Faleceu"],
              ["unknown", "Não sei"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-ameixa/20 bg-white px-4 py-2">
              <input
                type="radio"
                name="resposta"
                value={value}
                checked={choice === value}
                onChange={() => setChoice(value)}
                className="h-5 w-5 accent-terracota"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <Button onClick={() => choice && confirm(choice)} disabled={busy || !choice}>
          {busy ? "Registrando..." : "Confirmar resposta"}
        </Button>
        <p className="mt-4 text-sm text-ameixa/80">Se você não conhece {nome}, pode fechar esta página.</p>
      </>
    );

  return (
    <PublicShell>
      <Card>
        {body}
        <div className="mt-8">
          <CvvNote />
        </div>
      </Card>
    </PublicShell>
  );
}

function ResultMessage({ result, nome }: { result: string; nome: string }) {
  switch (result) {
    case "alive":
      return <p className="text-lg">Obrigado! Registramos que está tudo bem. Qualquer processo em andamento foi cancelado.</p>;
    case "ok":
      return <p className="text-lg">Obrigado. Registramos que {nome} está bem.</p>;
    case "deceased":
      return (
        <p className="text-lg">
          Sentimos muito pela sua perda. Enviamos um e-mail para você com o próximo passo.
        </p>
      );
    case "unknown":
      return <p className="text-lg">Obrigado por responder. Vamos continuar tentando falar com {nome}.</p>;
    case "too_late":
      return <p className="text-lg">As mensagens já foram entregues, e não é mais possível cancelar o processo.</p>;
    default:
      return <p>{INVALID}</p>;
  }
}
