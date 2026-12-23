import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import type { UserRole } from '../api/types';
import { Alert } from '../components/Alert';
import { useCurrentUserQuery } from '../features/auth/queries';

const ROLE_LABELS: Record<UserRole, string> = {
  USER: 'Người dùng',
  ADMIN: 'Quản trị viên',
};

export function DashboardPage() {
  const { data: user, isLoading, isError, error, refetch } = useCurrentUserQuery();

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Tổng quan tài khoản</h1>
          <p className="page-subtitle">Thông tin xác thực từ hệ thống Secure Wallet</p>
        </div>
      </div>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải thông tin tài khoản...</p>
        </div>
      ) : null}

      {isError ? (
        <div className="card stack-sm">
          <Alert variant="error">{getErrorMessage(error)}</Alert>
          <div>
            <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
              Thử lại
            </button>
          </div>
        </div>
      ) : null}

      {user ? (
        <div className="card">
          <h2 className="card-title">Hồ sơ người dùng</h2>
          <dl className="profile-grid">
            <div className="profile-item">
              <dt>Tên đăng nhập</dt>
              <dd>{user.username}</dd>
            </div>
            <div className="profile-item">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="profile-item">
              <dt>Vai trò</dt>
              <dd>
                <span className="role-pill">
                  {ROLE_LABELS[user.role]} ({user.role})
                </span>
              </dd>
            </div>
          </dl>
        </div>
      ) : null}

      <div className="card card-subtle dashboard-quick-link">
        <div>
          <h2 className="card-title">Ví điện tử VND</h2>
          <p className="muted-text">Kiểm tra số dư và trạng thái ví hiện tại của bạn.</p>
        </div>
        <Link to="/wallet" className="btn btn-primary btn-link">
          Xem ví của tôi
        </Link>
      </div>

      {user?.role === 'ADMIN' ? (
        <div className="card card-subtle dashboard-quick-link">
          <div>
            <h2 className="card-title">Quản trị hệ thống</h2>
          </div>
          <Link to="/admin/users" className="btn btn-primary btn-link">
            Quản lý người dùng
          </Link>
        </div>
      ) : null}

      <div className="card card-subtle">
        <p className="muted-text">
          Lưu ý bảo mật: Phiên đăng nhập chỉ được lưu tạm thời trong bộ nhớ trình duyệt (không lưu
          vào localStorage). Khi tải lại trang hoặc khi token hết hạn, bạn sẽ cần đăng nhập lại.
        </p>
      </div>
    </section>
  );
}
