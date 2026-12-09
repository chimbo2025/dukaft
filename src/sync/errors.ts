import { recordErrorText, serverErrorText, sw } from "@/i18n/sw";

/** Words for a sync error code: sync's own, then the server's, then the record checks'. */
export function syncErrorText(code: string): string {
  return (
    sw.sync.errors[code] ??
    serverErrorText[code] ??
    (recordErrorText as Record<string, string>)[code] ??
    serverErrorText["unknown"]!
  );
}
