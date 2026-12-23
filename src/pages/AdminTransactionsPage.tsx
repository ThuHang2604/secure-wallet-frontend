import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { AdminTransactionItem } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { useAdminTransactionsQuery } from '../features/admin/queries';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '../features/transaction/labels';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { formatDateTime } from '../utils/formatDateTime';

const PAGE_SIZE = 20;
const USER_ID_PATTERN = /^[1-9]\d{0,17}$/;
const USER_ID_ERROR = 'ID người dùng phải là số nguyên dương.';

function formatPerson(username: string, userId: number): string {
  return `${username} (#${userId})`;
}

function AdminTransactionRow({ transaction }: { transaction: AdminTransactionItem }) {
  const sender =
    transaction.senderUsername == null || transaction.senderId == null
      ? '—'
      : formatPerson(transaction.senderUsername, transaction.senderId);

  return (
    <tr>
      <td>
        <time dateTime={transaction.createdAt}>{formatDateTime(transaction.createdAt)}</time>
      </td>
      <td>{transaction.reference}</td>
      <td>{TRANSACTION_TYPE_LABELS[transaction.type]}</td>
      <td>{sender}</td>
      <td>{formatPerson(transaction.recipientUsername, transaction.recipientId)}</td>
      <td>{formatVndBalance(transaction.amount)}</td>
      <td>{TRANSACTION_STATUS_LABELS[transaction.status]}</td>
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
    if (trimmedUserId && !USER_ID_PATTERN.test(trimmedUserId)) {
      setUserIdError(USER_ID_ERROR);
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

      <form className="stack-sm" onSubmit={handleSearch}>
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
        <div>
          <button type="submit" className="btn btn-primary">
            Tìm kiếm
          </button>
        </div>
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
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">Thời gian</th>
                  <th scope="col">Mã tham chiếu</th>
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
