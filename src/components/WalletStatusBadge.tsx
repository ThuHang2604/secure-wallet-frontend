import type { WalletStatus } from '../api/types';

export function WalletStatusBadge({ status }: { status: WalletStatus }) {
  const isActive = status === 'ACTIVE';
  return (
    <span className={`status-badge ${isActive ? 'status-badge-active' : 'status-badge-locked'}`}>
      {isActive ? 'Đang hoạt động' : 'Đang bị khóa'}
    </span>
  );
}
