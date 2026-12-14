import { useEffect } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import Underline from "@tiptap/extension-underline";
import HardBreak from "@tiptap/extension-hard-break";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { sanitizeMessageHtml } from "@/lib/validation";

/** Editor com SOMENTE negrito, itálico e sublinhado. Sem imagens, links ou listas. */
export function RichEditor({
  initialHtml,
  onChange,
  labelId,
}: {
  initialHtml: string;
  onChange: (html: string, plainLength: number) => void;
  labelId: string;
}) {
  const editor = useEditor({
    extensions: [
      Document,
      Paragraph,
      Text,
      Bold,
      Italic,
      Underline,
      HardBreak,
      UndoRedo,
      Placeholder.configure({ placeholder: "Escreva aqui as suas palavras..." }),
    ],
    content: sanitizeMessageHtml(initialHtml),
    editorProps: {
      attributes: { "aria-labelledby": labelId, "aria-multiline": "true", role: "textbox" },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML(), e.getText({ blockSeparator: "\n" }).length),
  });

  useEffect(() => {
    if (editor) onChange(editor.getHTML(), editor.getText({ blockSeparator: "\n" }).length);
    // Apenas na criação do editor, para o contador já começar certo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
    }),
  });

  const btn = (active: boolean) =>
    `min-h-11 min-w-11 rounded-lg px-3 font-semibold ${active ? "bg-pessego" : "hover:bg-ameixa/5"}`;

  return (
    <div className="rounded-xl border border-borda bg-white focus-within:border-terracota">
      <div role="toolbar" aria-label="Formatação" className="flex gap-1 border-b border-borda p-1.5">
        <button type="button" aria-label="Negrito" aria-pressed={state?.bold} className={btn(!!state?.bold)}
          onClick={() => editor?.chain().focus().toggleBold().run()}>
          <b>N</b>
        </button>
        <button type="button" aria-label="Itálico" aria-pressed={state?.italic} className={btn(!!state?.italic)}
          onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <i>I</i>
        </button>
        <button type="button" aria-label="Sublinhado" aria-pressed={state?.underline} className={btn(!!state?.underline)}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}>
          <u>S</u>
        </button>
      </div>
      <EditorContent editor={editor} className="editor-content" />
    </div>
  );
}
