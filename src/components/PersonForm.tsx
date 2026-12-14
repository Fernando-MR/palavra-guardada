import { useState, type FormEvent } from "react";
import { Button, Field, Input } from "./ui";
import { formatBrPhone, isValidBrPhone, isValidEmail } from "@/lib/validation";

export type PersonData = { full_name: string; email: string; phone: string };

/** Nome, e-mail e telefone obrigatórios. Usado para Guardião e destinatários. */
export function PersonForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial?: Partial<PersonData>;
  submitLabel: string;
  onSubmit: (data: PersonData) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [fullName, setFullName] = useState(initial?.full_name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function handle(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.name = "Informe o nome.";
    if (!isValidEmail(email)) next.email = "Informe um e-mail válido.";
    if (!isValidBrPhone(phone)) next.phone = "Informe um telefone com DDD, como (11) 91234-5678.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const err = await onSubmit({ full_name: fullName.trim(), email: email.trim().toLowerCase(), phone: formatBrPhone(phone) });
    setSaving(false);
    if (err) setErrors({ form: err });
  }

  return (
    <form onSubmit={handle} className="flex flex-col gap-4" noValidate>
      <Field label="Nome" htmlFor={`${idPrefix}-name`} error={errors.name}>
        <Input id={`${idPrefix}-name`} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
      </Field>
      <Field label="E-mail" htmlFor={`${idPrefix}-email`} error={errors.email}>
        <Input id={`${idPrefix}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
      </Field>
      <Field label="Telefone com DDD" htmlFor={`${idPrefix}-phone`} error={errors.phone}>
        <Input id={`${idPrefix}-phone`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
      </Field>
      {errors.form && <p role="alert" className="font-semibold text-terracota-escuro">{errors.form}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>{saving ? "Salvando..." : submitLabel}</Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        )}
      </div>
    </form>
  );
}
