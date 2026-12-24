import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import type { TransactionResponse, TransferRequest } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { TransactionResultAlert } from '../components/TransactionResultAlert';
import { VndAmountField } from '../components/VndAmountField';
import { WalletStatusBadge } from '../components/WalletStatusBadge';
import { useTransferMutation } from '../features/transfer/queries';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { useWalletsQuery } from '../features/wallet/queries';
import { useIdempotencyKey } from '../features/wallet/useIdempotencyKey';
import {
  NOTE_MAX_LENGTH,
  validateTransferForm,
  type TransferFieldErrors,
} from '../features/wallet/validation';

interface TransferConfirmationProps {
  payload: TransferRequest;
  isPending: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

function TransferConfirmation({
  payload,
  isPending,
  onConfirm,
  onBack,
}: TransferConfirmationProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form that had the focus is gone. Without this, keyboard and screen reader users would
  // not notice that the transfer still needs their confirmation.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  // The second click of a double-click on the form's button can land on a button here
  const ignoreRepeatedClick = (event: MouseEvent) => {
    if (event.detail > 1) {
      event.stopPropagation();
    }
  };

  return (
    <div className="stack-sm" onClickCapture={ignoreRepeatedClick}>
      <h2 ref={headingRef} tabIndex={-1} className="card-title">
        Xác nhận chuyển tiền
      </h2>
      <p className="muted-text">
        Vui lòng kiểm tra kỹ thông tin. Bạn không thể tự hủy giao dịch sau khi xác nhận.
      </p>
      <dl className="profile-details">
        <div>
          <dt>Người nhận</dt>
          <dd>{payload.toUsername}</dd>
        </div>
        <div>
          <dt>Số tiền</dt>
          <dd>{formatVndBalance(payload.amount)}</dd>
        </div>
        <div>
          <dt>Ghi chú</dt>
          <dd>{payload.note ?? '—'}</dd>
        </div>
      </dl>
      <button
        type="button"
        className="btn btn-primary btn-full"
        disabled={isPending}
        onClick={onConfirm}
      >
        {isPending ? 'Đang chuyển tiền...' : 'Xác nhận chuyển'}
      </button>
      <button
        type="button"
        className="btn btn-secondary btn-full"
        disabled={isPending}
        onClick={onBack}
      >
        Quay lại chỉnh sửa
      </button>
    </div>
  );
}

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
  // Set while the user is asked to confirm. This exact payload is what gets sent.
  const [pendingPayload, setPendingPayload] = useState<TransferRequest | null>(null);

  const selectedWallet =
    wallets?.find((wallet) => wallet.id === selectedWalletId) ?? wallets?.[0] ?? null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedWallet) {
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

    transferMutation.reset();
    setPendingPayload({
      fromWalletId: selectedWallet.id,
      toUsername: trimmedUsername,
      amount,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
  };

  const handleConfirm = () => {
    if (transferMutation.isPending || !pendingPayload) {
      return;
    }

    transferMutation.mutate(
      { payload: pendingPayload, idempotencyKey },
      {
        onSuccess: (transaction) => {
          setLastTransfer(transaction);
          setPendingPayload(null);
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
    <section className="dashboard page-narrow">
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
            <WalletStatusBadge status={selectedWallet.status} />
          </div>

          {lastTransfer ? (
            <TransactionResultAlert title="Chuyển tiền thành công!" transaction={lastTransfer} />
          ) : null}

          {transferMutation.isError ? (
            <Alert variant="error">{getErrorMessage(transferMutation.error)}</Alert>
          ) : null}

          {pendingPayload ? (
            <TransferConfirmation
              payload={pendingPayload}
              isPending={transferMutation.isPending}
              onConfirm={handleConfirm}
              onBack={() => setPendingPayload(null)}
            />
          ) : (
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
                    fieldErrors.note
                      ? 'transfer-note-hint transfer-note-error'
                      : 'transfer-note-hint'
                  }
                  value={note}
                  onChange={(event) => {
                    setNote(event.target.value);
                    if (fieldErrors.note) {
                      setFieldErrors((prev) => ({ ...prev, note: undefined }));
                    }
                  }}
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

              <button type="submit" className="btn btn-primary btn-full">
                Tiếp tục
              </button>
            </form>
          )}
        </div>
      ) : null}
    </section>
  );
}
