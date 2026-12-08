import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';

export function AppLayout() {
  const { session, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <Link to="/dashboard" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              SW
            </span>
            <span className="brand-name">Secure Wallet</span>
            <span className="brand-badge">Ví mô phỏng</span>
          </Link>

          <div className="header-actions">
            {session ? (
              <span className="header-user" title={session.email}>
                @{session.username}
              </span>
            ) : null}
            <button type="button" className="btn btn-secondary" onClick={logout}>
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
