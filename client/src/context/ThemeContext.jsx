import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext();

const THEMES = [
  { id: 'dark',     label: 'Dark',     icon: '🌙', accent: '#6366f1' },
  { id: 'light',    label: 'Light',    icon: '☀️', accent: '#6366f1' },
  { id: 'beach',    label: 'Beach',    icon: '🏖️', accent: '#0ea5e9' },
  { id: 'mountain', label: 'Mountain', icon: '⛰️', accent: '#059669' },
];

const VALID_IDS = new Set(THEMES.map(t => t.id));
const DEFAULT_THEME = 'dark';

/** Return a validated theme id, falling back to DEFAULT_THEME. */
const validTheme = (v) => (typeof v === 'string' && VALID_IDS.has(v) ? v : DEFAULT_THEME);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      return validTheme(localStorage.getItem('tripee-theme'));
    } catch {
      return DEFAULT_THEME;
    }
  });

  const setTheme = useCallback((t) => {
    const safe = validTheme(t);
    setThemeState(safe);
    try { localStorage.setItem('tripee-theme', safe); } catch {}
  }, []);

  // Keep the DOM attribute in sync — but the blocking script in index.html
  // already handles the first paint so there is no visible flash.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const cycleTheme = useCallback(() => {
    const idx = THEMES.findIndex(t => t.id === theme);
    setTheme(THEMES[(idx + 1) % THEMES.length].id);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
