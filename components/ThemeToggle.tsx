'use client';

import { Sun, Moon } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to White Theme' : 'Switch to Black Theme'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold transition-all
        border-slate-200 bg-white/80 text-slate-700 hover:border-blue-400 hover:text-blue-700
        dark:border-slate-700 dark:bg-slate-900/90 dark:text-cyan-300 dark:hover:border-cyan-400 dark:hover:text-cyan-200 shadow-xs"
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-amber-400" />
          <span className="hidden xl:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-indigo-600" />
          <span className="hidden xl:inline">Dark</span>
        </>
      )}
    </button>
  );
}
