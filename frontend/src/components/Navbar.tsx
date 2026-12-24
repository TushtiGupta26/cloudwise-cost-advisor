import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Cloud,
  Menu,
  X,
  Moon,
  Sun,
  LogOut,
  LogIn,
  Bookmark,
  GitCompare,
  BookOpen,
  Calculator,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => !document.documentElement.classList.contains('light'));

  const toggleTheme = () => {
    const html = document.documentElement;
    if (html.classList.contains('light')) {
      html.classList.remove('light');
      html.classList.add('dark');
      setIsDark(true);
    } else {
      html.classList.remove('dark');
      html.classList.add('light');
      setIsDark(false);
    }
  };

  const links = [
    { to: '/', label: 'Advisor', icon: Calculator, end: true },
    { to: '/scenarios', label: 'Saved', icon: Bookmark },
    { to: '/compare', label: 'Compare', icon: GitCompare },
    { to: '/how-we-decide', label: 'How We Decide', icon: BookOpen },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors min-h-[40px] ${
      isActive
        ? 'bg-[var(--color-brand-soft)] text-[var(--color-brand)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight text-[var(--text-primary)]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
            <Cloud className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-base">CloudWise</span>
            <span className="block text-[11px] font-normal text-[var(--text-muted)]">ABES Cloud Advisor</span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {links.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary !min-h-[40px] !px-2.5"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="max-w-[140px] truncate rounded-lg border border-[var(--border-color)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                {user.name}
              </span>
              <button type="button" onClick={logout} className="btn-secondary !min-h-[40px] !px-3 text-sm">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log out
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary !min-h-[40px] !px-3.5 text-sm">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Log in
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary !min-h-[40px] !px-2.5"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="btn-secondary !min-h-[40px] !px-2.5"
            aria-expanded={open}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile nav drawer */}
      {open && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--border-color)] bg-[var(--bg-surface)] px-4 pb-4 pt-2 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 border-t border-[var(--border-color)] pt-2">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-[var(--text-muted)]">{user.email}</span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setOpen(false);
                    }}
                    className="btn-secondary !min-h-[40px] text-sm"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  Log in / Sign up
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
