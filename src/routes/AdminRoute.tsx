import { Outlet } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { AdminNav } from '../components/AdminNav';
import { Alert } from '../components/Alert';
import { useCurrentUserQuery } from '../features/auth/queries';

export function AdminRoute() {
  const { data: user, isLoading, isError, error, refetch } = useCurrentUserQuery();

  if (isLoading) {
    return (
      <div className="card" role="status">
        <p className="muted-text">Đang kiểm tra quyền truy cập...</p>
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

  if (user?.role !== 'ADMIN') {
    return (
      <div className="card">
        <Alert variant="error">Bạn không có quyền truy cập trang này.</Alert>
      </div>
    );
  }

  // This guard is only for display; the backend enforces the role.
  return (
    <div className="dashboard">
      <AdminNav />
      <Outlet />
    </div>
  );
}
