import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { AdminUserItem, WalletStatus } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { useAdminUsersQuery } from '../features/admin/queries';

const PAGE_SIZE = 20;

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatCreatedAt(createdAt: string): string {
  return dateFormatter.format(new Date(createdAt));
}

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

function AdminUserRow({ user }: { user: AdminUserItem }) {
  return (
    <tr>
      <td>{user.id}</td>
      <td>{user.username}</td>
      <td>{user.email}</td>
      <td>{user.displayName ?? '—'}</td>
      <td>
        <span className="role-pill">{user.role}</span>
      </td>
      <td>
        <span
          className={`status-badge ${user.active ? 'status-badge-active' : 'status-badge-locked'}`}
        >
          {user.active ? 'Hoạt động' : 'Đã khóa'}
        </span>
      </td>
      <td>{user.walletId == null ? '—' : <WalletStatusBadge status={user.walletStatus} />}</td>
      <td>
        <time dateTime={user.createdAt}>{formatCreatedAt(user.createdAt)}</time>
      </td>
    </tr>
  );
}

export function AdminUsersPage() {
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const params = { page, size: PAGE_SIZE, query };
  const { data, isLoading, isError, error, refetch } = useAdminUsersQuery(params);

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

      <form className="stack-sm" onSubmit={handleSearch}>
        <FormField
          id="admin-user-search"
          label="Tên đăng nhập hoặc email"
          maxLength={254}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <div>
          <button type="submit" className="btn btn-primary">
            Tìm kiếm
          </button>
        </div>
      </form>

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
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Tên đăng nhập</th>
                  <th scope="col">Email</th>
                  <th scope="col">Tên hiển thị</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Tài khoản</th>
                  <th scope="col">Ví</th>
                  <th scope="col">Ngày tạo</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => (
                  <AdminUserRow key={user.id} user={user} />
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
