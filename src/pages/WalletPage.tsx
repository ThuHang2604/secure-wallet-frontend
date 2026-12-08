import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import type { TransactionResponse, WalletStatus } from '../api/types';
import { Alert } from '../components/Alert';
import { TransactionResultAlert } from '../components/TransactionResultAlert';
import { VndAmountField } from '../components/VndAmountField';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useTopUpMutation, useWalletsQuery } from '../features/wallet/queries';
import { useIdempotencyKey } from '../features/wallet/useIdempotencyKey';
import { validateWholeVndAmount } from '../features/wallet/validation';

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
  const topUpMutation = useTopUpMutation();
  const { idempotencyKey, rotateKey } = useIdempotencyKey();

  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | undefined>();
  const [lastTopUp, setLastTopUp] = useState<TransactionResponse | null>(null);

  const effectiveWalletId =
    wallets && wallets.some((wallet) => wallet.id === selectedWalletId)
      ? selectedWalletId
      : (wallets?.[0]?.id ?? '');

  const handleTopUpSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (topUpMutation.isPending || !effectiveWalletId) {
      return;
    }

    const validationError = validateWholeVndAmount(amount);
    setAmountError(validationError);
    if (validationError) {
      return;
    }

    setLastTopUp(null);

    topUpMutation.mutate(
      {
        walletId: effectiveWalletId,
        payload: { amount },
        idempotencyKey,
      },
      {
        onSuccess: (transaction) => {
          setLastTopUp(transaction);
          setAmount('');
          setAmountError(undefined);
          rotateKey();
        },
      },
    );
  };

  return (
    <section className="dashboard">
      <div className="dashboard-header page-header-actions">
        <div>
          <h1 className="page-title">Ví của tôi</h1>
          <p className="page-subtitle">Theo dõi số dư và nạp tiền vào ví VND mô phỏng của bạn</p>
        </div>
        <Link to="/transfer" className="btn btn-secondary btn-link">
          Chuyển tiền
        </Link>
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
        <>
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

          <div className="card stack-sm">
            <div>
              <h2 className="card-title">Nạp tiền mô phỏng</h2>
              <p className="muted-text">
                Nạp tiền VND vào ví (không sử dụng tiền thật). Hỗ trợ gửi lại an toàn bằng mã định
                danh giao dịch.
              </p>
            </div>

            {lastTopUp ? (
              <TransactionResultAlert title="Nạp tiền thành công!" transaction={lastTopUp} />
            ) : null}

            {topUpMutation.isError ? (
              <Alert variant="error">{getErrorMessage(topUpMutation.error)}</Alert>
            ) : null}

            <form className="auth-form" onSubmit={handleTopUpSubmit} noValidate>
              {wallets.length > 1 ? (
                <div className="form-field">
                  <label className="form-label" htmlFor="topup-wallet">
                    Ví nhận tiền
                  </label>
                  <select
                    id="topup-wallet"
                    className="form-input"
                    value={effectiveWalletId}
                    onChange={(event) => setSelectedWalletId(event.target.value)}
                    disabled={topUpMutation.isPending}
                  >
                    {wallets.map((wallet) => (
                      <option key={wallet.id} value={wallet.id}>
                        Ví {wallet.currency} — {formatVndBalance(wallet.balance)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <VndAmountField
                id="topup-amount"
                label="Số tiền nạp (VND)"
                value={amount}
                onChange={(digits) => {
                  setAmount(digits);
                  if (amountError) {
                    setAmountError(undefined);
                  }
                }}
                error={amountError}
                disabled={topUpMutation.isPending}
              />

              <div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={topUpMutation.isPending}
                >
                  {topUpMutation.isPending ? 'Đang nạp tiền...' : 'Nạp tiền'}
                </button>
              </div>
            </form>
          </div>
        </>
      ) : null}
    </section>
  );
}
