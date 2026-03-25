import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Register from './Register';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <ThemeProvider>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Register page', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders team name, email, password fields and submit button', () => {
    renderRegister();
    expect(screen.getByLabelText(/team name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('submits POST /api/auth/register with team_name, email, password', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        token: 'tok',
        user: { email: 'admin@acme.com', role: 'admin' },
        team: { name: 'Acme' },
      }),
    });

    renderRegister();
    await userEvent.type(screen.getByLabelText(/team name/i), 'Acme');
    await userEvent.type(screen.getByLabelText(/email/i), 'admin@acme.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret1');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            team_name: 'Acme',
            email: 'admin@acme.com',
            password: 'secret1',
          }),
        }),
      );
    });
  });

  it('shows error message on registration failure', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Email already registered' }),
    });

    renderRegister();
    await userEvent.type(screen.getByLabelText(/team name/i), 'Acme');
    await userEvent.type(screen.getByLabelText(/email/i), 'taken@acme.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret1');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Email already registered');
    });
  });

  it('shows link to login page', () => {
    renderRegister();
    const link = screen.getByRole('link', { name: /sign in/i });
    expect(link.getAttribute('href')).toBe('/login');
  });
});
