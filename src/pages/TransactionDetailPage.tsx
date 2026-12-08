import { Link, useParams } from 'react-router-dom';
import { ApiError, getErrorMessage } from '../api/errors';
import type { TransactionStatus, TransactionType } from '../api/types';
import { Alert } from '../components/Alert';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useTransactionQuery } from '../features/transaction/queries';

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

export function TransactionDetailPage() {
  const { id = '' } = useParams();
  const { data: transaction, isLoading, isError, error, refetch } = useTransactionQuery(id);
  const isNotFound = error instanceof ApiError && error.status === 404;

  return (
    <section className="dashboard">
      <div className="dashboard-header page-header-actions">
        <div>
          <h1 className="page-title">Chi tiết giao dịch</h1>
          <p className="page-subtitle">Thông tin giao dịch trong ví của bạn</p>
        </div>
        <Link to="/history" className="btn btn-secondary btn-link">
          Quay lại lịch sử
        </Link>
      </div>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải chi tiết giao dịch...</p>
        </div>
      ) : null}

      {isError ? (
        <div className="card stack-sm">
          <Alert variant="error">
            {isNotFound ? 'Không tìm thấy giao dịch' : getErrorMessage(error)}
          </Alert>
          {!isNotFound ? (
            <div>
              <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
                Thử lại
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {transaction ? (
        <article className="card">
          <dl className="history-detail-grid">
            <div>
              <dt>Mã giao dịch</dt>
              <dd className="mono-text">{transaction.id}</dd>
            </div>
            <div>
              <dt>Ngày giao dịch</dt>
              <dd>
                <time dateTime={transaction.createdAt}>
                  {dateFormatter.format(new Date(transaction.createdAt))}
                </time>
              </dd>
            </div>
            <div>
              <dt>Loại giao dịch</dt>
              <dd>{TYPE_LABELS[transaction.type]}</dd>
            </div>
            <div>
              <dt>Chiều giao dịch</dt>
              <dd
                className={
                  transaction.direction === 'IN' ? 'transaction-incoming' : 'transaction-outgoing'
                }
              >
                {transaction.direction === 'IN' ? '+' : '−'} {transaction.direction}
              </dd>
            </div>
            <div>
              <dt>Số tiền</dt>
              <dd>{formatVndBalance(transaction.amount)}</dd>
            </div>
            <div>
              <dt>Đối tác</dt>
              <dd>{transaction.counterpartyUsername ?? '—'}</dd>
            </div>
            <div>
              <dt>Ghi chú</dt>
              <dd>{transaction.note ?? '—'}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>{STATUS_LABELS[transaction.status]}</dd>
            </div>
            <div>
              <dt>Mã tham chiếu</dt>
              <dd className="mono-text">{transaction.reference}</dd>
            </div>
            <div>
              <dt>Số dư sau giao dịch</dt>
              <dd>{formatVndBalance(transaction.balanceAfter)}</dd>
            </div>
          </dl>
        </article>
      ) : null}
    </section>
  );
}
