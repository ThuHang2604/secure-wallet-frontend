import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { AdminTransactionItem } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { formatPerson } from '../features/admin/formatPerson';
import { useAdminTransactionsQuery } from '../features/admin/queries';
import { validateUserIdFilter } from '../features/admin/validation';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '../features/transaction/labels';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { formatDateTime } from '../utils/formatDateTime';

const PAGE_SIZE = 20;

function AdminTransactionRow({ transaction }: { transaction: AdminTransactionItem }) {
  const sender = formatPerson(transaction.senderUsername, transaction.senderId);

  return (
    <tr>
      <td data-label="Giao dịch">
        <strong className="code-text">{transaction.reference}</strong>
        <time className="cell-detail" dateTime={transaction.createdAt}>
          {formatDateTime(transaction.createdAt)}
        </time>
      </td>
      <td data-label="Loại">{TRANSACTION_TYPE_LABELS[transaction.type]}</td>
      <td data-label="Người gửi">{sender}</td>
      <td data-label="Người nhận">
        {formatPerson(transaction.recipientUsername, transaction.recipientId)}
      </td>
      <td data-label="Số tiền" className="amount-cell">
        {formatVndBalance(transaction.amount)}
      </td>
      <td data-label="Trạng thái">{TRANSACTION_STATUS_LABELS[transaction.status]}</td>
    </tr>
  );
}

export function AdminTransactionsPage() {
  const [referenceText, setReferenceText] = useState('');
  const [userIdText, setUserIdText] = useState('');
  const [reference, setReference] = useState('');
  const [userId, setUserId] = useState('');
  const [userIdError, setUserIdError] = useState<string>();
  const [page, setPage] = useState(0);
  const params = { page, size: PAGE_SIZE, reference, userId };
  const { data, isLoading, isError, error, refetch } = useAdminTransactionsQuery(params);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedReference = referenceText.trim();
    const trimmedUserId = userIdText.trim();
    const userIdValidationError = validateUserIdFilter(trimmedUserId);
    if (userIdValidationError) {
      setUserIdError(userIdValidationError);
      return;
    }

    setUserIdError(undefined);
    if (trimmedReference === reference && trimmedUserId === userId && page === 0) {
      void refetch();
    }
    setReference(trimmedReference);
    setUserId(trimmedUserId);
    setPage(0);
  }

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Tra cứu giao dịch</h1>
        </div>
      </div>

      <form className="search-form search-form-wide" onSubmit={handleSearch}>
        <FormField
          id="admin-transaction-reference"
          label="Mã tham chiếu"
          maxLength={32}
          value={referenceText}
          onChange={(event) => setReferenceText(event.target.value)}
        />
        <FormField
          id="admin-transaction-user-id"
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
        <button type="submit" className="btn btn-primary">
          Tìm kiếm
        </button>
      </form>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải giao dịch...</p>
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
          <p className="muted-text">Không tìm thấy giao dịch nào.</p>
        </div>
      ) : null}

      {data && data.items.length > 0 ? (
        <>
          <div className="card history-table-container">
            <table className="history-table responsive-table">
              <thead>
                <tr>
                  <th scope="col">Giao dịch</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Người gửi</th>
                  <th scope="col">Người nhận</th>
                  <th scope="col">Số tiền</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((transaction) => (
                  <AdminTransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </tbody>
            </table>
          </div>

          <nav className="history-pagination" aria-label="Phân trang giao dịch">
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
