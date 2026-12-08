import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { TransactionResponse } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { TransactionResultAlert } from '../components/TransactionResultAlert';
import { VndAmountField } from '../components/VndAmountField';
import { useTransferMutation } from '../features/transfer/queries';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useWalletsQuery } from '../features/wallet/queries';
import { useIdempotencyKey } from '../features/wallet/useIdempotencyKey';
import {
  NOTE_MAX_LENGTH,
  validateTransferForm,
  type TransferFieldErrors,
} from '../features/wallet/validation';

export function TransferPage() {
  const { data: wallets, isLoading, isError, error, refetch } = useWalletsQuery();
  const transferMutation = useTransferMutation();
  const { idempotencyKey, rotateKey } = useIdempotencyKey();

  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [toUsername, setToUsername] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<TransferFieldErrors>({});
  const [lastTransfer, setLastTransfer] = useState<TransactionResponse | null>(null);

  const selectedWallet =
    wallets?.find((wallet) => wallet.id === selectedWalletId) ?? wallets?.[0] ?? null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (transferMutation.isPending || !selectedWallet) {
      return;
    }

    const trimmedUsername = toUsername.trim();
    const errors = validateTransferForm({
      toUsername: trimmedUsername,
      amount,
      note,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    const trimmedNote = note.trim();
    setLastTransfer(null);

    transferMutation.mutate(
      {
        payload: {
          fromWalletId: selectedWallet.id,
          toUsername: trimmedUsername,
          amount,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
        idempotencyKey,
      },
      {
        onSuccess: (transaction) => {
          setLastTransfer(transaction);
          setToUsername('');
          setAmount('');
          setNote('');
          setFieldErrors({});
          rotateKey();
        },
      },
    );
  };

  return (
    <section className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Chuyển tiền</h1>
          <p className="page-subtitle">Gửi tiền VND tới người dùng khác trong hệ thống</p>
        </div>
      </div>

      {isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải thông tin ví nguồn...</p>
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
          <p className="muted-text">Bạn chưa có ví nào để thực hiện chuyển tiền.</p>
        </div>
      ) : null}

      {wallets && wallets.length > 0 && selectedWallet ? (
        <div className="card stack-sm">
          <div className="transfer-source-summary">
            <div>
              <span className="wallet-currency-label">
                Số dư khả dụng ({selectedWallet.currency})
              </span>
              <strong className="transfer-balance-value">
                {formatVndBalance(selectedWallet.balance)}
              </strong>
            </div>
            <span
              className={`status-badge ${
                selectedWallet.status === 'ACTIVE' ? 'status-badge-active' : 'status-badge-locked'
              }`}
            >
              {selectedWallet.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đang bị khóa'}
            </span>
          </div>

          {lastTransfer ? (
            <TransactionResultAlert title="Chuyển tiền thành công!" transaction={lastTransfer} />
          ) : null}

          {transferMutation.isError ? (
            <Alert variant="error">{getErrorMessage(transferMutation.error)}</Alert>
          ) : null}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {wallets.length > 1 ? (
              <div className="form-field">
                <label className="form-label" htmlFor="transfer-from-wallet">
                  Ví nguồn
                </label>
                <select
                  id="transfer-from-wallet"
                  className="form-input"
                  value={selectedWallet.id}
                  onChange={(event) => setSelectedWalletId(event.target.value)}
                  disabled={transferMutation.isPending}
                >
                  {wallets.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      Ví {wallet.currency} — {formatVndBalance(wallet.balance)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <FormField
              id="transfer-recipient"
              name="toUsername"
              type="text"
              label="Tên đăng nhập người nhận"
              placeholder="alice"
              autoComplete="off"
              value={toUsername}
              onChange={(event) => {
                setToUsername(event.target.value);
                if (fieldErrors.toUsername) {
                  setFieldErrors((prev) => ({ ...prev, toUsername: undefined }));
                }
              }}
              error={fieldErrors.toUsername}
              disabled={transferMutation.isPending}
            />

            <VndAmountField
              id="transfer-amount"
              label="Số tiền chuyển (VND)"
              value={amount}
              onChange={(digits) => {
                setAmount(digits);
                if (fieldErrors.amount) {
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }));
                }
              }}
              error={fieldErrors.amount}
              disabled={transferMutation.isPending}
            />

            <div className="form-field">
              <label className="form-label" htmlFor="transfer-note">
                Ghi chú (tùy chọn)
              </label>
              <textarea
                id="transfer-note"
                name="note"
                rows={3}
                className={`form-input form-textarea ${fieldErrors.note ? 'form-input-error' : ''}`.trim()}
                placeholder="Ví dụ: Tiền ăn trưa"
                aria-invalid={fieldErrors.note ? true : undefined}
                aria-describedby={
                  fieldErrors.note ? 'transfer-note-hint transfer-note-error' : 'transfer-note-hint'
                }
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (fieldErrors.note) {
                    setFieldErrors((prev) => ({ ...prev, note: undefined }));
                  }
                }}
                disabled={transferMutation.isPending}
              />
              <p id="transfer-note-hint" className="form-hint">
                Tối đa {NOTE_MAX_LENGTH} ký tự ({note.length}/{NOTE_MAX_LENGTH})
              </p>
              {fieldErrors.note ? (
                <p id="transfer-note-error" className="form-error" role="alert">
                  {fieldErrors.note}
                </p>
              ) : null}
            </div>

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={transferMutation.isPending}
              >
                {transferMutation.isPending ? 'Đang chuyển tiền...' : 'Chuyển tiền'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
