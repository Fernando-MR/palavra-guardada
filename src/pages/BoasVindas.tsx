import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { formatBrPhone, isValidBrPhone, TERMS_VERSION } from "@/lib/validation";

export default function BoasVindas() {
  const { profile, session, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (fullName.trim().length < 3) next.fullName = "Informe seu nome completo.";
    if (!isValidBrPhone(phone)) next.phone = "Informe um telefone com DDD, como (11) 91234-5678.";
    if (!accepted) next.terms = "É preciso aceitar os Termos e a Política para continuar.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), phone: formatBrPhone(phone) })
      .eq("id", session!.user.id);
    const { error: termsError } = error ? { error } : await supabase.rpc("accept_terms", { p_version: TERMS_VERSION });
    setSaving(false);
    if (error || termsError) {
      setErrors({ form: "Não conseguimos salvar agora. Tente de novo." });
      return;
    }
    await refreshProfile();
    navigate("/painel", { replace: true });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Boas-vindas</h1>
        <p className="mt-2 text-ameixa/80">Antes de começar, precisamos de alguns dados seus.</p>
      </div>
      <Alert tone="info" title="Versão beta">
        Esta é uma versão de teste. Use mensagens de teste e não guarde nada que você não possa perder. Não garantimos a
        entrega nesta fase.
      </Alert>
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <Field label="Nome completo" htmlFor="wf-name" error={errors.fullName}>
          <Input id="wf-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
        </Field>
        <Field label="Telefone com DDD" htmlFor="wf-phone" error={errors.phone}>
          <Input id="wf-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
        </Field>
        <div>
          <Checkbox id="wf-terms" checked={accepted} onChange={setAccepted}>
            Li e aceito os{" "}
            <Link to="/termos" target="_blank" className="underline">Termos de Uso</Link> e a{" "}
            <Link to="/privacidade" target="_blank" className="underline">Política de Privacidade</Link> (versão beta)
          </Checkbox>
          {errors.terms && <p role="alert" className="mt-1 text-sm font-semibold text-terracota-escuro">{errors.terms}</p>}
        </div>
        {errors.form && <p role="alert" className="font-semibold text-terracota-escuro">{errors.form}</p>}
        <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Continuar"}</Button>
      </form>
    </div>
  );
}
