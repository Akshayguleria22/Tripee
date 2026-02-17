import { useTheme } from '../../context/ThemeContext';
import { motion } from 'framer-motion';

export default function ThemeSwitcher({ compact = false }) {
  const { theme, setTheme, themes } = useTheme();

  if (compact) {
    return (
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
        {themes.map((t) => (
          <button
            key={t.id}
            onClick={() => setTheme(t.id)}
            className={`
              relative p-2 rounded-lg text-sm transition-all
              ${theme === t.id ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'}
            `}
            title={t.label}
          >
            {theme === t.id && (
              <motion.div
                layoutId="theme-indicator"
                className="absolute inset-0 bg-[var(--primary)] rounded-lg"
                transition={{ type: 'spring', duration: 0.4 }}
              />
            )}
            <span className="relative z-10">{t.icon}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {themes.map((t) => (
        <button
          key={t.id}
          onClick={() => setTheme(t.id)}
          className={`
            relative flex items-center gap-3 p-4 rounded-xl
            border transition-all duration-200
            ${theme === t.id
              ? 'bg-[var(--primary)]/10 border-[var(--primary)] shadow-[var(--shadow-glow)]'
              : 'bg-[var(--glass-bg)] border-[var(--glass-border)] hover:border-[var(--primary)]/50'}
          `}
        >
          <span className="text-2xl">{t.icon}</span>
          <div className="text-left">
            <p className="font-medium text-sm text-[var(--text)]">{t.label}</p>
            <p className="text-xs text-[var(--text-muted)]">{t.id} mode</p>
          </div>
          {theme === t.id && (
            <motion.div
              layoutId="theme-check"
              className="absolute right-3 w-5 h-5 rounded-full bg-[var(--primary)] flex items-center justify-center"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6L5 9L10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </motion.div>
          )}
        </button>
      ))}
    </div>
  );
}
