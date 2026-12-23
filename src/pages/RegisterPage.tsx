import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { PasswordField } from '../components/PasswordField';
import { useRegisterMutation } from '../features/auth/queries';
import { validateRegisterForm, type RegisterFieldErrors } from '../features/auth/validation';

export function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    const errors = validateRegisterForm({
      username: trimmedUsername,
      email: trimmedEmail,
      password,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    registerMutation.mutate(
      {
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      },
      {
        onSuccess: () => {
          navigate('/login', {
            replace: true,
            state: { registered: true },
          });
        },
      },
    );
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">
            <span className="brand-mark" aria-hidden="true">
              SW
            </span>
            <span className="brand-name">Secure Wallet</span>
          </div>
          <h1 className="auth-title">Đăng ký tài khoản</h1>
          <p className="auth-subtitle">Tạo ví điện tử mô phỏng để bắt đầu</p>
        </div>

        {registerMutation.isError ? (
          <div className="auth-alerts">
            <Alert variant="error">{getErrorMessage(registerMutation.error)}</Alert>
          </div>
        ) : null}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <FormField
            id="register-username"
            name="username"
            type="text"
            label="Tên đăng nhập"
            placeholder="nguyen.van_a"
            autoComplete="username"
            hint="3–50 ký tự gồm chữ cái (A-Z, a-z), số (0-9) và . _ -"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              if (fieldErrors.username) {
                setFieldErrors((prev) => ({ ...prev, username: undefined }));
              }
            }}
            error={fieldErrors.username}
            disabled={registerMutation.isPending}
          />

          <FormField
            id="register-email"
            name="email"
            type="email"
            label="Email"
            placeholder="name@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={fieldErrors.email}
            disabled={registerMutation.isPending}
          />

          <PasswordField
            id="register-password"
            name="password"
            label="Mật khẩu"
            placeholder="Tối thiểu 8 ký tự"
            autoComplete="new-password"
            hint="8–72 ký tự (tối đa 72 byte UTF-8)"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            disabled={registerMutation.isPending}
          />

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={registerMutation.isPending}
          >
            {registerMutation.isPending ? 'Đang đăng ký...' : 'Đăng ký'}
          </button>
        </form>

        <p className="auth-footer">
          Đã có tài khoản?{' '}
          <Link to="/login" className="text-link">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
