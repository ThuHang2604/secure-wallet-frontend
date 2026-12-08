import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';

export function AppLayout() {
  const { session, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            <Link to="/dashboard" className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                SW
              </span>
              <span className="brand-name">Secure Wallet</span>
              <span className="brand-badge">Ví mô phỏng</span>
            </Link>

            <nav className="app-nav" aria-label="Điều hướng chính">
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
              >
                Tổng quan
              </NavLink>
              <NavLink
                to="/wallet"
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
              >
                Ví của tôi
              </NavLink>
              <NavLink
                to="/transfer"
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
              >
                Chuyển tiền
              </NavLink>
              <NavLink
                to="/history"
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
              >
                Lịch sử
              </NavLink>
              <NavLink
                to="/profile"
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
              >
                Hồ sơ
              </NavLink>
            </nav>
          </div>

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
