import { sw } from "@/i18n/sw";
import type { DraftAnswer } from "@/sync/engine";

/** Above a form filled from words: the sentence, and what the reader was unsure of. */
export function DraftNotes({ text, answer }: { text: string; answer: DraftAnswer }) {
  const missing = answer.missing.map((m) => sw.assistant.missingNames[m] ?? m);
  return (
    <div className="mb-3 space-y-2 rounded-[18px] bg-muted p-3 text-sm" data-testid="draft-notes">
      <p className="font-semibold text-foreground">{sw.assistant.fromWords(text)}</p>
      <p className="text-muted-foreground">{sw.assistant.check}</p>
      {!answer.sure && missing.length === 0 && (
        <p className="font-semibold text-deni">{sw.assistant.guessed}</p>
      )}
      {missing.length > 0 && (
        <p className="font-semibold text-deni">{sw.assistant.missing(missing)}</p>
      )}
      {answer.newCustomerName && (
        <p className="font-semibold text-deni">
          {sw.assistant.newCustomer(answer.newCustomerName)}
        </p>
      )}
    </div>
  );
}
