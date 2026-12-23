import { NavLink } from 'react-router-dom';

export function AdminNav() {
  return (
    <nav className="app-nav" aria-label="Điều hướng quản trị">
      <NavLink
        to="/admin/users"
        className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
      >
        Người dùng
      </NavLink>
      <NavLink
        to="/admin/transactions"
        className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
      >
        Giao dịch
      </NavLink>
      <NavLink
        to="/admin/audit-logs"
        className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`.trim()}
      >
        Nhật ký
      </NavLink>
    </nav>
  );
}
