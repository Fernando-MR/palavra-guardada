// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const signInWithOtp = vi.fn().mockResolvedValue({ error: null });
const verifyOtp = vi.fn().mockResolvedValue({ error: null });
const getSession = vi.fn().mockResolvedValue({ data: { session: null } });
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signInWithOtp: (...a: unknown[]) => signInWithOtp(...a),
      verifyOtp: (...a: unknown[]) => verifyOtp(...a),
      getSession: () => getSession(),
    },
  },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ session: null }) }));

import Entrar from "@/pages/Entrar";
import Confirmar from "@/pages/Confirmar";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Entrar ou criar conta", () => {
  it("deixa claro que é ali que se cadastra", () => {
    render(<MemoryRouter><Entrar /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Entrar ou criar conta" })).toBeTruthy();
    expect(screen.getByText(/primeira vez, sua conta é criada agora/)).toBeTruthy();
  });

  it("entra com o código do e-mail, sem depender do link", async () => {
    render(
      <MemoryRouter initialEntries={["/entrar"]}>
        <Routes>
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/painel" element={<p>painel aberto</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Seu e-mail"), { target: { value: "Ana@Exemplo.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    fireEvent.change(await screen.findByLabelText("Código do e-mail"), { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar com o código" }));
    await screen.findByText("painel aberto");
    expect(verifyOtp).toHaveBeenCalledWith({ email: "ana@exemplo.com", token: "123456", type: "email" });
  });

  it("avisa quando o código está errado", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { message: "invalid" } });
    render(<MemoryRouter><Entrar /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Seu e-mail"), { target: { value: "ana@exemplo.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    fireEvent.change(await screen.findByLabelText("Código do e-mail"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar com o código" }));
    expect(await screen.findByText(/Esse código não funcionou/)).toBeTruthy();
  });
});

describe("Confirmar (botão do e-mail, qualquer aparelho)", () => {
  it("usa o token_hash do link e abre o painel", async () => {
    render(
      <MemoryRouter initialEntries={["/confirmar?token_hash=abc123&type=email"]}>
        <Routes>
          <Route path="/confirmar" element={<Confirmar />} />
          <Route path="/painel" element={<p>painel aberto</p>} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText("painel aberto");
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "abc123", type: "email" });
  });

  it("explica quando o link já não vale", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { message: "expired" } });
    render(
      <MemoryRouter initialEntries={["/confirmar?token_hash=velho&type=email"]}>
        <Routes>
          <Route path="/confirmar" element={<Confirmar />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText("Esse link não vale mais")).toBeTruthy());
  });
});
