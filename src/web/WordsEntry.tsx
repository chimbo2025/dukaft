/**
 * Writing an entry in words (docs/07-ai-model.md). The server's reader turns
 * the sentence into a draft; the normal add form then opens filled in, and
 * nothing is saved until the person presses save.
 */
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { TextInput } from "@/components/form";
import { DraftNotes } from "@/features/assistant/DraftNotes";
import { sw } from "@/i18n/sw";
import { messagesOf, request, type DraftAnswer, type WebShop, type WordsDraft } from "./api";
import { RecordForm } from "./RecordForm";
import { ErrorBox, WebButton } from "./ui";

export function WordsEntry({ shop, onDone }: { shop: WebShop; onDone: () => void }) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<WordsDraft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const read = useMutation({
    mutationFn: (sentence: string) =>
      request<DraftAnswer>(`shops/${shop.id}/draft`, { body: { text: sentence } }),
    onSuccess: (answer, sentence) => {
      if (!answer.entry.type) {
        setErrors([sw.assistant.notUnderstood]);
        return;
      }
      setErrors([]);
      setDraft({ text: sentence, answer });
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  if (draft) {
    return (
      <div>
        <DraftNotes text={draft.text} answer={draft.answer} />
        <RecordForm shop={shop} draft={draft} onDone={onDone} />
        <WebButton className="mt-3" onClick={() => setDraft(null)}>
          {sw.assistant.again}
        </WebButton>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (text.trim()) read.mutate(text.trim());
      }}
    >
      <label htmlFor="words" className="block text-sm text-muted-foreground">
        {sw.assistant.label}
      </label>
      <TextInput
        id="words"
        className="mt-1"
        value={text}
        maxLength={300}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        placeholder="nimeuza sukari 3000 kwa mpesa"
      />
      <p className="mt-2 text-sm text-muted-foreground">{sw.assistant.hint}</p>
      <ErrorBox messages={errors} />
      <WebButton type="submit" variant="primary" className="mt-4" disabled={read.isPending}>
        {read.isPending ? sw.assistant.reading : sw.assistant.read}
      </WebButton>
    </form>
  );
}
