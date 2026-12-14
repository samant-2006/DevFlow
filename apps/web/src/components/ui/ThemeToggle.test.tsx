import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from './ThemeToggle';
import { ThemeProvider } from '@/hooks/useTheme';

describe('ThemeProvider & ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('switches between light and dark themes, updates <html> class, and persists preference', () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    const darkBtn = screen.getByRole('button', { name: 'Dark theme' });
    fireEvent.click(darkBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('devflow_theme')).toBe('dark');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');

    const lightBtn = screen.getByRole('button', { name: 'Light theme' });
    fireEvent.click(lightBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('devflow_theme')).toBe('light');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('restores saved dark theme preference from localStorage on mount', () => {
    window.localStorage.setItem('devflow_theme', 'dark');

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
