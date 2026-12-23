import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { PasswordField } from '../components/PasswordField';
import { useLoginMutation } from '../features/auth/queries';
import { useAuth } from '../features/auth/auth-context';
import { validateLoginForm, type LoginFieldErrors } from '../features/auth/validation';

interface LoginLocationState {
  from?: { pathname?: string };
  registered?: boolean;
  sessionExpired?: boolean;
}

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});

  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as LoginLocationState;
  const { sessionExpired, logoutError } = useAuth();

  const loginMutation = useLoginMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedEmail = email.trim();
    const errors = validateLoginForm({ email: trimmedEmail, password });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    loginMutation.mutate(
      { email: trimmedEmail, password },
      {
        onSuccess: () => {
          const redirectTo = state.from?.pathname || '/dashboard';
          navigate(redirectTo, { replace: true });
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
          <h1 className="auth-title">Đăng nhập</h1>
          <p className="auth-subtitle">Truy cập ví điện tử mô phỏng của bạn</p>
        </div>

        <div className="auth-alerts">
          {state.registered && !loginMutation.isError ? (
            <Alert variant="success">
              Đăng ký tài khoản thành công. Vui lòng đăng nhập để tiếp tục.
            </Alert>
          ) : null}

          {(sessionExpired || state.sessionExpired) && !loginMutation.isError ? (
            <Alert variant="info">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</Alert>
          ) : null}

          {logoutError ? <Alert variant="error">{logoutError}</Alert> : null}

          {loginMutation.isError ? (
            <Alert variant="error">{getErrorMessage(loginMutation.error)}</Alert>
          ) : null}
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <FormField
            id="login-email"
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
            disabled={loginMutation.isPending}
          />

          <PasswordField
            id="login-password"
            name="password"
            label="Mật khẩu"
            placeholder="Nhập mật khẩu"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            disabled={loginMutation.isPending}
          />

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <p className="auth-footer">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="text-link">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
