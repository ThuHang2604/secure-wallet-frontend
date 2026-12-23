import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { Alert } from '../components/Alert';
import { Icon, type IconName } from '../components/Icon';
import { TransactionListItem } from '../components/TransactionListItem';
import { WalletStatusBadge } from '../components/WalletStatusBadge';
import { useAuth } from '../features/auth/auth-context';
import { useTransactionsQuery } from '../features/transaction/queries';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useWalletsQuery } from '../features/wallet/queries';

const RECENT_TRANSACTION_COUNT = 5;

const QUICK_ACTIONS: { to: string; label: string; icon: IconName }[] = [
  { to: '/wallet', label: 'Nạp tiền', icon: 'topUp' },
  { to: '/transfer', label: 'Chuyển tiền', icon: 'transfer' },
  { to: '/history', label: 'Lịch sử', icon: 'history' },
];

function WalletBalance() {
  const { data: wallets, isLoading, isError, error, refetch } = useWalletsQuery();
  // Each user has exactly one wallet, created at registration.
  const wallet = wallets?.[0];

  if (isLoading) {
    return <p role="status">Đang tải số dư...</p>;
  }

  if (isError) {
    return (
      <div className="stack-sm">
        <Alert variant="error">{getErrorMessage(error)}</Alert>
        <div>
          <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
            Tải lại số dư
          </button>
        </div>
      </div>
    );
  }

  if (!wallet) {
    return <p>Bạn chưa có ví nào trong hệ thống.</p>;
  }

  return (
    <>
      <p>Số dư ví</p>
      <p className="balance-value">{formatVndBalance(wallet.balance)}</p>
      <WalletStatusBadge status={wallet.status} />
    </>
  );
}

function RecentTransactions() {
  const { data, isLoading, isError, error, refetch } = useTransactionsQuery({
    page: 0,
    size: RECENT_TRANSACTION_COUNT,
  });

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">Giao dịch gần đây</h2>
        <Link to="/history" className="text-link">
          Xem tất cả
        </Link>
      </div>

      {isLoading ? (
        <p className="muted-text" role="status">
          Đang tải giao dịch...
        </p>
      ) : null}

      {isError ? (
        <div className="stack-sm">
          <Alert variant="error">{getErrorMessage(error)}</Alert>
          <div>
            <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
              Tải lại giao dịch
            </button>
          </div>
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <p className="muted-text">Chưa có giao dịch nào.</p>
      ) : null}

      {data && data.items.length > 0 ? (
        <ul className="tx-list">
          {data.items.map((transaction) => (
            <TransactionListItem key={transaction.id} transaction={transaction} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function DashboardPage() {
  const { session } = useAuth();

  return (
    <div className="dashboard">
      <section className="balance-hero">
        <h1 className="balance-hero-greeting">Xin chào, {session?.username}</h1>
        <WalletBalance />
      </section>

      <nav className="quick-actions" aria-label="Thao tác nhanh">
        {QUICK_ACTIONS.map((action) => (
          <Link key={action.to} to={action.to} className="quick-action">
            <span className="quick-action-icon">
              <Icon name={action.icon} />
            </span>
            {action.label}
          </Link>
        ))}
      </nav>

      <RecentTransactions />
    </div>
  );
}
