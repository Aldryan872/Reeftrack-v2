'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { Toaster } from 'sonner';

interface ThemeContextValue {
  darkMode: boolean;
  setDarkMode: (next: boolean) => void;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  darkMode: false,
  setDarkMode: () => {},
  toggleDarkMode: () => {},
});

export function useThemeMode() {
  return useContext(ThemeContext);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [darkMode, setDarkModeState] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('reeftrack_theme');
      if (saved === 'dark') {
        setDarkModeState(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  const setDarkMode = (next: boolean) => {
    setDarkModeState(next);
    try {
      window.localStorage.setItem('reeftrack_theme', next ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors
    }
    document.documentElement.classList.toggle('dark', next);
  };

  const toggleDarkMode = () => setDarkMode(!darkMode);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={{ darkMode, setDarkMode, toggleDarkMode }}>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={150}>
            {children}
            <Toaster
              richColors
              position="top-right"
              toastOptions={{
                style: {
                  fontFamily: 'var(--font-sans)',
                  borderRadius: '0.625rem',
                },
              }}
            />
          </TooltipProvider>
        </MotionConfig>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
