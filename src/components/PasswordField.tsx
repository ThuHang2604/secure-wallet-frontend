import { useState } from 'react';
import { FormField, type FormFieldProps } from './FormField';
import { Icon } from './Icon';

type PasswordFieldProps = Omit<FormFieldProps, 'type' | 'trailing'>;

export function PasswordField({ disabled, ...fieldProps }: PasswordFieldProps) {
  const [isRevealed, setIsRevealed] = useState(false);
  // Mask the password again while the form is being submitted.
  const isVisible = isRevealed && !disabled;
  const toggleLabel = isVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';

  return (
    <FormField
      {...fieldProps}
      type={isVisible ? 'text' : 'password'}
      disabled={disabled}
      trailing={
        <button
          type="button"
          className="password-toggle"
          aria-label={toggleLabel}
          title={toggleLabel}
          disabled={disabled}
          onClick={() => setIsRevealed(!isVisible)}
        >
          <Icon name={isVisible ? 'hide' : 'show'} />
        </button>
      }
    />
  );
}
