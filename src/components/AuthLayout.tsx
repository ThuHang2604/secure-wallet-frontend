import type { ReactNode } from 'react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Shared frame of the pages shown before login: a coloured banner and the form panel. */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="auth-layout">
      <header className="auth-banner">
        <div className="auth-logo">
          <span className="brand-mark" aria-hidden="true">
            SW
          </span>
          <span className="brand-name">Secure Wallet</span>
        </div>
        <div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
        </div>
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
