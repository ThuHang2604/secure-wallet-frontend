import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { AdminAuditItem, AuditAction } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { formatPerson } from '../features/admin/formatPerson';
import { useAdminAuditLogsQuery } from '../features/admin/queries';
import { validateUserIdFilter } from '../features/admin/validation';
import { formatDateTime } from '../utils/formatDateTime';

const PAGE_SIZE = 20;

const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  REGISTER: 'Đăng ký',
  LOGIN: 'Đăng nhập',
  LOGOUT: 'Đăng xuất',
  TOP_UP: 'Nạp tiền',
  TRANSFER: 'Chuyển tiền',
  REFRESH_REUSE: 'Dùng lại refresh token',
  PASSWORD_CHANGE: 'Đổi mật khẩu',
  USER_LOCK: 'Khóa tài khoản',
  USER_UNLOCK: 'Mở khóa tài khoản',
  WALLET_LOCK: 'Khóa ví',
  WALLET_UNLOCK: 'Mở khóa ví',
};

const AUDIT_ACTIONS: AuditAction[] = [
  'REGISTER',
  'LOGIN',
  'LOGOUT',
  'TOP_UP',
  'TRANSFER',
  'REFRESH_REUSE',
  'PASSWORD_CHANGE',
  'USER_LOCK',
  'USER_UNLOCK',
  'WALLET_LOCK',
  'WALLET_UNLOCK',
];

function AuditLogRow({ event }: { event: AdminAuditItem }) {
  const isSuccess = event.outcome === 'SUCCESS';

  return (
    <tr>
      <td data-label="Sự kiện">
        <strong>{AUDIT_ACTION_LABELS[event.action]}</strong>
        <time className="cell-detail" dateTime={event.createdAt}>
          {formatDateTime(event.createdAt)}
        </time>
        <span
          className={`status-badge ${isSuccess ? 'status-badge-active' : 'status-badge-locked'}`}
        >
          {isSuccess ? 'Thành công' : 'Thất bại'}
        </span>
      </td>
      <td data-label="Người thực hiện">{formatPerson(event.actorUsername, event.actorId)}</td>
      <td data-label="Đối tượng">{formatPerson(event.targetUsername, event.targetId)}</td>
      <td data-label="Mã giao dịch" className="code-text">
        {event.transactionReference ?? '—'}
      </td>
      <td data-label="Lý do" className="reason-cell">
        {event.reason ?? '—'}
      </td>
      <td data-label="Mã yêu cầu" className="code-text">
        {event.requestId ?? '—'}
      </td>
    </tr>
  );
}

export function AdminAuditLogsPage() {
  const [userIdText, setUserIdText] = useState('');
  const [selectedAction, setSelectedAction] = useState<'ALL' | AuditAction>('ALL');
  const [userId, setUserId] = useState('');
  const [action, setAction] = useState<AuditAction>();
  const [userIdError, setUserIdError] = useState<string>();
  const [page, setPage] = useState(0);
  const params = { page, size: PAGE_SIZE, userId, action };
  const { data, isLoading, isError, error, refetch } = useAdminAuditLogsQuery(params);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUserId = userIdText.trim();
    const validationError = validateUserIdFilter(trimmedUserId);
    if (validationError) {
      setUserIdError(validationError);
      return;
    }

    const submittedAction = selectedAction === 'ALL' ? undefined : selectedAction;
    setUserIdError(undefined);
    if (trimmedUserId === userId && submittedAction === action && page === 0) {
      void refetch();
    }
    setUserId(trimmedUserId);
    setAction(submittedAction);
    setPage(0);
  }

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Nhật ký hệ thống</h1>
        </div>
      </div>

      <form className="search-form search-form-wide" onSubmit={handleSearch}>
        <FormField
          id="admin-audit-user-id"
          label="ID người dùng"
          inputMode="numeric"
          maxLength={18}
          value={userIdText}
          error={userIdError}
          onChange={(event) => {
            setUserIdText(event.target.value);
            setUserIdError(undefined);
          }}
        />
        <div className="form-field">
          <label className="form-label" htmlFor="admin-audit-action">
            Hành động
          </label>
          <select
            id="admin-audit-action"
            className="form-input"
            value={selectedAction}
            onChange={(event) => {
              const nextAction = event.target.value;
              const matchingAction = AUDIT_ACTIONS.find(
                (auditAction) => auditAction === nextAction,
              );
              if (nextAction === 'ALL') {
                setSelectedAction(nextAction);
              } else if (matchingAction) {
                setSelectedAction(matchingAction);
              }
            }}
          >
            <option value="ALL">Tất cả</option>
            {AUDIT_ACTIONS.map((auditAction) => (
              <option key={auditAction} value={auditAction}>
                {AUDIT_ACTION_LABELS[auditAction]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          Tìm kiếm
        </button>
      </form>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải nhật ký...</p>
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
          <p className="muted-text">Không có sự kiện nào.</p>
        </div>
      ) : null}

      {data && data.items.length > 0 ? (
        <>
          <div className="card history-table-container">
            <table className="history-table responsive-table">
              <thead>
                <tr>
                  <th scope="col">Sự kiện</th>
                  <th scope="col">Người thực hiện</th>
                  <th scope="col">Đối tượng</th>
                  <th scope="col">Mã giao dịch</th>
                  <th scope="col">Lý do</th>
                  <th scope="col">Mã yêu cầu</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((event) => (
                  <AuditLogRow key={event.id} event={event} />
                ))}
              </tbody>
            </table>
          </div>

          <nav className="history-pagination" aria-label="Phân trang nhật ký hệ thống">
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
