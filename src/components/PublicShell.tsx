import type { ReactNode } from "react";
import { Footer, Logo } from "@/components/Layout";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1100px] px-5 py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-[680px] flex-1 px-5 py-10">{children}</main>
      <Footer />
    </div>
  );
}
