import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useBlocker, useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Checkbox, Field, Input, Modal, Spinner, Textarea } from "@/components/ui";
import { RichEditor } from "@/components/RichEditor";
import { PersonForm } from "@/components/PersonForm";
import { supabase, type Message, type Recipient } from "@/lib/supabase";
import { recipientLabel } from "@/lib/recipient";
import { MAX_CHARS, MAX_MESSAGES, MAX_TESTAMENT, MAX_TITLE, sanitizeMessageHtml } from "@/lib/validation";

const LIMIT_TEXT = "Você atingiu o limite de 3 mensagens do beta.";

export default function MensagemEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();

  const [loaded, setLoaded] = useState(false);
  const [blockedByLimit, setBlockedByLimit] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [title, setTitle] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [initialHtml, setInitialHtml] = useState("");
  const [html, setHtml] = useState("");
  const [chars, setChars] = useState(0);
  const [testament, setTestament] = useState("");
  const [ack, setAck] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const allowLeave = useRef(false);

  useEffect(() => {
    (async () => {
      const r = await supabase.from("recipients").select("id, full_name, email, phone, care_of_name").order("created_at");
      setRecipients((r.data as Recipient[]) ?? []);
      if (isNew) {
        const { count } = await supabase.from("messages").select("id", { count: "exact", head: true });
        if ((count ?? 0) >= MAX_MESSAGES) setBlockedByLimit(true);
      } else {
        const { data } = await supabase
          .from("messages")
          .select("id, title, recipient_id, content_html, testament_note, updated_at")
          .eq("id", id)
          .maybeSingle();
        if (!data) setNotFound(true);
        else {
          const m = data as Message;
          setTitle(m.title);
          setRecipientId(m.recipient_id);
          setInitialHtml(sanitizeMessageHtml(m.content_html));
          setTestament(m.testament_note ?? "");
        }
      }
      setLoaded(true);
    })();
  }, [id, isNew]);

  // Aviso ao sair com alterações não salvas.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && !allowLeave.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state === "blocked") {
      if (window.confirm("Você tem alterações não salvas. Quer sair mesmo assim?")) blocker.proceed();
      else blocker.reset();
    }
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // A primeira leitura do editor vira a referência; qualquer mudança depois dela marca alteração.
  const baseline = useRef<string | null>(null);
  const onEditorChange = useCallback((value: string, length: number) => {
    setHtml(value);
    setChars(length);
    if (baseline.current === null) baseline.current = value;
    else if (value !== baseline.current) setDirty(true);
  }, []);

  function leave() {
    allowLeave.current = true;
    navigate("/painel");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Dê um título à mensagem.";
    if (title.length > MAX_TITLE) next.title = `O título pode ter até ${MAX_TITLE} caracteres.`;
    if (!recipientId) next.recipient = "Escolha quem vai receber.";
    if (chars === 0) next.content = "Escreva a mensagem antes de salvar.";
    if (chars > MAX_CHARS) next.content = "A mensagem passou do limite de 10.000 caracteres.";
    if (testament.length > MAX_TESTAMENT) next.testament = `Use até ${MAX_TESTAMENT} caracteres.`;
    if (!ack) next.ack = "Marque a declaração para salvar.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      title: title.trim(),
      recipient_id: recipientId,
      content_html: sanitizeMessageHtml(html),
      testament_note: testament.trim() || null,
      sensitive_ack_at: new Date().toISOString(),
    };
    setSaving(true);
    const { error } = isNew
      ? await supabase.from("messages").insert(payload)
      : await supabase.from("messages").update(payload).eq("id", id!);
    if (error) {
      setSaving(false);
      setErrors({ form: error.message.includes("Limite") ? LIMIT_TEXT : "Não conseguimos salvar agora. Tente de novo." });
      return;
    }
    await supabase.rpc("record_life_signal");
    setSaving(false);
    leave();
  }

  async function onDelete() {
    const { error } = await supabase.from("messages").delete().eq("id", id!);
    if (error) {
      setConfirmDelete(false);
      setErrors({ form: "Não conseguimos excluir agora. Tente de novo." });
      return;
    }
    leave();
  }

  if (!loaded) return <Spinner />;
  if (notFound)
    return (
      <div className="flex flex-col gap-4">
        <p>Não encontramos esta mensagem.</p>
        <Link to="/painel" className="underline">Voltar ao painel</Link>
      </div>
    );
  if (blockedByLimit)
    return (
      <div className="flex flex-col gap-4">
        <p>{LIMIT_TEXT}</p>
        <Link to="/painel" className="underline">Voltar ao painel</Link>
      </div>
    );

  const overLimit = chars > MAX_CHARS;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">{isNew ? "Guardar uma palavra" : "Editar mensagem"}</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
        <Field label="Título" htmlFor="msg-title" error={errors.title} hint={`${title.length} / ${MAX_TITLE}`}>
          <Input
            id="msg-title"
            value={title}
            maxLength={MAX_TITLE}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
          />
        </Field>

        <Field label="Destinatário" htmlFor="msg-recipient" error={errors.recipient}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="msg-recipient"
              value={recipientId}
              onChange={(e) => {
                setRecipientId(e.target.value);
                setDirty(true);
              }}
              className="min-h-12 w-full rounded-xl border border-borda bg-white px-4 py-3"
            >
              <option value="">Escolha quem vai receber</option>
              {recipients.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.care_of_name ? recipientLabel(r) : `${r.full_name} (${r.email})`}
                </option>
              ))}
            </select>
            <Button type="button" variant="secondary" className="shrink-0" onClick={() => setAddOpen(true)}>
              Adicionar destinatário
            </Button>
          </div>
        </Field>

        <div className="flex flex-col gap-1.5">
          <span id="msg-content-label" className="font-semibold">Mensagem</span>
          <RichEditor initialHtml={initialHtml} onChange={onEditorChange} labelId="msg-content-label" />
          <p className={`text-sm ${overLimit ? "font-bold text-terracota-escuro" : "text-ameixa/70"}`} aria-live="polite">
            {chars.toLocaleString("pt-BR")} / 10.000 caracteres
          </p>
          {errors.content && <p role="alert" className="text-sm font-semibold text-terracota-escuro">{errors.content}</p>}
        </div>

        <Field
          label="Onde está meu testamento e quem procurar (opcional)"
          htmlFor="msg-testament"
          error={errors.testament}
          hint="A Palavra Guardada não substitui testamento. Use este campo para indicar onde ele está e quem a sua família deve procurar."
        >
          <Textarea
            id="msg-testament"
            rows={3}
            maxLength={MAX_TESTAMENT}
            value={testament}
            onChange={(e) => {
              setTestament(e.target.value);
              setDirty(true);
            }}
          />
          <span className="text-sm text-ameixa/70">{testament.length} / {MAX_TESTAMENT}</span>
        </Field>

        <Alert tone="warning">
          Pedidos urgentes, como doação de órgãos, funeral e decisões médicas, não devem ficar só aqui. Converse com sua
          família agora.
        </Alert>
        <Alert tone="warning">Não guarde aqui senhas, dados bancários ou documentos.</Alert>

        <div>
          <Checkbox id="msg-ack" checked={ack} onChange={setAck}>
            Declaro que não incluí senhas, dados bancários, documentos ou informações sigilosas de terceiros.
          </Checkbox>
          {errors.ack && <p role="alert" className="mt-1 text-sm font-semibold text-terracota-escuro">{errors.ack}</p>}
        </div>

        {errors.form && <p role="alert" className="font-semibold text-terracota-escuro">{errors.form}</p>}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving || overLimit}>{saving ? "Salvando..." : "Salvar"}</Button>
          <Button type="button" variant="ghost" onClick={() => navigate("/painel")}>Cancelar</Button>
          {!isNew && (
            <Button type="button" variant="danger" className="sm:ml-auto" onClick={() => setConfirmDelete(true)}>
              Excluir mensagem
            </Button>
          )}
        </div>
      </form>

      <p className="text-sm text-ameixa/70">
        Precisa conversar com alguém? CVV: <a href="tel:188" className="underline">188</a>
      </p>

      <Modal open={addOpen} title="Adicionar destinatário" onClose={() => setAddOpen(false)}>
        <PersonForm
          idPrefix="recipient"
          allowCareOf
          submitLabel="Adicionar"
          onCancel={() => setAddOpen(false)}
          onSubmit={async (data) => {
            const { data: created, error } = await supabase
              .from("recipients")
              .insert(data)
              .select("id, full_name, email, phone, care_of_name")
              .single();
            if (error || !created) return "Não conseguimos salvar agora. Tente de novo.";
            setRecipients((list) => [...list, created as Recipient]);
            setRecipientId((created as Recipient).id);
            setDirty(true);
            setAddOpen(false);
            return null;
          }}
        />
      </Modal>

      <Modal open={confirmDelete} title="Excluir mensagem?" onClose={() => setConfirmDelete(false)}>
        <p className="mb-6">Esta mensagem será apagada e não poderá ser recuperada.</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={onDelete}>Excluir</Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Manter</Button>
        </div>
      </Modal>
    </div>
  );
}
