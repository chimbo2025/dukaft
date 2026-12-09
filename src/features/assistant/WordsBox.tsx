/**
 * Writing an entry in words on the phone (docs/07-ai-model.md). Only on a
 * linked phone whose package includes the assistant: the sentence goes to the
 * server's reader, and the normal form opens filled in. Offline, the box says
 * so; the forms work as always.
 */
import { MessageSquareText } from "lucide-react";
import { useState, type FormEvent } from "react";
import { TextInput } from "@/components/form";
import { sw } from "@/i18n/sw";
import type { DraftAnswer } from "@/sync/engine";
import { syncErrorText } from "@/sync/errors";
import { useSync } from "@/sync/provider";

export type WordsDraft = { text: string; answer: DraftAnswer };

export function WordsBox({ onDraft }: { onDraft: (draft: WordsDraft) => void }) {
  const { engine, link } = useSync();
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (!link || (link.package && !link.package.features.includes("assistant"))) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const sentence = text.trim();
    if (!sentence) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setMessage(sw.assistant.offline);
      return;
    }
    setBusy(true);
    try {
      const result = await engine.draft(sentence);
      if (!result.ok) {
        setMessage(result.error === "offline" ? sw.assistant.offline : syncErrorText(result.error));
      } else if (!result.value.entry.type) {
        setMessage(sw.assistant.notUnderstood);
      } else {
        setMessage(undefined);
        onDraft({ text: sentence, answer: result.value });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="sheet mt-4 rounded-3xl p-4">
      <label
        htmlFor="words"
        className="flex items-center gap-2 text-base font-bold text-foreground"
      >
        <MessageSquareText className="h-5 w-5 text-primary" aria-hidden />
        {sw.assistant.open}
      </label>
      <p className="mt-1 text-sm text-muted-foreground">{sw.assistant.hint}</p>
      <div className="mt-3 flex gap-2">
        <TextInput
          id="words"
          value={text}
          maxLength={300}
          onChange={(e) => setText(e.target.value)}
          placeholder="nimeuza sukari 3000"
          className="min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={busy}
          className="shrink-0 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy ? sw.assistant.reading : sw.assistant.read}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-3 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {message}
        </p>
      )}
    </form>
  );
}
