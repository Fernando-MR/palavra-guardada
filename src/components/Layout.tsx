import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center no-underline" aria-label="Palavra Guardada, página inicial">
      <img src="/logo.png" alt="Palavra Guardada" width={160} height={56} className="h-12 w-auto max-w-full sm:h-20" />
    </Link>
  );
}

export function CvvNote({ short = false }: { short?: boolean }) {
  return (
    <p className="text-sm text-ameixa/80">
      Precisa conversar com alguém? CVV: <a href="tel:188" className="font-semibold underline">188</a>
      {!short && (
        <>
          {" "}(24 h, gratuito) ·{" "}
          <a href="https://cvv.org.br" target="_blank" rel="noreferrer" className="underline">
            cvv.org.br
          </a>
        </>
      )}
    </p>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-borda">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 px-4 py-8 sm:px-5 sm:flex-row sm:items-center sm:justify-between">
        <CvvNote />
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a href="mailto:contato@palavraguardada.app.br" className="underline">Contato</a>
          <Link to="/termos" className="underline">Termos de Uso</Link>
          <Link to="/privacidade" className="underline">Política de Privacidade</Link>
        </nav>
      </div>
    </footer>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-borda">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5 sm:py-4">
          <Logo />
          {session && (
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
              <Link to="/painel" className="hover:underline">Painel</Link>
              <Link to="/configuracoes" className="hover:underline">Configurações</Link>
              <button
                className="hover:underline"
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate("/entrar");
                }}
              >
                Sair
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-[760px] flex-1 px-4 py-6 break-words sm:px-5 sm:py-8">{children}</main>
      <Footer />
    </div>
  );
}
