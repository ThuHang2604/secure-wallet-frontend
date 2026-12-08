import { getErrorMessage } from '../api/errors';
import type { WalletStatus } from '../api/types';
import { Alert } from '../components/Alert';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useWalletsQuery } from '../features/wallet/queries';

const WALLET_STATUS_META: Record<WalletStatus, { label: string; className: string }> = {
  ACTIVE: {
    label: 'Đang hoạt động',
    className: 'status-badge status-badge-active',
  },
  LOCKED: {
    label: 'Đang bị khóa',
    className: 'status-badge status-badge-locked',
  },
};

export function WalletPage() {
  const { data: wallets, isLoading, isError, error, refetch } = useWalletsQuery();

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Ví của tôi</h1>
          <p className="page-subtitle">Theo dõi số dư và trạng thái ví VND mô phỏng của bạn</p>
        </div>
      </div>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải thông tin ví...</p>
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

      {wallets && wallets.length === 0 ? (
        <div className="card stack-sm" role="status">
          <p className="muted-text">Bạn chưa có ví nào trong hệ thống.</p>
          <div>
            <button type="button" className="btn btn-secondary" onClick={() => refetch()}>
              Tải lại
            </button>
          </div>
        </div>
      ) : null}

      {wallets && wallets.length > 0 ? (
        <div className="wallet-grid">
          {wallets.map((wallet) => {
            const statusMeta = WALLET_STATUS_META[wallet.status];

            return (
              <article key={wallet.id} className="card wallet-card">
                <div className="wallet-card-header">
                  <div>
                    <span className="wallet-currency-label">Ví {wallet.currency}</span>
                    <h2 className="wallet-balance">{formatVndBalance(wallet.balance)}</h2>
                  </div>
                  <span className={statusMeta.className}>{statusMeta.label}</span>
                </div>

                <dl className="wallet-meta">
                  <div className="wallet-meta-item">
                    <dt>Mã ví công khai</dt>
                    <dd className="mono-text">{wallet.id}</dd>
                  </div>
                  <div className="wallet-meta-item">
                    <dt>Loại tiền tệ</dt>
                    <dd>{wallet.currency}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
