import { useEffect, useRef, type MouseEvent } from 'react';

interface TransactionConfirmationProps {
  title: string;
  message: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  pendingLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

/** The step between filling in a money form and sending it. Replaces the form while it is shown. */
export function TransactionConfirmation({
  title,
  message,
  details,
  confirmLabel,
  pendingLabel,
  isPending,
  onConfirm,
  onBack,
}: TransactionConfirmationProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form that had the focus is gone. Without this, keyboard and screen reader users would
  // not notice that the transaction still needs their confirmation.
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
        {title}
      </h2>
      <p className="muted-text">{message}</p>
      <dl className="profile-details">
        {details.map((detail) => (
          <div key={detail.label}>
            <dt>{detail.label}</dt>
            <dd>{detail.value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        className="btn btn-primary btn-full"
        disabled={isPending}
        onClick={onConfirm}
      >
        {isPending ? pendingLabel : confirmLabel}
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
