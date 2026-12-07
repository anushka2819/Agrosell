import {useContext, useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {UserContext} from '../UserContext.jsx';
import './SettingsMenu.css';

function closeLanguageToolbar() {
  const toolbar = document.querySelector('.language-toolbar');
  if (!toolbar) return;

  toolbar.classList.remove('language-toolbar-open');
  toolbar.setAttribute('aria-hidden', 'true');
}

export default function SettingsMenu() {
  const {user} = useContext(UserContext);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [theme, setTheme] = useState(() => (
    localStorage.getItem('agrosell-theme') === 'dark' ? 'dark' : 'light'
  ));

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    localStorage.setItem('agrosell-theme', theme);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#111a14' : '#173c2b');
  }, [theme]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      const toolbar = document.querySelector('.language-toolbar');
      if (menuRef.current?.contains(event.target) || toolbar?.contains(event.target)) return;

      setIsOpen(false);
      closeLanguageToolbar();
    }

    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;

      setIsOpen(false);
      closeLanguageToolbar();
      triggerRef.current?.focus();
    }

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      closeLanguageToolbar();
    };
  }, []);

  function toggleLanguageToolbar() {
    const toolbar = document.querySelector('.language-toolbar');
    if (!toolbar) {
      console.error('Language selector is missing from the page.');
      return;
    }

    const showToolbar = !toolbar.classList.contains('language-toolbar-open');
    toolbar.classList.toggle('language-toolbar-open', showToolbar);
    toolbar.setAttribute('aria-hidden', String(!showToolbar));
    setIsOpen(false);
  }

  function toggleMenu() {
    closeLanguageToolbar();
    setIsOpen((open) => !open);
  }

  return (
    <div className="settings-menu" ref={menuRef}>
      <button
        ref={triggerRef}
        className="settings-menu-trigger"
        type="button"
        aria-label={isOpen ? 'Close settings and profile menu' : 'Open settings and profile menu'}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'settings-menu-panel' : undefined}
        onClick={toggleMenu}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        <span className="settings-menu-label">{user?.name || 'Menu'}</span>
      </button>

      {isOpen && (
        <div className="settings-menu-panel" id="settings-menu-panel">
          <Link className="settings-menu-item" to={user ? '/account' : '/login'} onClick={() => setIsOpen(false)}>
            <span>{user ? 'Profile' : 'Log in'}</span>
          </Link>
          <Link className="settings-menu-item" to="/vendor" onClick={() => setIsOpen(false)}>
            <span>Marketplace</span>
          </Link>
          <button className="settings-menu-item" type="button" onClick={toggleLanguageToolbar}>
            <span>Language</span>
            <span className="settings-menu-value">Choose</span>
          </button>
          <button
            className="settings-menu-item"
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          >
            <span>Theme</span>
            <span className="settings-menu-value">{theme === 'dark' ? 'Dark' : 'Normal'}</span>
          </button>
          <Link className="settings-menu-item" to="/helpline" onClick={() => setIsOpen(false)}>
            <span>Contact us</span>
          </Link>
          <div className="settings-menu-divider" />
          {user?.role === 'vendor' && (
            <Link className="settings-menu-item" to="/account/bookings" onClick={() => setIsOpen(false)}>
              <span>My bookings</span>
            </Link>
          )}
          {user?.role === 'farmer' && (
            <Link className="settings-menu-item" to="/account/places" onClick={() => setIsOpen(false)}>
              <span>My store</span>
            </Link>
          )}
          {user?.role === 'farmer' && (
            <Link className="settings-menu-item" to="/account/bookings" onClick={() => setIsOpen(false)}>
              <span>Orders received</span>
            </Link>
          )}
          {user?.role === 'delivery' && (
            <Link className="settings-menu-item" to="/delivery" onClick={() => setIsOpen(false)}>
              <span>Delivery dashboard</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
