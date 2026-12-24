import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { TransactionResponse, WalletResponse } from '../api/types';
import { Alert } from '../components/Alert';
import { TransactionConfirmation } from '../components/TransactionConfirmation';
import { TransactionResultAlert } from '../components/TransactionResultAlert';
import { VndAmountField } from '../components/VndAmountField';
import { WalletStatusBadge } from '../components/WalletStatusBadge';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useTopUpMutation, useWalletsQuery } from '../features/wallet/queries';
import { useIdempotencyKey } from '../features/wallet/useIdempotencyKey';
import { validateWholeVndAmount } from '../features/wallet/validation';

export function WalletPage() {
  const { data: wallets, isLoading, isError, error, refetch } = useWalletsQuery();
  const topUpMutation = useTopUpMutation();
  const { idempotencyKey, rotateKey } = useIdempotencyKey();

  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | undefined>();
  const [lastTopUp, setLastTopUp] = useState<TransactionResponse | null>(null);
  // Set while the user is asked to confirm. This exact amount and wallet are what gets sent.
  const [pendingTopUp, setPendingTopUp] = useState<{ wallet: WalletResponse; amount: string }>();

  const selectedWallet = wallets?.find((wallet) => wallet.id === selectedWalletId) ?? wallets?.[0];

  const handleTopUpSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedWallet) {
      return;
    }

    const validationError = validateWholeVndAmount(amount);
    setAmountError(validationError);
    if (validationError) {
      return;
    }

    setLastTopUp(null);

    topUpMutation.reset();
    setPendingTopUp({ wallet: selectedWallet, amount });
  };

  const handleConfirm = () => {
    if (topUpMutation.isPending || !pendingTopUp) {
      return;
    }

    topUpMutation.mutate(
      {
        walletId: pendingTopUp.wallet.id,
        payload: { amount: pendingTopUp.amount },
        idempotencyKey,
      },
      {
        onSuccess: (transaction) => {
          setLastTopUp(transaction);
          setPendingTopUp(undefined);
          setAmount('');
          setAmountError(undefined);
          rotateKey();
        },
      },
    );
  };

  return (
    <section className="dashboard page-narrow">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Ví của tôi</h1>
          <p className="page-subtitle">Theo dõi số dư và nạp tiền vào ví VND mô phỏng của bạn</p>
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
        <>
          <div className="wallet-grid">
            {wallets.map((wallet) => (
              <article key={wallet.id} className="wallet-card">
                <div>
                  <p>Ví {wallet.currency}</p>
                  <h2 className="balance-value">{formatVndBalance(wallet.balance)}</h2>
                  <WalletStatusBadge status={wallet.status} />
                </div>
                <dl className="wallet-id">
                  <dt>Mã ví</dt>
                  <dd className="mono-text">{wallet.id}</dd>
                </dl>
              </article>
            ))}
          </div>

          <div className="card stack-sm">
            {pendingTopUp ? null : (
              <div>
                <h2 className="card-title">Nạp tiền mô phỏng</h2>
                <p className="muted-text">
                  Nạp tiền VND vào ví (không sử dụng tiền thật). Hỗ trợ gửi lại an toàn bằng mã định
                  danh giao dịch.
                </p>
              </div>
            )}

            {lastTopUp ? (
              <TransactionResultAlert title="Nạp tiền thành công!" transaction={lastTopUp} />
            ) : null}

            {topUpMutation.isError ? (
              <Alert variant="error">{getErrorMessage(topUpMutation.error)}</Alert>
            ) : null}

            {pendingTopUp ? (
              <TransactionConfirmation
                title="Xác nhận nạp tiền"
                message="Vui lòng kiểm tra lại số tiền trước khi nạp."
                details={[
                  { label: 'Ví nhận tiền', value: `Ví ${pendingTopUp.wallet.currency}` },
                  { label: 'Số tiền', value: formatVndBalance(pendingTopUp.amount) },
                ]}
                confirmLabel="Xác nhận nạp"
                pendingLabel="Đang nạp tiền..."
                isPending={topUpMutation.isPending}
                onConfirm={handleConfirm}
                onBack={() => setPendingTopUp(undefined)}
              />
            ) : (
              <form className="auth-form" onSubmit={handleTopUpSubmit} noValidate>
                {wallets.length > 1 ? (
                  <div className="form-field">
                    <label className="form-label" htmlFor="topup-wallet">
                      Ví nhận tiền
                    </label>
                    <select
                      id="topup-wallet"
                      className="form-input"
                      value={selectedWallet?.id}
                      onChange={(event) => setSelectedWalletId(event.target.value)}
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
                />

                <button type="submit" className="btn btn-primary btn-full">
                  Tiếp tục
                </button>
              </form>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
