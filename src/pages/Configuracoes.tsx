import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Field, Input, Modal } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { formatBrPhone, isValidBrPhone } from "@/lib/validation";

const intervals = [
  { value: 3, label: "A cada 3 meses" },
  { value: 6, label: "A cada 6 meses" },
  { value: 12, label: "A cada 12 meses" },
] as const;

export default function Configuracoes() {
  const { profile, session, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [interval, setInterval] = useState<number>(profile?.checkin_interval_months ?? 6);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    const next: Record<string, string> = {};
    if (fullName.trim().length < 3) next.fullName = "Informe seu nome completo.";
    if (!isValidBrPhone(phone)) next.phone = "Informe um telefone com DDD, como (11) 91234-5678.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), phone: formatBrPhone(phone), checkin_interval_months: interval })
      .eq("id", session!.user.id);
    setSaving(false);
    if (error) return setErrors({ form: "Não conseguimos salvar agora. Tente de novo." });
    await refreshProfile();
    setSaved(true);
  }

  async function onDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setDeleting(false);
      setDeleteError("Não conseguimos excluir sua conta agora. Tente de novo.");
      return;
    }
    await supabase.auth.signOut({ scope: "local" });
    navigate("/", { replace: true });
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-semibold">Configurações</h1>

      <Card>
        <form onSubmit={onSave} className="flex flex-col gap-5" noValidate>
          <Field label="Nome completo" htmlFor="cfg-name" error={errors.fullName}>
            <Input id="cfg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
          </Field>
          <Field label="Telefone com DDD" htmlFor="cfg-phone" error={errors.phone}>
            <Input id="cfg-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold">Quando quer que perguntemos se está tudo bem?</legend>
            {intervals.map((opt) => (
              <label key={opt.value} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="checkin"
                  value={opt.value}
                  checked={interval === opt.value}
                  onChange={() => setInterval(opt.value)}
                  className="size-5 accent-terracota"
                />
                {opt.label}
                {opt.value === 6 && <span className="text-sm text-ameixa/60">(padrão)</span>}
              </label>
            ))}
          </fieldset>
          {errors.form && <p role="alert" className="font-semibold text-terracota-escuro">{errors.form}</p>}
          {saved && <p role="status" className="font-semibold">Alterações salvas.</p>}
          <div>
            <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={async () => {
            await supabase.auth.signOut();
            navigate("/entrar");
          }}
        >
          Sair
        </Button>
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>Excluir minha conta</Button>
      </div>

      <Modal open={deleteOpen} title="Excluir minha conta" onClose={() => setDeleteOpen(false)}>
        <p className="mb-4">
          Isso apaga sua conta, suas mensagens, destinatários e Guardião para sempre. Não é possível desfazer.
        </p>
        <Field label='Para confirmar, digite EXCLUIR' htmlFor="cfg-delete" error={deleteError}>
          <Input id="cfg-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
        </Field>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="danger" disabled={confirmText !== "EXCLUIR" || deleting} onClick={onDeleteAccount}>
            {deleting ? "Excluindo..." : "Excluir para sempre"}
          </Button>
          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
        </div>
      </Modal>
    </div>
  );
}
