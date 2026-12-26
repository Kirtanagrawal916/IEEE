import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {}
});

function applyThemeClasses(nextTheme) {
  const root = document.documentElement;
  const body = document.body;
  if (nextTheme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    body.classList.add('dark');
    body.classList.remove('light');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
    body.classList.add('light');
    body.classList.remove('dark');
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem('herearn_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // fallback
    }
    return 'light';
  });

  const themeRef = useRef(theme);
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeClasses(theme);
    try {
      localStorage.setItem('herearn_theme', theme);
    } catch (err) {
      console.warn('[ThemeContext] Storage warning:', err);
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const applyWithSmoothTransition = useCallback((nextTheme, event) => {
    if (nextTheme === themeRef.current) return;

    const root = document.documentElement;
    const body = document.body;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setThemeState(nextTheme);
      return;
    }

    // Use View Transitions API for a silky circular reveal radiating from the toggle trigger
    if (typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
      const x = typeof event?.clientX === 'number' && event.clientX > 0 ? event.clientX : window.innerWidth - 60;
      const y = typeof event?.clientY === 'number' && event.clientY > 0 ? event.clientY : 40;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => {
            setThemeState(nextTheme);
          });
          applyThemeClasses(nextTheme);
        });

        transition.ready
          .then(() => {
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 420,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {});

        transition.finished.catch(() => {});
        return;
      } catch {
        // Fall through to CSS transition fallback
      }
    }

    // Synchronized CSS transition fallback:
    // 1. Add transition class and flush styles so starting colors are locked in
    // 2. Flip theme classes so every color/border/shadow eases smoothly
    // 3. Remove transition class only after the full duration completes
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }

    root.classList.add('theme-transition');
    body.classList.add('theme-transition');
    void root.offsetHeight;

    setThemeState(nextTheme);

    transitionTimerRef.current = setTimeout(() => {
      root.classList.remove('theme-transition');
      body.classList.remove('theme-transition');
      transitionTimerRef.current = null;
    }, 420);
  }, []);

  const setTheme = useCallback((valueOrUpdater, event) => {
    const nextTheme =
      typeof valueOrUpdater === 'function' ? valueOrUpdater(themeRef.current) : valueOrUpdater;
    if (nextTheme === 'dark' || nextTheme === 'light') {
      applyWithSmoothTransition(nextTheme, event);
    }
  }, [applyWithSmoothTransition]);

  const toggleTheme = useCallback((event) => {
    const nextTheme = themeRef.current === 'dark' ? 'light' : 'dark';
    applyWithSmoothTransition(nextTheme, event);
  }, [applyWithSmoothTransition]);

  const isDark = theme === 'dark';

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export default ThemeContext;
