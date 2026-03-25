import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import './AppShell.css';

const NAV_LINKS = [
  { to: '/', label: 'Dashboard', icon: '⊞', end: true },
  { to: '/tickets', label: 'Tickets', icon: '🎫' },
  { to: '/team', label: 'Team', icon: '👥' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar${sidebarOpen ? ' sidebar--open' : ''}`} aria-label="Main navigation">
        <div className="sidebar__header">
          <span className="sidebar__logo">HelpForge</span>
          <button
            className="sidebar__close"
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar__nav">
          {NAV_LINKS.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="sidebar__link-icon" aria-hidden="true">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="sidebar__footer">
            <span className="sidebar__user" title={user.email}>
              {user.email}
            </span>
            <button className="sidebar__logout" onClick={logout}>
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Main area */}
      <div className="main-area">
        {/* Header */}
        <header className="top-header">
          <button
            className="header__menu-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            ☰
          </button>
          <div className="header__title">HelpForge</div>
          <div className="header__actions">
            <button
              className="header__theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? '🌙' : '☀'}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
