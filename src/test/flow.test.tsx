// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { render as renderMail, escapeHtml } from "../../supabase/functions/send-emails/templates";

afterEach(cleanup);

const rpc = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import Acao from "@/pages/Acao";
import Entrega from "@/pages/Entrega";

const cfg = { site_url: "https://palavraguardada.app.br", email_from: "x", reply_to: "ajuda@exemplo.com" };

describe("e-mails do fluxo", () => {
  it("o Guardião recebe os três botões com o token", () => {
    const m = renderMail("guardian_verification", { nome: "Maria Souza", guardiao: "João", token: "abc" }, cfg);
    expect(m.subject).toBe("Confirmando como Maria Souza está");
    expect(m.html).toContain("/acao?t=abc&amp;r=deceased");
    expect(m.text).toContain("Não sei: https://palavraguardada.app.br/acao?t=abc&r=unknown");
  });
  it("escapa nomes com HTML", () => {
    const m = renderMail("guardian_done", { nome: "<b>Eva</b>" }, cfg);
    expect(m.html).toContain(escapeHtml("<b>Eva</b>"));
    expect(m.html).not.toContain("<b>Eva</b>");
  });
  it("a entrega aponta para a página de entrega e não tem código de segurança", () => {
    const m = renderMail("delivery", { nome: "Maria", destinatario: "Ana", token: "tok" }, cfg);
    expect(m.text).toContain("/entrega?t=tok");
    expect(m.text).not.toMatch(/código/i);
  });
  it("os e-mails trazem a logo do site", () => {
    const m = renderMail("checkin", { nome: "Maria", token: "tok" }, cfg);
    expect(m.html).toContain(`${cfg.site_url}/logo-email.png`);
  });
  it("entrega e aviso final convidam a guardar uma mensagem; a verificação não", () => {
    for (const t of ["delivery", "guardian_done"]) {
      const m = renderMail(t, { nome: "Maria", destinatario: "Ana", token: "tok" }, cfg);
      expect(m.text).toContain("Guardar uma mensagem");
    }
    const v = renderMail("guardian_verification", { nome: "Maria", guardiao: "Eva", token: "tok" }, cfg);
    expect(v.text).not.toContain("Guardar uma mensagem");
  });
  it("o aviso final ao Guardião não traz o nome do destinatário", () => {
    const m = renderMail("guardian_done", { nome: "Maria", destinatario: "Ana" }, cfg);
    expect(m.text).not.toContain("Ana");
  });
});

describe("página de ação", () => {
  it("só age depois do botão de confirmação", async () => {
    rpc.mockReset();
    rpc.mockResolvedValueOnce({ data: { valid: true, purpose: "guardian_answer", subject: "guardian", nome: "Maria Souza" }, error: null });
    render(<MemoryRouter initialEntries={["/acao?t=tokentokentokentokentoken&r=ok"]}><Acao /></MemoryRouter>);
    await screen.findByText("Como Maria Souza está?");
    expect(rpc).toHaveBeenCalledTimes(1);
    rpc.mockResolvedValueOnce({ data: { ok: true, result: "ok" }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar resposta" }));
    await screen.findByText("Obrigado. Registramos que Maria Souza está bem.");
    expect(rpc).toHaveBeenLastCalledWith("use_action_token", { p_token: "tokentokentokentokentoken", p_choice: "ok" });
  });
  it("link vencido mostra aviso", async () => {
    rpc.mockReset();
    rpc.mockResolvedValueOnce({ data: { valid: false }, error: null });
    render(<MemoryRouter initialEntries={["/acao?t=x"]}><Acao /></MemoryRouter>);
    await screen.findByText(/não é mais válido/);
  });
});

describe("página de entrega", () => {
  it("mostra a mensagem sem código malicioso", async () => {
    rpc.mockReset();
    rpc.mockResolvedValueOnce({
      data: { nome: "Maria", destinatario: "Ana", title: "Para você", content_html: '<p>Oi<img src=x onerror="alert(1)"></p>', expires_at: "2027-03-15T12:00:00Z" },
      error: null,
    });
    const { container } = render(<MemoryRouter initialEntries={["/entrega?t=y"]}><Entrega /></MemoryRouter>);
    await screen.findByText("Para você");
    await waitFor(() => expect(container.querySelector(".editor-content")?.innerHTML).toBe("<p>Oi</p>"));
    expect(screen.getByRole("button", { name: "Baixar mensagem" })).toBeTruthy();
  });
});

describe("entrega aos cuidados de outra pessoa", () => {
  it("o e-mail fala com quem recebe e diz para quem é a mensagem", () => {
    const out = renderMail("delivery", { nome: "João", destinatario: "Ana", aos_cuidados_de: "Maria", token: "tok123" }, cfg);
    expect(out.subject).toBe("João deixou uma mensagem para Ana");
    expect(out.html).toContain("Olá, Maria.");
    expect(out.html).toContain("A mensagem é para Ana.");
    expect(out.html).toContain("https://palavraguardada.app.br/entrega?t=tok123");
  });
});
