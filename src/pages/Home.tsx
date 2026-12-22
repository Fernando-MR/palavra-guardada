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
    a: "Só depois que o falecimento é confirmado por duas vias (o Guardião e a certidão de óbito) e passa o prazo de segurança de 7 dias. Veja as duas perguntas abaixo.",
  },
  {
    q: "O que são as \"duas vias\" de confirmação?",
    a: "Nada é entregue com uma confirmação só. A primeira via é o seu Guardião: se você deixar de dar sinal, perguntamos a ele, e ele precisa responder que você faleceu. A segunda via é a certidão de óbito, que pedimos a ele e conferimos antes de seguir. Sem as duas, nada acontece.",
  },
  {
    q: "O que é o prazo de segurança?",
    a: "Depois que a certidão é conferida, esperamos mais 7 dias antes de entregar. Nesse tempo, você e o seu Guardião recebem um e-mail com o botão \"Estou vivo\". Se você tocar nele ou entrar no site, o processo é cancelado e nada é entregue.",
  },
  {
    q: "Como vocês sabem que eu deixei de dar sinal?",
    a: "Você escolhe de quanto em quanto tempo quer ser lembrado: 3, 6 ou 12 meses. Nessa data, mandamos um e-mail \"Está tudo bem?\". Sem resposta, lembramos de novo 7 e 14 dias depois. Só 21 dias depois do primeiro e-mail escrevemos ao Guardião, e repetimos a cada 14 dias, até 3 vezes. Entrar no site já conta como sinal de vida.",
  },
  {
    q: "E se eu estiver vivo e não responder?",
    a: "Nada é entregue só por falta de resposta. Procuramos você e seu Guardião antes de qualquer passo, e se ninguém responder o caso fica parado para revisão.",
  },
  {
    q: "Quem é o Guardião?",
    a: "A pessoa de confiança que você escolhe para confirmar o falecimento, como seu cônjuge. Ele nunca lê suas mensagens.",
  },
  {
    q: "O que acontece com a mensagem depois de entregue?",
    a: "Cada pessoa recebe um link só dela, que vale por 90 dias. Depois disso, a mensagem é apagada.",
  },
  {
    q: "É seguro?",
    a: "Usamos acesso restrito e boas práticas de segurança. Nesta fase de teste, não use informações sensíveis reais.",
  },
];

function HeroLogo() {
  return (
    <div className="flex justify-center md:justify-end">
      <div className="relative flex aspect-square w-full max-w-[280px] items-center justify-center rounded-full bg-pessego/25 sm:max-w-[360px] md:max-w-[420px]">
        <img
          src="/logo-simbolo.png"
          alt=""
          aria-hidden
          width={504}
          height={469}
          className="w-[72%] drop-shadow-sm"
        />
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4">
        <Logo />
        <Link to="/entrar" className="shrink-0 text-sm font-semibold underline-offset-4 hover:underline">
          Entrar ou criar conta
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
          <HeroLogo />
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
