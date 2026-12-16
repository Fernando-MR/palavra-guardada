import { Button } from "./ui";

/**
 * Aviso de erro comum no e-mail ("Você quis dizer ...@gmail.com?").
 * Só troca o e-mail se a pessoa clicar em corrigir.
 */
export function EmailSuggestion({
  suggestion,
  onAccept,
  onKeep,
}: {
  suggestion: string;
  onAccept: () => void;
  onKeep: () => void;
}) {
  return (
    <div role="alert" className="rounded-xl border border-terracota/40 bg-pessego/40 p-3 text-sm">
      <p>
        Você quis dizer <strong className="break-all">{suggestion}</strong>?
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" className="min-h-9 px-3 py-1.5 text-sm" onClick={onAccept}>
          Sim, corrigir
        </Button>
        <Button type="button" variant="ghost" className="min-h-9 px-3 py-1.5 text-sm" onClick={onKeep}>
          Não, está certo
        </Button>
      </div>
    </div>
  );
}
