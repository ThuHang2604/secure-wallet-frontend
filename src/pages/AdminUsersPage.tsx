import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { AdminUserItem, WalletStatus } from '../api/types';
import { AdminLockForm } from '../components/AdminLockForm';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { Icon } from '../components/Icon';
import { useAdminUsersQuery, type AdminLockTarget } from '../features/admin/queries';
import { formatDateTime } from '../utils/formatDateTime';

const PAGE_SIZE = 20;

function WalletStatusBadge({ status }: { status: WalletStatus | null | undefined }) {
  if (status == null) {
    return <>—</>;
  }

  const isActive = status === 'ACTIVE';
  return (
    <span className={`status-badge ${isActive ? 'status-badge-active' : 'status-badge-locked'}`}>
      {isActive ? 'Hoạt động' : 'Đã khóa'}
    </span>
  );
}

function AdminUserRow({
  user,
  onOpenAction,
}: {
  user: AdminUserItem;
  onOpenAction: (target: AdminLockTarget) => void;
}) {
  const accountAction = user.active ? 'lock' : 'unlock';
  const walletId = user.walletId;
  const walletStatus = user.walletStatus;
  const walletAction = walletStatus === 'LOCKED' ? 'unlock' : 'lock';

  return (
    <tr>
      <td data-label="Người dùng">
        <span className="muted-text">#{user.id}</span> <strong>{user.username}</strong>{' '}
        <span className="cell-detail">{user.email}</span>{' '}
        {user.displayName ? <span className="cell-detail">{user.displayName}</span> : null}
      </td>
      <td data-label="Vai trò">
        <span className="role-pill">{user.role}</span>
      </td>
      <td data-label="Tài khoản">
        <span
          className={`status-badge ${user.active ? 'status-badge-active' : 'status-badge-locked'}`}
        >
          {user.active ? 'Hoạt động' : 'Đã khóa'}
        </span>
      </td>
      <td data-label="Ví">
        {user.walletId == null ? '—' : <WalletStatusBadge status={user.walletStatus} />}
      </td>
      <td data-label="Ngày tạo">
        <time dateTime={user.createdAt}>{formatDateTime(user.createdAt)}</time>
      </td>
      <td>
        {user.role === 'USER' ? (
          <div className="row-actions">
            <button
              type="button"
              className={`btn ${accountAction === 'lock' ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() =>
                onOpenAction({
                  resource: 'user',
                  userId: user.id,
                  action: accountAction,
                  username: user.username,
                })
              }
            >
              <Icon name={accountAction === 'lock' ? 'userLock' : 'userUnlock'} />
              <span className="row-action-label">
                {accountAction === 'lock' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              </span>
            </button>
            {walletId != null && walletStatus != null ? (
              <button
                type="button"
                className={`btn ${walletAction === 'lock' ? 'btn-danger' : 'btn-secondary'}`}
                onClick={() =>
                  onOpenAction({
                    resource: 'wallet',
                    walletId,
                    action: walletAction,
                    username: user.username,
                  })
                }
              >
                <Icon name={walletAction === 'lock' ? 'walletLock' : 'walletUnlock'} />
                <span className="row-action-label">
                  {walletAction === 'lock' ? 'Khóa ví' : 'Mở khóa ví'}
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
      </td>
    </tr>
  );
}

export function AdminUsersPage() {
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [activeTarget, setActiveTarget] = useState<AdminLockTarget | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const params = { page, size: PAGE_SIZE, query };
  const { data, isLoading, isError, error, refetch } = useAdminUsersQuery(params);

  function handleOpenAction(target: AdminLockTarget) {
    setSuccessMessage(null);
    setActiveTarget(target);
  }

  function handleActionSuccess(target: AdminLockTarget) {
    const action = target.action === 'lock' ? 'khóa' : 'mở khóa';
    const resource =
      target.resource === 'user' ? `tài khoản ${target.username}` : `ví của ${target.username}`;
    setActiveTarget(null);
    setSuccessMessage(`Đã ${action} ${resource}.`);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuery = searchText.trim();
    if (trimmedQuery === query && page === 0) {
      void refetch();
    }
    setQuery(trimmedQuery);
    setPage(0);
  }

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Quản lý người dùng</h1>
        </div>
      </div>

      <form className="search-form" onSubmit={handleSearch}>
        <FormField
          id="admin-user-search"
          label="Tên đăng nhập hoặc email"
          maxLength={254}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Tìm kiếm
        </button>
      </form>

      {successMessage ? <Alert variant="success">{successMessage}</Alert> : null}

      {activeTarget ? (
        <AdminLockForm
          key={`${activeTarget.resource}-${activeTarget.action}-${activeTarget.username}`}
          target={activeTarget}
          onSuccess={() => handleActionSuccess(activeTarget)}
          onCancel={() => setActiveTarget(null)}
        />
      ) : null}

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải danh sách người dùng...</p>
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

      {data && data.items.length === 0 ? (
        <div className="card" role="status">
          <p className="muted-text">Không tìm thấy người dùng nào.</p>
        </div>
      ) : null}

      {data && data.items.length > 0 ? (
        <>
          <div className="card history-table-container">
            <table className="history-table responsive-table">
              <thead>
                <tr>
                  <th scope="col">Người dùng</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Tài khoản</th>
                  <th scope="col">Ví</th>
                  <th scope="col">Ngày tạo</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => (
                  <AdminUserRow key={user.id} user={user} onOpenAction={handleOpenAction} />
                ))}
              </tbody>
            </table>
          </div>

          <nav className="history-pagination" aria-label="Phân trang người dùng">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page === 0}
              onClick={() => setPage((currentPage) => currentPage - 1)}
            >
              Trang trước
            </button>
            <span className="muted-text">
              Trang {data.page + 1} / {Math.max(data.totalPages, 1)}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page + 1 >= data.totalPages}
              onClick={() => setPage((currentPage) => currentPage + 1)}
            >
              Trang sau
            </button>
          </nav>
        </>
      ) : null}
    </section>
  );
}
