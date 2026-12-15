import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-display text-2xl font-semibold text-ameixa no-underline">
      <svg viewBox="0 0 64 64" aria-hidden className="size-10 shrink-0">
        <rect width="64" height="64" rx="16" fill="#FFF7EE" />
        <path d="M14 22h36v24H14z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <path d="M14 22l18 14 18-14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="32" cy="40" r="5" fill="#B5573F" />
      </svg>
      Palavra Guardada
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
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <CvvNote />
        <nav className="flex gap-5 text-sm">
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
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-5 py-4">
          <Logo />
          {session && (
            <nav className="flex items-center gap-4 text-sm font-semibold">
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
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 py-8">{children}</main>
      <Footer />
    </div>
  );
}
