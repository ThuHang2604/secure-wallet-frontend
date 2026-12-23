import { formatVndBalance } from '../features/wallet/formatVnd';
import { AMOUNT_MAX_DIGITS, sanitizeWholeVndDigits } from '../features/wallet/validation';
import { FormField } from './FormField';

interface VndAmountFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (digits: string) => void;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function VndAmountField({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
  placeholder = 'Ví dụ: 150000',
}: VndAmountFieldProps) {
  const formattedPreview = value ? formatVndBalance(value) : null;

  return (
    <div className="stack-xs">
      <FormField
        id={id}
        name="amount"
        className="form-input-amount"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={AMOUNT_MAX_DIGITS}
        label={label}
        placeholder={placeholder}
        hint="Chỉ nhập số nguyên VND (không nhập dấu phẩy hoặc số thập phân)"
        value={value}
        onChange={(event) => onChange(sanitizeWholeVndDigits(event.target.value))}
        error={error}
        disabled={disabled}
      />
      {formattedPreview ? (
        <p className="amount-preview" data-testid={`${id}-preview`}>
          Số tiền hiển thị: <strong>{formattedPreview}</strong>
        </p>
      ) : null}
    </div>
  );
}
