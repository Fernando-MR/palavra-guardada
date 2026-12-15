import { useState, type FormEvent } from "react";
import { Button, Field, Input } from "./ui";
import { formatBrPhone, isValidBrPhone, isValidEmail } from "@/lib/validation";

export type PersonData = { full_name: string; email: string; phone: string; care_of_name?: string | null };

/**
 * Nome, e-mail e telefone obrigatórios. Usado para Guardião e destinatários.
 * Com allowCareOf, o destinatário pode não ter e-mail próprio (por exemplo, uma criança):
 * aí o e-mail e o telefone são de quem vai receber por ele.
 */
export function PersonForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  allowCareOf = false,
}: {
  idPrefix: string;
  initial?: Partial<PersonData>;
  submitLabel: string;
  onSubmit: (data: PersonData) => Promise<string | null>;
  onCancel?: () => void;
  allowCareOf?: boolean;
}) {
  const [fullName, setFullName] = useState(initial?.full_name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [careOf, setCareOf] = useState(Boolean(initial?.care_of_name));
  const [careOfName, setCareOfName] = useState(initial?.care_of_name ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function handle(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.name = "Informe o nome.";
    if (careOf && careOfName.trim().length < 2) next.careOf = "Informe o nome de quem vai receber.";
    if (!isValidEmail(email)) next.email = "Informe um e-mail válido.";
    if (!isValidBrPhone(phone)) next.phone = "Informe um telefone com DDD, como (11) 91234-5678.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const err = await onSubmit({ full_name: fullName.trim(), email: email.trim().toLowerCase(), phone: formatBrPhone(phone),
      ...(allowCareOf ? { care_of_name: careOf ? careOfName.trim() : null } : {}),
    });
    setSaving(false);
    if (err) setErrors({ form: err });
  }

  return (
    <form onSubmit={handle} className="flex flex-col gap-4" noValidate>
      <Field label="Nome" htmlFor={`${idPrefix}-name`} error={errors.name}>
        <Input id={`${idPrefix}-name`} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
      </Field>
      {allowCareOf && (
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={careOf}
            onChange={(e) => setCareOf(e.target.checked)}
          />
          <span>Essa pessoa não tem e-mail próprio (por exemplo, uma criança)</span>
        </label>
      )}
      {allowCareOf && careOf && (
        <Field
          label="Quem vai receber por ela"
          htmlFor={`${idPrefix}-careof`}
          error={errors.careOf}
          hint="Um adulto de confiança. A mensagem continua sendo para a pessoa acima."
        >
          <Input id={`${idPrefix}-careof`} value={careOfName} onChange={(e) => setCareOfName(e.target.value)} maxLength={120} />
        </Field>
      )}
      <Field label={careOf ? "E-mail de quem vai receber" : "E-mail"} htmlFor={`${idPrefix}-email`} error={errors.email}>
        <Input id={`${idPrefix}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
      </Field>
      <Field label={careOf ? "Telefone de quem vai receber, com DDD" : "Telefone com DDD"} htmlFor={`${idPrefix}-phone`} error={errors.phone}>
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
