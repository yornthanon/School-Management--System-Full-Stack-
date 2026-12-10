import {createContext, useContext, useEffect, useState} from 'react';

type Theme = 'light';

const THEME_KEY = 'school-theme';

// Initialize theme from localStorage on first load
const initialTheme: Theme = typeof window !== 'undefined'
  ? (localStorage.getItem(THEME_KEY) as Theme | 'light')
  : 'light';

// Store theme on html element
const applyTheme = (theme: Theme) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(THEME_KEY, theme);
  document.documentElement.classList.remove('dark');
};

// Theme context
const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
} | undefined>(undefined);

export function ThemeProvider({children}: {children}) {
  const [theme, setThemeState] = useState<Theme>('light');

  const setTheme = (next: Theme) => {
    setThemeState(next);
    applyTheme(next);
  };

  const toggleTheme = () => {
    setTheme('light');
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{theme, setTheme, toggleTheme}}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
