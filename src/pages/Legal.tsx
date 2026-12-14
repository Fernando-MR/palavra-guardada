import { Link } from "react-router-dom";
import { Footer, Logo } from "@/components/Layout";

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1100px] px-5 py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 py-12">
        <h1 className="mb-4 text-3xl font-semibold">{title}</h1>
        <p>Em breve.</p>
        <Link to="/" className="mt-6 inline-block underline">Voltar ao início</Link>
      </main>
      <Footer />
    </div>
  );
}

export function NotFound() {
  return <ComingSoon title="Página não encontrada" />;
}
