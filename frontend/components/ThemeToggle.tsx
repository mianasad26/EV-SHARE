"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export default function ThemeToggle({
  compact = false,
  className = ""
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-panel text-xs font-semibold text-[var(--ev-text)] transition hover:border-lime/60 touch-manipulation ${
        compact ? "h-9 w-9 sm:w-auto sm:px-3" : "px-3.5 py-2"
      } ${className}`}
    >
      {isDark ? (
        <Sun size={15} className="text-[#D4F936]" />
      ) : (
        <Moon size={15} className="text-[#4D7C0F]" />
      )}
      <span className={compact ? "hidden sm:inline" : ""}>
        {isDark ? "Light" : "Dark"}
      </span>
    </button>
  );
}
