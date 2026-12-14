import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Spinner } from "@/components/ui";
import { PersonForm } from "@/components/PersonForm";
import { supabase, type Guardian } from "@/lib/supabase";

export default function GuardiaoPage() {
  const navigate = useNavigate();
  const [guardian, setGuardian] = useState<Guardian | null | undefined>(undefined);

  useEffect(() => {
    supabase
      .from("guardians")
      .select("id, full_name, email, phone")
      .maybeSingle()
      .then(({ data }) => setGuardian((data as Guardian) ?? null));
  }, []);

  if (guardian === undefined) return <Spinner />;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold">{guardian ? "Editar Guardião" : "Escolher um Guardião"}</h1>
        <p className="mt-2 text-ameixa/80">
          O Guardião é quem vai confirmar a sua partida. Ele nunca lê suas mensagens e não será avisado agora: só
          entraremos em contato se for necessário.
        </p>
      </div>
      <PersonForm
        idPrefix="guardian"
        initial={guardian ?? undefined}
        submitLabel="Salvar Guardião"
        onCancel={() => navigate("/painel")}
        onSubmit={async (data) => {
          const { error } = guardian
            ? await supabase.from("guardians").update(data).eq("id", guardian.id)
            : await supabase.from("guardians").insert(data);
          if (error) return "Não conseguimos salvar agora. Tente de novo.";
          navigate("/painel");
          return null;
        }}
      />
    </div>
  );
}
