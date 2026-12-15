import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { sanitizeMessageHtml } from "@/lib/validation";
import { PublicShell } from "@/components/PublicShell";
import { CvvNote } from "@/components/Layout";
import { Alert, Button, Card, Spinner } from "@/components/ui";

type Delivery = {
  nome: string | null;
  destinatario: string | null;
  aos_cuidados_de?: string | null;
  title: string;
  content_html: string;
  expires_at: string;
};

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

export default function Entrega() {
  const [params] = useSearchParams();
  const token = params.get("t") ?? "";
  const [data, setData] = useState<Delivery | null | undefined>(undefined);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.rpc("open_delivery", { p_token: token }).then(({ data, error }) => {
      if (!active) return;
      if (error) setError(true);
      else setData((data as Delivery | null) ?? null);
    });
    return () => {
      active = false;
    };
  }, [token]);

  function download(d: Delivery, html: string) {
    const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escape(d.title)}</title></head><body style="font-family:Georgia,serif;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.6;color:#4a2f3a"><p>Mensagem de ${escape(d.nome ?? "")} para ${escape(d.destinatario ?? "")}${d.aos_cuidados_de ? `, aos cuidados de ${escape(d.aos_cuidados_de)}` : ""}</p><h1>${escape(d.title)}</h1>${html}</body></html>`;
    const url = URL.createObjectURL(new Blob([doc], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mensagem-palavra-guardada.html";
    a.click();
    URL.revokeObjectURL(url);
  }

  let body;
  if (error) body = <Alert tone="warning">Não conseguimos abrir a mensagem agora. Tente de novo em alguns minutos.</Alert>;
  else if (data === undefined) body = <Spinner />;
  else if (data === null)
    body = <p>Este link não é mais válido. A mensagem pode ter passado do prazo de 90 dias.</p>;
  else {
    const html = sanitizeMessageHtml(data.content_html);
    body = (
      <>
        <p className="mb-2 text-ameixa/80">
          {data.nome} guardou estas palavras para {data.destinatario}
          {data.aos_cuidados_de ? `, entregues aos cuidados de ${data.aos_cuidados_de}` : ""}.
        </p>
        <h1 className="mb-6 text-3xl font-semibold">{data.title}</h1>
        <div className="editor-content mb-8" dangerouslySetInnerHTML={{ __html: html }} />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => download(data, html)}>Baixar mensagem</Button>
          <span className="text-sm text-ameixa/80">Disponível até {fmt(data.expires_at)}.</span>
        </div>
      </>
    );
  }

  return (
    <PublicShell>
      <Card>
        {body}
        <div className="mt-8">
          <CvvNote />
        </div>
      </Card>
      {data && (
        <Card className="mt-6">
          <p className="mb-3">
            Se um dia você também quiser deixar palavras para quem ama, pode guardar uma mensagem na Palavra Guardada.
          </p>
          <Link to="/" className="font-semibold text-terracota">
            Guardar uma mensagem
          </Link>
        </Card>
      )}
    </PublicShell>
  );
}

function escape(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
