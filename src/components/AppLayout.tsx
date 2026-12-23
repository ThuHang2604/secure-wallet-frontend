import { Link, NavLink, Outlet } from 'react-router-dom';
import type { UserRole } from '../api/types';
import { useAuth } from '../features/auth/auth-context';
import { useCurrentUserQuery } from '../features/auth/queries';
import { NavIcon, type NavIconName } from './NavIcon';

interface NavItem {
  to: string;
  label: string;
  icon: NavIconName;
}

const PROFILE_ITEM: NavItem = { to: '/profile', label: 'Hồ sơ', icon: 'profile' };

const NAV_ITEMS: Record<UserRole, NavItem[]> = {
  USER: [
    { to: '/dashboard', label: 'Tổng quan', icon: 'home' },
    { to: '/wallet', label: 'Ví của tôi', icon: 'wallet' },
    { to: '/transfer', label: 'Chuyển tiền', icon: 'transfer' },
    { to: '/history', label: 'Lịch sử', icon: 'history' },
    PROFILE_ITEM,
  ],
  ADMIN: [
    { to: '/admin/users', label: 'Người dùng', icon: 'users' },
    { to: '/admin/transactions', label: 'Giao dịch', icon: 'transactions' },
    { to: '/admin/audit-logs', label: 'Nhật ký', icon: 'audit' },
    PROFILE_ITEM,
  ],
};

export function AppLayout() {
  const { session, logout } = useAuth();
  const { data: user } = useCurrentUserQuery();
  const isAdmin = user?.role === 'ADMIN';
  // Until the role is known, show only what every role may use.
  const navItems = user ? NAV_ITEMS[user.role] : [PROFILE_ITEM];

  return (
    <div className={`app-shell ${isAdmin ? 'app-shell-admin' : ''}`.trim()}>
      <header className="app-header">
        <Link to="/dashboard" className="brand-link">
          <span className="brand-mark" aria-hidden="true">
            SW
          </span>
          <span className="brand-name">Secure Wallet</span>
          <span className="brand-badge">{isAdmin ? 'Quản trị' : 'Ví mô phỏng'}</span>
        </Link>

        <nav className="app-nav" aria-label="Điều hướng chính">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-account">
          {session ? (
            <span className="header-user" title={session.email}>
              @{session.username}
            </span>
          ) : null}
          <button type="button" className="btn btn-logout" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
