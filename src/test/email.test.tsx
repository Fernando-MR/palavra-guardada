// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PersonForm } from "@/components/PersonForm";
import { sameEmail, suggestEmailFix } from "@/lib/validation";

const signInWithOtp = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signInWithOtp: (...a: unknown[]) => signInWithOtp(...a) } } }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ session: null }) }));

import Entrar from "@/pages/Entrar";

afterEach(cleanup);

describe("aviso de erro comum no e-mail", () => {
  it("sugere a correção de erros comuns", () => {
    expect(suggestEmailFix("fausto@gmail.con")).toBe("fausto@gmail.com");
    expect(suggestEmailFix("Fausto@Gmial.com")).toBe("fausto@gmail.com");
    expect(suggestEmailFix("ana@hotmai.com")).toBe("ana@hotmail.com");
    expect(suggestEmailFix("ana@hotmail.co")).toBe("ana@hotmail.com");
    expect(suggestEmailFix("ana@outlok.com")).toBe("ana@outlook.com");
    expect(suggestEmailFix("ana@yahoo.com.bt")).toBe("ana@yahoo.com.br");
    expect(suggestEmailFix("ana@gmail.com.br")).toBe("ana@gmail.com");
    expect(suggestEmailFix("ana@uol.com")).toBe("ana@uol.com.br");
    expect(suggestEmailFix("ana@empresa.con")).toBe("ana@empresa.com");
    expect(suggestEmailFix("ana@empresa.com.bt")).toBe("ana@empresa.com.br");
  });

  it("não mexe em e-mails certos", () => {
    for (const ok of [
      "ana@gmail.com",
      "ana@hotmail.com.br",
      "ana@uol.com.br",
      "ana@bol.com.br",
      "ana@mail.com",
      "ana@empresa.com.br",
      "ana@prefeitura.sp.gov.br",
      "ana@exemplo.com",
      "ana@live.com",
      "ana@hotmail.es",
      "ana@outlook.pt",
    ]) {
      expect(suggestEmailFix(ok)).toBeNull();
    }
  });

  it("compara os dois e-mails sem ligar para maiúsculas", () => {
    expect(sameEmail(" Ana@Gmail.com", "ana@gmail.com ")).toBe(true);
    expect(sameEmail("ana@gmail.com", "ana@gmail.con")).toBe(false);
  });
});

function fillPerson(email: string, confirm: string) {
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Maria" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Repita o e-mail"), { target: { value: confirm } });
  fireEvent.change(screen.getByLabelText("Telefone com DDD"), { target: { value: "11912345678" } });
}

describe("Guardião e destinatário: repetir e-mail", () => {
  it("não salva se os dois e-mails forem diferentes", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(<PersonForm idPrefix="g" submitLabel="Salvar" onSubmit={onSubmit} />);
    fillPerson("maria@exemplo.com", "maria@exemplo.co");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/Os dois e-mails não são iguais/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("ao editar, o e-mail salvo já vale como confirmado", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(
      <PersonForm
        idPrefix="g"
        submitLabel="Salvar"
        initial={{ full_name: "Maria", email: "maria@exemplo.com", phone: "(11) 91234-5678" }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it("com .con, avisa e só troca se a pessoa clicar", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(<PersonForm idPrefix="g" submitLabel="Salvar" onSubmit={onSubmit} />);
    fillPerson("fausto@gmail.con", "fausto@gmail.con");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("fausto@gmail.com")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("fausto@gmail.con");
    fireEvent.click(screen.getByRole("button", { name: "Sim, corrigir" }));
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("fausto@gmail.com");
    expect((screen.getByLabelText("Repita o e-mail") as HTMLInputElement).value).toBe("fausto@gmail.com");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].email).toBe("fausto@gmail.com");
  });

  it("se a pessoa disser que está certo, salva como digitou", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(<PersonForm idPrefix="g" submitLabel="Salvar" onSubmit={onSubmit} />);
    fillPerson("ana@empresa.con", "ana@empresa.con");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Não, está certo" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].email).toBe("ana@empresa.con");
  });
});

describe("Entrar: só o aviso de erro comum", () => {
  it("não pede o e-mail duas vezes e avisa antes de mandar o link", async () => {
    signInWithOtp.mockClear();
    render(<MemoryRouter><Entrar /></MemoryRouter>);
    expect(screen.queryByLabelText(/Repita/)).toBeNull();
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "fausto@gmail.con" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar link de acesso" }));
    expect(await screen.findByText("fausto@gmail.com")).toBeTruthy();
    expect(signInWithOtp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sim, corrigir" }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar link de acesso" }));
    await waitFor(() => expect(signInWithOtp).toHaveBeenCalled());
    expect(signInWithOtp.mock.calls[0][0].email).toBe("fausto@gmail.com");
  });
});
