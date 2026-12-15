import { Link } from "react-router-dom";
import { Alert, Card } from "@/components/ui";
import { Footer, Logo } from "@/components/Layout";

const steps = [
  { title: "Escreva suas palavras guardadas", text: "Até 3 mensagens, você escolhe quem recebe." },
  {
    title: "Escolha um Guardião",
    text: "O Guardião é quem vai confirmar a sua partida. Pode ser seu cônjuge ou outra pessoa de confiança.",
  },
  { title: "Cuidamos do resto", text: "Fazemos verificações ao longo do tempo. Nada é entregue sem confirmação." },
  {
    title: "Entregamos no momento certo",
    text: "Depois da confirmação e de um prazo de segurança, sua mensagem chega protegida a quem você ama.",
  },
];

const faq = [
  {
    q: "Quando a mensagem é entregue?",
    a: "Depois que o falecimento é confirmado por duas vias e validado, e de um prazo de segurança.",
  },
  {
    q: "E se eu estiver vivo e não responder?",
    a: "Nada é entregue só por falta de resposta. Procuramos você e seu Guardião antes de qualquer passo.",
  },
  {
    q: "Quem é o Guardião?",
    a: "A pessoa de confiança que você escolhe para confirmar o falecimento, como seu cônjuge. Ele nunca lê suas mensagens.",
  },
  {
    q: "É seguro?",
    a: "Usamos acesso restrito e boas práticas de segurança. Nesta fase de teste, não use informações sensíveis reais.",
  },
];

function EnvelopeIllustration() {
  return (
    <svg viewBox="0 0 240 180" className="mx-auto w-full max-w-xs" aria-hidden>
      <rect x="40" y="50" width="160" height="100" rx="10" fill="#FFF7EE" stroke="#4A2F3A" strokeWidth="1.5" />
      <path d="M40 58l80 56 80-56" fill="none" stroke="#4A2F3A" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="120" cy="118" r="12" fill="#F4B59A" stroke="#4A2F3A" strokeWidth="1.5" />
      <path d="M114 118c2-6 10-6 12 0-2 5-6 7-6 7s-4-2-6-7z" fill="#D98A8A" />
      <path d="M182 40c10-16 26-14 30-4-10 2-18 8-24 18" fill="#A9C2A4" stroke="#4A2F3A" strokeWidth="1.5" />
      <path d="M30 150c20-20 40-24 60-20" fill="none" stroke="#A9C2A4" strokeWidth="1.5" />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-5 py-4">
        <Logo />
        <Link to="/entrar" className="text-sm font-semibold underline-offset-4 hover:underline">
          Entrar
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-5 py-12 md:grid-cols-2 md:py-20">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl font-semibold sm:text-5xl">Entregamos sua mensagem por você.</h1>
            <p className="text-lg">Mensagens e instruções para quem fica, entregues depois da sua partida.</p>
            <div>
              <Link
                to="/entrar"
                className="inline-flex min-h-11 items-center rounded-xl bg-terracota px-6 py-3 font-semibold text-white no-underline hover:bg-terracota-escuro"
              >
                Guardar uma mensagem
              </Link>
            </div>
            <p className="text-sm text-ameixa/70">Versão de teste gratuita.</p>
          </div>
          <EnvelopeIllustration />
        </section>

        <section className="bg-pessego/20 py-14">
          <div className="mx-auto max-w-[1100px] px-5">
            <h2 className="mb-8 text-3xl font-semibold">Como funciona</h2>
            <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <Card className="h-full">
                    <span className="mb-3 inline-flex size-9 items-center justify-center rounded-full bg-salvia/50 font-bold">
                      {i + 1}
                    </span>
                    <h3 className="mb-2 text-xl font-semibold">{s.title}</h3>
                    <p>{s.text}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto flex max-w-[760px] flex-col gap-4 px-5 py-14">
          <Alert tone="warning" title="O que não é">
            A Palavra Guardada não substitui testamento nem pedidos urgentes, como doação de órgãos e funeral. Converse
            com sua família e, se precisar, com um advogado ou cartório. Não guarde senhas, dados bancários ou documentos
            aqui.
          </Alert>
          <Alert tone="info" title="Aviso do beta">
            Esta é uma versão de teste. Use mensagens de teste e não guarde nada que não possa perder. Não garantimos a
            entrega nesta fase.
          </Alert>
        </section>

        <section className="mx-auto max-w-[760px] px-5 pb-14">
          <h2 className="mb-6 text-3xl font-semibold">Perguntas frequentes</h2>
          <div className="flex flex-col gap-3">
            {faq.map((f) => (
              <details key={f.q} className="group rounded-xl border border-borda bg-white/70 p-4">
                <summary className="cursor-pointer list-none font-semibold">
                  <span className="flex items-center justify-between gap-3">
                    {f.q}
                    <span aria-hidden className="transition-transform group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-3">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

      </main>
      <Footer />
    </div>
  );
}
