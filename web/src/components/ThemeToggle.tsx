import { Moon, Sun } from "lucide-react";
import type { ThemeMode } from "../types/spotin";

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-all duration-150 hover:border-[var(--accent)]/50 hover:bg-[var(--surface-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] shrink-0"
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px] text-[var(--text)]" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px] text-[var(--text)]" aria-hidden="true" />
      )}
    </button>
  );
}
