import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyThemeChoice, readThemeChoice, type ThemeChoice } from "@/lib/theme";

const next: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };

const display = {
  system: { icon: Monitor, label: "Theme: follows phone" },
  light: { icon: Sun, label: "Theme: light" },
  dark: { icon: Moon, label: "Theme: dark" },
} as const;

/** Cycles phone setting → light → dark. */
export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  // Read the saved choice after hydration so server and client render the same markup.
  useEffect(() => setChoice(readThemeChoice()), []);

  // While following the phone, react when the phone switches mode.
  useEffect(() => {
    if (choice !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeChoice("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [choice]);

  const { icon: Icon, label } = display[choice];

  return (
    <button
      type="button"
      onClick={() => {
        const chosen = next[choice];
        applyThemeChoice(chosen);
        setChoice(chosen);
      }}
      aria-label={`${label}. Tap to change.`}
      title={label}
      className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-sm active:scale-95"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
