// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach } from "vitest";

afterEach(cleanup);

// Supabase falso: 3 mensagens já guardadas.
vi.mock("@/lib/supabase", () => {
  const rows: Record<string, unknown> = {
    messages: [
      { id: "1", title: "Para a Ana", recipient_id: "r1", updated_at: "2026-12-01T10:00:00Z" },
      { id: "2", title: "Para o Léo", recipient_id: "r1", updated_at: "2026-12-02T10:00:00Z" },
      { id: "3", title: "Para a mãe", recipient_id: "r1", updated_at: "2026-12-03T10:00:00Z" },
    ],
    recipients: [{ id: "r1", full_name: "Ana", email: "a@ex.com", phone: "(11) 91234-5678" }],
    guardians: null,
  };
  const query = (table: string) => {
    const result = { data: rows[table], error: null };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "eq"]) q[m] = () => q;
    q.maybeSingle = () => Promise.resolve(result);
    q.then = (resolve: (v: unknown) => void) => resolve(result);
    return q;
  };
  return { supabase: { from: query, rpc: vi.fn() } };
});

import Home from "@/pages/Home";
import Painel from "@/pages/Painel";

describe("página inicial", () => {
  it("mostra título, passos e botão para guardar uma mensagem, sem convite", () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Entregamos sua mensagem por você.");
    expect(screen.getByText("Até 3 mensagens, você escolhe quem recebe.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Guardar uma mensagem" }).getAttribute("href")).toBe("/entrar");
    expect(screen.queryByText(/convite/i)).toBeNull();
    expect(screen.getByText(/CVV/)).toBeTruthy();
  });
});

describe("painel", () => {
  it("com 3 mensagens, desabilita o botão e avisa o limite", async () => {
    render(<MemoryRouter><Painel /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("Para a Ana")).toBeTruthy());
    const btn = screen.getByRole("button", { name: "Guardar uma palavra" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByText("Você atingiu o limite de 3 mensagens do beta.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Escolher um Guardião" })).toBeTruthy();
  });
});
