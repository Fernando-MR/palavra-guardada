import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { EmailSuggestion } from "@/components/EmailSuggestion";
import { Footer, Logo } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { emailInputProps, isValidEmail, suggestEmailFix } from "@/lib/validation";

export default function Entrar() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [keptEmail, setKeptEmail] = useState<string | null>(null);

  const suggestion =
    isValidEmail(email) && keptEmail !== email.trim().toLowerCase() ? suggestEmailFix(email) : null;

  if (session) return <Navigate to="/painel" replace />;

  async function sendLink() {
    const clean = email.trim().toLowerCase();
    setError(null);
    setSending(true);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}painel` },
    });
    setSending(false);
    if (err) {
      setError(
        err.status === 429
          ? "Muitas tentativas seguidas. Espere alguns minutos e tente de novo."
          : "Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.",
      );
      return;
    }
    setSentTo(clean);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email)) return setError("Informe um e-mail válido.");
    setEmailTouched(true);
    if (suggestion) return; // espera a pessoa responder ao aviso de erro comum
    await sendLink();
  }

  async function onCode(e: FormEvent) {
    e.preventDefault();
    setCodeError(null);
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setCodeError("Digite o código de números que veio no e-mail.");
    setChecking(true);
    const { error: err } = await supabase.auth.verifyOtp({ email: sentTo!, token, type: "email" });
    setChecking(false);
    if (err) {
      setCodeError("Esse código não funcionou. Confira os números ou peça um e-mail novo.");
      return;
    }
    navigate("/painel", { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1100px] px-4 py-3 sm:px-5 sm:py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-[460px] flex-1 px-4 py-8 sm:px-5 sm:py-12">
        <Card>
          <h1 className="mb-2 text-3xl font-semibold">Entrar ou criar conta</h1>
          {sentTo ? (
            <div className="flex flex-col gap-4">
              <Alert tone="info">
                Enviamos um e-mail para <strong className="break-all">{sentTo}</strong>. Ele traz um botão de acesso e
                um código.
              </Alert>
              <ul className="list-disc pl-5 text-[0.95rem]">
                <li>O botão funciona em qualquer aparelho: você entra naquele em que tocar.</li>
                <li>Para entrar aqui, neste aparelho, digite o código abaixo.</li>
              </ul>
              <form onSubmit={onCode} className="flex flex-col gap-4" noValidate>
                <Field label="Código do e-mail" htmlFor="login-code" error={codeError}>
                  <Input
                    id="login-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={10}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="text-center text-2xl tracking-[0.3em]"
                  />
                </Field>
                <Button type="submit" disabled={checking}>{checking ? "Conferindo..." : "Entrar com o código"}</Button>
              </form>
              <p className="text-sm text-ameixa/75">
                Não chegou? Olhe também nas abas Promoções e Atualizações e no spam. O botão e o código valem por 1 hora.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="ghost" disabled={sending} onClick={() => void sendLink()}>
                  {sending ? "Enviando..." : "Enviar de novo"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSentTo(null);
                    setCode("");
                    setCodeError(null);
                  }}
                >
                  Usar outro e-mail
                </Button>
              </div>
              {error && <p role="alert" className="text-sm font-semibold text-terracota-escuro">{error}</p>}
            </div>
          ) : (
            <>
              <p className="mb-6 text-ameixa/80">
                É só informar seu e-mail. Se for a primeira vez, sua conta é criada agora. Não há senha: mandamos um
                e-mail com um botão de acesso e um código.
              </p>
              <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
                <Field label="Seu e-mail" htmlFor="login-email" error={error}>
                  <Input
                    id="login-email"
                    {...emailInputProps}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setEmailTouched(true)}
                  />
                  {emailTouched && suggestion && (
                    <EmailSuggestion
                      suggestion={suggestion}
                      onAccept={() => setEmail(suggestion)}
                      onKeep={() => setKeptEmail(email.trim().toLowerCase())}
                    />
                  )}
                </Field>
                <Button type="submit" disabled={sending}>
                  {sending ? "Enviando..." : "Continuar"}
                </Button>
              </form>
            </>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
