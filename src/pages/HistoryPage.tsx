import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import type { TransactionItem, TransactionStatus, TransactionType } from '../api/types';
import { Alert } from '../components/Alert';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useTransactionsQuery } from '../features/transaction/queries';

const PAGE_SIZE = 20;

const TYPE_LABELS: Record<TransactionType, string> = {
  TOP_UP: 'Nạp tiền',
  TRANSFER: 'Chuyển tiền',
};

const STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDING: 'Đang xử lý',
  COMPLETED: 'Hoàn tất',
  FAILED: 'Thất bại',
  REVERSED: 'Đã hoàn tiền',
};

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatTransactionDate(createdAt: string): string {
  return dateFormatter.format(new Date(createdAt));
}

function TransactionRow({ transaction }: { transaction: TransactionItem }) {
  const isIncoming = transaction.direction === 'IN';

  return (
    <tr>
      <td>
        <Link to={`/history/${encodeURIComponent(transaction.id)}`}>
          <time dateTime={transaction.createdAt}>
            {formatTransactionDate(transaction.createdAt)}
          </time>
        </Link>
      </td>
      <td>{TYPE_LABELS[transaction.type]}</td>
      <td>
        <span className={isIncoming ? 'transaction-incoming' : 'transaction-outgoing'}>
          {isIncoming ? '+' : '−'}
        </span>
      </td>
      <td>{formatVndBalance(transaction.amount)}</td>
      <td>{transaction.counterpartyUsername ?? '—'}</td>
      <td>{transaction.note ?? '—'}</td>
      <td>{STATUS_LABELS[transaction.status]}</td>
    </tr>
  );
}

export function HistoryPage() {
  const [selectedType, setSelectedType] = useState<'ALL' | TransactionType>('ALL');
  const [page, setPage] = useState(0);
  const params = {
    page,
    size: PAGE_SIZE,
    ...(selectedType === 'ALL' ? {} : { type: selectedType }),
  };
  const { data, isLoading, isError, error, refetch } = useTransactionsQuery(params);

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Lịch sử giao dịch</h1>
          <p className="page-subtitle">Theo dõi các giao dịch trong ví của bạn</p>
        </div>
      </div>

      <div className="form-field history-filter">
        <label className="form-label" htmlFor="transaction-type">
          Loại giao dịch
        </label>
        <select
          id="transaction-type"
          className="form-input"
          value={selectedType}
          onChange={(event) => {
            const nextType = event.target.value;
            if (nextType === 'ALL' || nextType === 'TOP_UP' || nextType === 'TRANSFER') {
              setSelectedType(nextType);
            }
            setPage(0);
          }}
        >
          <option value="ALL">Tất cả</option>
          <option value="TOP_UP">Nạp tiền</option>
          <option value="TRANSFER">Chuyển tiền</option>
        </select>
      </div>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải lịch sử giao dịch...</p>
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
          <p className="muted-text">Chưa có giao dịch nào.</p>
        </div>
      ) : null}

      {data && data.items.length > 0 ? (
        <>
          <div className="card history-table-container">
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">Ngày</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Chiều</th>
                  <th scope="col">Số tiền</th>
                  <th scope="col">Đối tác</th>
                  <th scope="col">Ghi chú</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </tbody>
            </table>
          </div>

          <nav className="history-pagination" aria-label="Phân trang lịch sử giao dịch">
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
