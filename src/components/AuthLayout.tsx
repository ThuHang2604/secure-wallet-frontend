import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

const FEATURES: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'transactions',
    title: 'Chuyển tiền giữa các ví',
    description: 'Chuyển đến người dùng khác trong hệ thống',
  },
  {
    icon: 'history',
    title: 'Lịch sử rõ ràng',
    description: 'Xem lại từng giao dịch theo ngày',
  },
  {
    icon: 'shield',
    title: 'Bảo vệ phiên đăng nhập',
    description: 'Tự đăng xuất khi phiên có dấu hiệu lạ',
  },
];

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/**
 * Shared frame of the pages shown before login. The heading is a sibling of the banner so that
 * one h1 can sit on the banner on phones and above the form on wide screens.
 */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="auth-layout">
      <div className="auth-banner">
        <div className="auth-logo">
          <span className="brand-mark" aria-hidden="true">
            SW
          </span>
          <span className="brand-name">Secure Wallet</span>
        </div>
        <div className="auth-intro">
          <p className="auth-tagline">Quản lý ví của bạn, gọn trong một nơi</p>
          <ul className="auth-features">
            {FEATURES.map((feature) => (
              <li key={feature.icon}>
                <span className="auth-feature-icon">
                  <Icon name={feature.icon} />
                </span>
                <div>
                  <strong>{feature.title}</strong>
                  <p>{feature.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <header className="auth-heading">
        <h1 className="auth-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
      </header>
      <div className="auth-panel">
        <div className="auth-content">
          {children}
          <p className="auth-disclaimer">Ví mô phỏng, không dùng tiền thật</p>
        </div>
      </div>
    </main>
  );
}
