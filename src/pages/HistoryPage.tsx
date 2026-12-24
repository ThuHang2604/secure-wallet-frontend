import { useState } from 'react';
import { getErrorMessage } from '../api/errors';
import type { TransactionItem, TransactionType } from '../api/types';
import { Alert } from '../components/Alert';
import { TransactionListItem } from '../components/TransactionListItem';
import { TRANSACTION_TYPE_LABELS } from '../features/transaction/labels';
import { useTransactionsQuery } from '../features/transaction/queries';
import { formatDay } from '../utils/formatDateTime';

const PAGE_SIZE = 20;

const TYPE_FILTERS: { value: 'ALL' | TransactionType; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'TOP_UP', label: TRANSACTION_TYPE_LABELS.TOP_UP },
  { value: 'TRANSFER', label: TRANSACTION_TYPE_LABELS.TRANSFER },
];

interface DayGroup {
  day: string;
  transactions: TransactionItem[];
}

/** Groups neighbours of the same local day; the backend sorts the newest first. */
function groupByDay(transactions: TransactionItem[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const transaction of transactions) {
    const day = formatDay(transaction.createdAt);
    const lastGroup = groups.at(-1);
    if (lastGroup?.day === day) {
      lastGroup.transactions.push(transaction);
    } else {
      groups.push({ day, transactions: [transaction] });
    }
  }
  return groups;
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

      <div className="filter-chips" role="group" aria-label="Loại giao dịch">
        {TYPE_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            className="filter-chip"
            aria-pressed={selectedType === filter.value}
            onClick={() => {
              setSelectedType(filter.value);
              setPage(0);
            }}
          >
            {filter.label}
          </button>
        ))}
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
          {groupByDay(data.items).map((group) => (
            <section key={group.day}>
              <h2 className="day-heading">{group.day}</h2>
              <ul className="card tx-list">
                {group.transactions.map((transaction) => (
                  <TransactionListItem key={transaction.id} transaction={transaction} isTimeOnly />
                ))}
              </ul>
            </section>
          ))}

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
