import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';

// Helper: wrap with MemoryRouter so navigate() works
function renderWithAuth(ui, { initialEntries = ['/'] } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  );
}

function TestConsumer() {
  const { isAuthenticated, user, login, logout, register } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'authed' : 'guest'}</span>
      <span data-testid="user-email">{user?.email ?? ''}</span>
      <button onClick={() => login('a@b.com', 'pass')}>login</button>
      <button onClick={() => register('team', 'a@b.com', 'pass')}>register</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts unauthenticated when localStorage is empty', () => {
    renderWithAuth(<TestConsumer />);
    expect(screen.getByTestId('auth-status').textContent).toBe('guest');
  });

  it('starts authenticated when token exists in localStorage', () => {
    localStorage.setItem('hf_token', 'tok123');
    localStorage.setItem('hf_user', JSON.stringify({ email: 'x@y.com' }));
    renderWithAuth(<TestConsumer />);
    expect(screen.getByTestId('auth-status').textContent).toBe('authed');
    expect(screen.getByTestId('user-email').textContent).toBe('x@y.com');
  });

  it('login stores token and user in localStorage', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'jwt-abc', user: { email: 'a@b.com', role: 'admin' } }),
    });

    renderWithAuth(<TestConsumer />);
    await userEvent.click(screen.getByText('login'));

    await waitFor(() => {
      expect(localStorage.getItem('hf_token')).toBe('jwt-abc');
      expect(JSON.parse(localStorage.getItem('hf_user')).email).toBe('a@b.com');
    });
  });

  it('login calls POST /api/auth/login with credentials', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ token: 't', user: { email: 'a@b.com' } }),
    });

    renderWithAuth(<TestConsumer />);
    await userEvent.click(screen.getByText('login'));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/login',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('login throws on non-ok response', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Invalid credentials' }),
    });

    // Consume error from context
    function ErrConsumer() {
      const { login } = useAuth();
      const [err, setErr] = useState('');
      return (
        <div>
          <span data-testid="err">{err}</span>
          <button onClick={() => login('a@b.com', 'wrong').catch((e) => setErr(e.message))}>
            login
          </button>
        </div>
      );
    }

    // Need useState import
    const { useState } = await import('react');
    const { render: r, screen: s } = await import('@testing-library/react');
    r(
      <MemoryRouter>
        <AuthProvider>
          <ErrConsumer />
        </AuthProvider>
      </MemoryRouter>,
    );

    await userEvent.click(s.getByText('login'));
    await waitFor(() => expect(s.getByTestId('err').textContent).toBe('Invalid credentials'));
  });

  it('register calls POST /api/auth/register', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ token: 't', user: { email: 'a@b.com' }, team: { name: 'team' } }),
    });

    renderWithAuth(<TestConsumer />);
    await userEvent.click(screen.getByText('register'));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('logout clears token from localStorage', async () => {
    localStorage.setItem('hf_token', 'tok');
    localStorage.setItem('hf_user', JSON.stringify({ email: 'a@b.com' }));

    renderWithAuth(<TestConsumer />);
    await userEvent.click(screen.getByText('logout'));

    await waitFor(() => {
      expect(localStorage.getItem('hf_token')).toBeNull();
    });
  });
});
