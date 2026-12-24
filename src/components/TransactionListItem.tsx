import { Link } from 'react-router-dom';
import type { TransactionItem } from '../api/types';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '../features/transaction/labels';
import { formatVndBalance } from '../features/wallet/formatVnd';
import { formatDateTime, formatTime } from '../utils/formatDateTime';
import { Icon, type IconName } from './Icon';

function getTitle({ type, direction, counterpartyUsername }: TransactionItem): string {
  if (type !== 'TRANSFER' || !counterpartyUsername) {
    return TRANSACTION_TYPE_LABELS[type];
  }
  return direction === 'IN'
    ? `Nhận từ ${counterpartyUsername}`
    : `Chuyển đến ${counterpartyUsername}`;
}

function getIconName({ type, direction }: TransactionItem): IconName {
  if (type === 'TOP_UP') {
    return 'topUp';
  }
  return direction === 'IN' ? 'incoming' : 'outgoing';
}

interface TransactionListItemProps {
  transaction: TransactionItem;
  /** Set when the list already shows the day, for example as a heading. */
  isTimeOnly?: boolean;
}

export function TransactionListItem({ transaction, isTimeOnly }: TransactionListItemProps) {
  const isIncoming = transaction.direction === 'IN';

  return (
    <li>
      <Link to={`/history/${encodeURIComponent(transaction.id)}`} className="tx-item">
        <span className={`tx-item-icon ${isIncoming ? 'tx-item-icon-in' : ''}`.trim()}>
          <Icon name={getIconName(transaction)} />
        </span>
        <span className="tx-item-body">
          <span className="tx-item-title">{getTitle(transaction)}</span>
          <span className="tx-item-meta">
            <time dateTime={transaction.createdAt}>
              {isTimeOnly
                ? formatTime(transaction.createdAt)
                : formatDateTime(transaction.createdAt)}
            </time>
            {transaction.note ? ` · ${transaction.note}` : null}
          </span>
        </span>
        <span className="tx-item-side">
          <span className={`tx-item-amount ${isIncoming ? 'transaction-incoming' : ''}`.trim()}>
            {isIncoming ? '+' : '−'}
            {formatVndBalance(transaction.amount)}
          </span>
          {transaction.status !== 'COMPLETED' ? (
            <span className="tx-item-meta">{TRANSACTION_STATUS_LABELS[transaction.status]}</span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}
