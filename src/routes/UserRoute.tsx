import { Navigate, Outlet } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { Alert } from '../components/Alert';
import { useCurrentUserQuery } from '../features/auth/queries';

export function UserRoute() {
  const { data: user, isLoading, isError, error, refetch } = useCurrentUserQuery();

  if (isLoading) {
    return (
      <div className="card" role="status">
        <p className="muted-text">Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card stack-sm">
        <Alert variant="error">{getErrorMessage(error)}</Alert>
        <div>
          <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  // Admins have no wallet screens. This is only for display; the backend enforces access.
  if (user?.role === 'ADMIN') {
    return <Navigate to="/admin/users" replace />;
  }

  return <Outlet />;
}
