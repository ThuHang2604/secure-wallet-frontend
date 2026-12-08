import type { TransactionResponse } from '../api/types';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { Alert } from './Alert';

interface TransactionResultAlertProps {
  title: string;
  transaction: TransactionResponse;
}

export function TransactionResultAlert({ title, transaction }: TransactionResultAlertProps) {
  return (
    <Alert variant="success">
      <div className="tx-result">
        <strong className="tx-result-title">{title}</strong>
        <div className="tx-result-details">
          <span>
            Mã tham chiếu: <strong className="mono-text">{transaction.reference}</strong>
          </span>
          <span>
            Số dư mới: <strong>{formatVndBalance(transaction.balanceAfter)}</strong>
          </span>
        </div>
      </div>
    </Alert>
  );
}
