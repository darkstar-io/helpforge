import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AppShell from './AppShell';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';

function renderShell(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('AppShell', () => {
  it('renders the sidebar with navigation links', () => {
    renderShell();
    expect(screen.getByRole('complementary', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Tickets')).toBeInTheDocument();
    expect(screen.getByText('Team')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders the top header with theme toggle button', () => {
    renderShell();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByLabelText(/switch to dark mode/i)).toBeInTheDocument();
  });

  it('theme toggle button calls toggleTheme', async () => {
    renderShell();
    const btn = screen.getByLabelText(/switch to dark mode/i);
    await userEvent.click(btn);
    expect(localStorage.getItem('hf_theme')).toBe('dark');
  });

  it('mobile menu toggle shows sidebar', async () => {
    renderShell();
    const toggle = screen.getByLabelText(/open navigation/i);
    await userEvent.click(toggle);
    const sidebar = screen.getByRole('complementary');
    expect(sidebar.className).toContain('sidebar--open');
  });

  it('close button hides sidebar on mobile', async () => {
    renderShell();
    await userEvent.click(screen.getByLabelText(/open navigation/i));
    await userEvent.click(screen.getByLabelText(/close navigation/i));
    const sidebar = screen.getByRole('complementary');
    expect(sidebar.className).not.toContain('sidebar--open');
  });

  it('Dashboard link has active class when on /', () => {
    renderShell(['/']);
    const dashLink = screen.getByText('Dashboard').closest('a');
    expect(dashLink.className).toContain('sidebar__link--active');
  });

  it('Tickets link does not have active class when on /', () => {
    renderShell(['/']);
    const ticketsLink = screen.getByText('Tickets').closest('a');
    expect(ticketsLink.className).not.toContain('sidebar__link--active');
  });
});
