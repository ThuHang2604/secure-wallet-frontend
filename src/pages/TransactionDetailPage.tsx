import { Link, useParams } from 'react-router-dom';
import { ApiError, getErrorMessage } from '../api/errors';
import { Alert } from '../components/Alert';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '../features/transaction/labels';
import { useTransactionQuery } from '../features/transaction/queries';
import { formatDateTime } from '../utils/formatDateTime';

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
                  {formatDateTime(transaction.createdAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt>Loại giao dịch</dt>
              <dd>{TRANSACTION_TYPE_LABELS[transaction.type]}</dd>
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
              <dd>{TRANSACTION_STATUS_LABELS[transaction.status]}</dd>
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
