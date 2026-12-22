import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { EmailOtpType } from "@supabase/supabase-js";
import { Card } from "@/components/ui";
import { Footer, Logo } from "@/components/Layout";
import { supabase } from "@/lib/supabase";

const TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "email_change"];

/**
 * Destino do botão do e-mail de acesso. Usa o token_hash do link, que funciona em
 * qualquer aparelho (não depende de ter pedido o e-mail neste mesmo navegador).
 */
export default function Confirmar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const tokenHash = params.get("token_hash");
    const rawType = params.get("type") as EmailOtpType | null;
    const type = rawType && TYPES.includes(rawType) ? rawType : "email";
    if (!tokenHash) {
      setFailed(true);
      return;
    }
    (async () => {
      const { data: current } = await supabase.auth.getSession();
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error && !current.session) {
        setFailed(true);
        return;
      }
      navigate("/painel", { replace: true });
    })();
  }, [params, navigate]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1100px] px-4 py-3 sm:px-5 sm:py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-[460px] flex-1 px-4 py-8 sm:px-5 sm:py-12">
        <Card>
          {failed ? (
            <div className="flex flex-col gap-3">
              <h1 className="text-2xl font-semibold">Esse link não vale mais</h1>
              <p>
                O botão do e-mail funciona uma vez só e vale por 1 hora. Peça um novo e-mail na tela de entrar: leva
                um minuto.
              </p>
              <Link to="/entrar" className="font-semibold underline">Entrar ou criar conta</Link>
            </div>
          ) : (
            <p role="status">Entrando...</p>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
