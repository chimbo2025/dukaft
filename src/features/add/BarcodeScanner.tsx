import { ScanLine, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sw } from "@/i18n/sw";

/** The browser's own detector, where it exists (Chrome on Android); docs/13-barcodes.md. */
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = new (options?: { formats?: string[] }) => Detector;

function detectorClass(): DetectorClass | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector ?? null;
}

/** Whether this phone can scan with its camera. The button is hidden when it cannot. */
export function canScan(): boolean {
  return (
    detectorClass() !== null &&
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

/** A button that opens the camera; `onCode` gets the first code it reads. */
export function ScanButton({
  onCode,
  className,
}: {
  onCode: (code: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [can, setCan] = useState(false);
  useEffect(() => setCan(canScan()), []);
  if (!can) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-muted px-4 text-sm font-bold text-foreground"
        }
      >
        <ScanLine className="h-5 w-5" aria-hidden />
        {sw.barcode.scan}
      </button>
      {open && (
        <Scanner
          onClose={() => setOpen(false)}
          onCode={(code) => {
            setOpen(false);
            onCode(code);
          }}
        />
      )}
    </>
  );
}

function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const Detector = detectorClass();
    async function start() {
      try {
        if (!Detector) throw new Error("no detector");
        const detector = new Detector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const look = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            const code = found[0]?.rawValue;
            if (code) {
              onCode(code);
              return;
            }
          } catch {
            // a frame that cannot be read is skipped
          }
          timer = setTimeout(look, 250);
        };
        void look();
      } catch {
        if (!stopped) setProblem(true);
      }
    }
    void start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // onCode is stable enough for one scan: a new closure must not restart the camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={sw.barcode.scanTitle}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
    >
      <div className="flex items-center justify-between p-4">
        <p className="text-base font-bold">{sw.barcode.scanTitle}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label={sw.common.cancel}
          className="grid h-12 w-12 place-items-center rounded-full bg-white/15"
        >
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>
      {problem ? (
        <p className="m-6 text-base">{sw.barcode.cameraProblem}</p>
      ) : (
        <>
          <video ref={video} playsInline muted className="min-h-0 flex-1 object-cover" />
          <p className="p-4 text-center text-sm">{sw.barcode.aim}</p>
        </>
      )}
    </div>
  );
}
