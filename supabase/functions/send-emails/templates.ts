// Modelos dos e-mails do fluxo, com os textos combinados com o Fernando.
// Sem dependências, para poder ser testado fora do Deno.

export type MailConfig = { site_url: string; email_from: string; reply_to: string | null };
export type Rendered = { subject: string; html: string; text: string };

const CVV = "Precisa conversar com alguém? CVV: 188 (24 h, gratuito).";

export function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function firstName(full: unknown): string {
  const s = String(full ?? "").trim();
  return s.split(/\s+/)[0] || s;
}

export function formatDate(iso: unknown): string {
  const d = new Date(String(iso));
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo",
  }).format(d);
}

type Block =
  | { p: string }
  | { button: string; href: string }
  | { buttons: { label: string; href: string }[] }
  | { invite: string; label: string; href: string };

function layout(blocks: Block[], site: string): { html: string; text: string } {
  const htmlParts: string[] = [];
  const textParts: string[] = [];
  const btn = (label: string, href: string) =>
    `<a href="${escapeHtml(href)}" style="display:inline-block;background:#b5573f;color:#fff7ee;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;margin:4px 8px 4px 0">${escapeHtml(label)}</a>`;
  for (const b of blocks) {
    if ("p" in b) {
      htmlParts.push(`<p style="margin:0 0 16px">${b.p}</p>`);
      textParts.push(b.p.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
    } else if ("button" in b) {
      htmlParts.push(`<p style="margin:0 0 16px">${btn(b.button, b.href)}</p>`);
      textParts.push(`${b.button}: ${b.href}`);
    } else if ("invite" in b) {
      htmlParts.push(
        `<div style="margin:32px 0 0;padding-top:20px;border-top:1px solid #ead9cc;font-size:14px;color:#6b4f5a"><p style="margin:0 0 8px">${b.invite}</p><p style="margin:0"><a href="${escapeHtml(b.href)}" style="color:#b5573f;font-weight:600">${escapeHtml(b.label)}</a></p></div>`,
      );
      textParts.push(`${b.invite}\n${b.label}: ${b.href}`);
    } else {
      htmlParts.push(`<p style="margin:0 0 16px">${b.buttons.map((x) => btn(x.label, x.href)).join("")}</p>`);
      for (const x of b.buttons) textParts.push(`${x.label}: ${x.href}`);
    }
  }
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#fff7ee;font-family:Arial,Helvetica,sans-serif;color:#4a2f3a;font-size:16px;line-height:1.5"><div style="max-width:560px;margin:0 auto;padding:32px 24px"><table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td style="vertical-align:middle;padding-right:10px"><img src="${escapeHtml(site)}/logo-email.png" width="40" height="40" alt="" style="display:block;border:0"></td><td style="vertical-align:middle;font-family:Georgia,serif;font-size:20px;color:#4a2f3a">Palavra Guardada</td></tr></table>${htmlParts.join("")}</div></body></html>`;
  return { html, text: textParts.join("\n\n") };
}

export function render(template: string, payload: Record<string, unknown>, cfg: MailConfig): Rendered {
  const site = cfg.site_url.replace(/\/$/, "");
  const token = encodeURIComponent(String(payload.token ?? ""));
  const acao = (r?: string) => `${site}/acao?t=${token}${r ? `&r=${r}` : ""}`;
  const nome = escapeHtml(payload.nome);
  const primeiro = escapeHtml(firstName(payload.nome));
  const suporte = escapeHtml(cfg.reply_to ?? "");
  const L = (blocks: Block[]) => layout(blocks, site);
  // Convite discreto, só nos e-mails de entrega e de encerramento.
  const convite: Block = {
    invite: "Se um dia você também quiser deixar palavras para quem ama, pode guardar uma mensagem na Palavra Guardada.",
    label: "Guardar uma mensagem",
    href: `${site}/`,
  };

  switch (template) {
    case "checkin":
      return {
        subject: `${firstName(payload.nome)}, está tudo bem? Suas palavras seguem guardadas`,
        ...L([
          { p: "Passando para saber como você está. Basta um clique:" },
          { button: "Estou bem", href: acao() },
          { p: "Aproveite para conferir se os contatos do seu Guardião e dos destinatários continuam certos." },
          { p: CVV },
        ]),
      };
    case "checkin_reminder":
      return {
        subject: "Ainda não tivemos notícias suas",
        ...L([
          { p: `Olá, ${primeiro}. Basta um clique para confirmar que está tudo bem:` },
          { button: "Estou bem", href: acao() },
          { p: "Se não conseguir responder agora, tudo bem. Tentaremos de novo em alguns dias." },
        ]),
      };
    case "client_verification":
      return {
        subject: "Estamos tentando falar com você",
        ...L([
          { p: `Olá, ${primeiro}. Não conseguimos contato nos últimos meses e queremos ter certeza de que está tudo bem:` },
          { button: "Estou bem", href: acao() },
          { p: "Nada será entregue só por falta de resposta." },
        ]),
      };
    case "guardian_verification":
      return {
        subject: `Confirmando como ${String(payload.nome ?? "")} está`,
        ...L([
          { p: `Olá, ${escapeHtml(payload.guardiao)}. Aqui é a Palavra Guardada. ${nome} é nosso cliente e indicou você como contato de confiança para confirmar como ele(a) está, se um dia for necessário. Estamos tentando confirmar agora. Pode nos ajudar?` },
          { buttons: [
            { label: "Está bem", href: acao("ok") },
            { label: "Faleceu", href: acao("deceased") },
            { label: "Não sei", href: acao("unknown") },
          ] },
          { p: `Se você não conhece ${nome}, ignore este e-mail.` },
        ]),
      };
    case "certificate_request":
      return {
        subject: "Sentimos muito",
        ...L([
          { p: `Sentimos muito pela sua perda. A sua ajuda é muito importante para que possamos cumprir o que ${nome} nos confiou.` },
          { p: "Para seguir, precisamos da certidão de óbito. Nesta fase de testes, basta responder este e-mail com o arquivo. Sem ela, não conseguimos continuar e nada será entregue. Validamos em até 3 dias úteis." },
          { p: `Em caso de dúvidas, entre em contato: ${suporte}.` },
          { p: "Se precisar conversar com alguém, o CVV atende 24 h pelo 188." },
        ]),
      };
    case "safety_notice":
      return {
        subject: `Aviso importante sobre ${String(payload.nome ?? "")}`,
        ...L([
          { p: `Recebemos a confirmação do falecimento de ${nome}. As mensagens serão entregues em ${escapeHtml(formatDate(payload.data))}.` },
          { p: `<strong>Se há um engano e você é ${nome}, clique agora:</strong>` },
          { button: "Estou vivo", href: acao() },
          { p: "Isso cancela o processo na hora." },
        ]),
      };
    case "delivery": {
      const careOf = payload.aos_cuidados_de ? String(payload.aos_cuidados_de) : "";
      if (careOf) {
        const dest = String(payload.destinatario ?? "");
        return {
          subject: `${String(payload.nome ?? "")} deixou uma mensagem para ${dest}`,
          ...L([
            { p: `Olá, ${escapeHtml(careOf)}. ${nome} guardou palavras para ${escapeHtml(dest)} na Palavra Guardada e pediu que elas chegassem por você, que vai recebê-las aos seus cuidados. Sentimos muito pelo momento.` },
            { p: `A mensagem é para ${escapeHtml(dest)}. Você pode abri-la e decidir a melhor hora e forma de entregar.` },
            { button: "Abrir mensagem", href: `${site}/entrega?t=${token}` },
            { p: "Este link é pessoal, por segurança não o encaminhe. A mensagem fica disponível por 90 dias, e você pode baixá-la." },
            { p: "Se precisar conversar com alguém, o CVV atende 24 h pelo 188." },
            convite,
          ]),
        };
      }
      return {
        subject: `${String(payload.nome ?? "")} deixou uma mensagem para você`,
        ...L([
          { p: `Olá, ${escapeHtml(payload.destinatario)}. ${nome} guardou palavras para você na Palavra Guardada e pediu que chegassem às suas mãos. Sentimos muito pelo momento.` },
          { button: "Abrir mensagem", href: `${site}/entrega?t=${token}` },
          { p: "Este link é pessoal, por segurança não o encaminhe. A mensagem fica disponível por 90 dias, e você pode baixá-la." },
          { p: "Se precisar conversar com alguém, o CVV atende 24 h pelo 188." },
          convite,
        ]),
      };
    }
    case "guardian_done":
      return {
        subject: "Mensagem entregue",
        ...L([
          { p: `As palavras que ${nome} guardou foram entregues. Obrigado por ter ajudado: você foi muito importante neste processo.` },
          convite,
        ]),
      };
    default:
      throw new Error(`modelo desconhecido: ${template}`);
  }
}

export const NEEDS_REPLY_TO = new Set(["certificate_request"]);
