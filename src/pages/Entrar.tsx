import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { Footer, Logo } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { isValidEmail } from "@/lib/validation";

export default function Entrar() {
  const { session } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (session) return <Navigate to="/painel" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email)) return setError("Informe um e-mail válido.");
    setSending(true);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}painel` },
    });
    setSending(false);
    if (err) {
      setError(
        err.status === 429
          ? "Muitas tentativas seguidas. Espere alguns minutos e tente de novo."
          : "Não conseguimos enviar o link agora. Tente de novo em alguns minutos.",
      );
      return;
    }
    setSent(true);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1100px] px-5 py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-[460px] flex-1 px-5 py-12">
        <Card>
          <h1 className="mb-2 text-3xl font-semibold">Entrar</h1>
          <p className="mb-6 text-ameixa/80">Sem senha: enviamos um link de acesso para o seu e-mail.</p>
          {sent ? (
            <Alert tone="info">Enviamos um link para o seu e-mail. Abra-o neste mesmo dispositivo.</Alert>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
              <Field label="E-mail" htmlFor="login-email" error={error}>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Button type="submit" disabled={sending}>
                {sending ? "Enviando..." : "Enviar link de acesso"}
              </Button>
            </form>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
