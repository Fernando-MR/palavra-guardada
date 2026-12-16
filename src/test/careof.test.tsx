import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PersonForm } from "@/components/PersonForm";
import { recipientLabel } from "@/lib/recipient";

describe("destinatário aos cuidados de outra pessoa", () => {
  afterEach(cleanup);
  it("monta o nome com quem recebe", () => {
    expect(recipientLabel({ full_name: "Ana", care_of_name: null })).toBe("Ana");
    expect(recipientLabel({ full_name: "Ana", care_of_name: "Maria" })).toBe("Ana, aos cuidados de Maria");
  });

  it("pede o nome de quem recebe e envia junto", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(<PersonForm idPrefix="r" allowCareOf submitLabel="Adicionar" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
    fireEvent.click(screen.getByLabelText(/não tem e-mail próprio/));
    fireEvent.change(screen.getByLabelText("E-mail de quem vai receber"), { target: { value: "Maria@Exemplo.com" } });
    fireEvent.change(screen.getByLabelText("Repita o e-mail de quem vai receber"), { target: { value: "maria@exemplo.com" } });
    fireEvent.change(screen.getByLabelText(/Telefone de quem vai receber/), { target: { value: "11912345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(await screen.findByText("Informe o nome de quem vai receber.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Quem vai receber por ela"), { target: { value: "Maria" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ full_name: "Ana", email: "maria@exemplo.com", care_of_name: "Maria" });
  });

  it("sem a opção, não manda care_of_name (Guardião)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(null);
    render(<PersonForm idPrefix="g" submitLabel="Salvar" onSubmit={onSubmit} />);
    expect(screen.queryByLabelText(/não tem e-mail próprio/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Maria" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "maria@exemplo.com" } });
    fireEvent.change(screen.getByLabelText("Repita o e-mail"), { target: { value: "maria@exemplo.com" } });
    fireEvent.change(screen.getByLabelText("Telefone com DDD"), { target: { value: "11912345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect("care_of_name" in onSubmit.mock.calls[0][0]).toBe(false);
  });
});
