import type { ReactNode } from 'react';

interface AlertProps {
  variant: 'error' | 'success' | 'info';
  children: ReactNode;
}

export function Alert({ variant, children }: AlertProps) {
  const role = variant === 'error' ? 'alert' : 'status';
  return (
    <div className={`alert alert-${variant}`} role={role}>
      {children}
    </div>
  );
}
