import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, getErrorMessage } from '../api/errors';
import type { UserRole } from '../api/types';
import { Alert } from '../components/Alert';
import {
  useChangePasswordMutation,
  useProfileQuery,
  useUpdateProfileMutation,
} from '../features/profile/queries';
import {
  DISPLAY_NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  validateChangePassword,
  validateDisplayName,
  type ChangePasswordFieldErrors,
} from '../features/profile/validation';

const ROLE_LABELS: Record<UserRole, string> = {
  USER: 'Người dùng',
  ADMIN: 'Quản trị viên',
};

function getPasswordErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
    return 'Mật khẩu hiện tại không đúng.';
  }
  return getErrorMessage(error);
}

export function ProfilePage() {
  const profileQuery = useProfileQuery();
  const updateProfileMutation = useUpdateProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();
  const [displayName, setDisplayName] = useState('');
  const [displayNameError, setDisplayNameError] = useState<string>();
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState<ChangePasswordFieldErrors>({});

  useEffect(() => {
    if (profileQuery.data) {
      setDisplayName(profileQuery.data.displayName ?? '');
    }
  }, [profileQuery.data]);

  const handleProfileSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateDisplayName(displayName);
    setDisplayNameError(validationError);
    if (validationError || updateProfileMutation.isPending) {
      return;
    }

    updateProfileMutation.reset();
    updateProfileMutation.mutate({ displayName: displayName.trim() });
  };

  const handlePasswordSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateChangePassword(passwords);
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0 || changePasswordMutation.isPending) {
      return;
    }

    changePasswordMutation.reset();
    changePasswordMutation.mutate(
      {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      },
      {
        onSuccess: () => {
          setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
          setPasswordErrors({});
        },
      },
    );
  };

  return (
    <section className="dashboard">
      <header>
        <h1 className="page-title">Hồ sơ</h1>
        <p className="page-subtitle">Thông tin tài khoản và bảo mật</p>
      </header>

      {profileQuery.isLoading ? (
        <div className="card" role="status">
          <p className="muted-text">Đang tải hồ sơ...</p>
        </div>
      ) : null}

      {profileQuery.isError ? (
        <div className="card stack-sm">
          <Alert variant="error">{getErrorMessage(profileQuery.error)}</Alert>
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => profileQuery.refetch()}
            >
              Thử lại
            </button>
          </div>
        </div>
      ) : null}

      {profileQuery.data ? (
        <>
          <div className="card stack-sm">
            <h2 className="card-title">Thông tin tài khoản</h2>
            <dl className="profile-grid">
              <div className="profile-item">
                <dt>Tên đăng nhập</dt>
                <dd>{profileQuery.data.username}</dd>
              </div>
              <div className="profile-item">
                <dt>Email</dt>
                <dd>{profileQuery.data.email}</dd>
              </div>
              <div className="profile-item">
                <dt>Vai trò</dt>
                <dd>
                  <span className="role-pill">{ROLE_LABELS[profileQuery.data.role]}</span>
                </dd>
              </div>
              <div className="profile-item">
                <dt>Tên hiển thị</dt>
                <dd>{profileQuery.data.displayName || 'Chưa thiết lập'}</dd>
              </div>
            </dl>

            {updateProfileMutation.isSuccess ? (
              <Alert variant="success">Đã cập nhật tên hiển thị.</Alert>
            ) : null}
            {updateProfileMutation.isError ? (
              <Alert variant="error">{getErrorMessage(updateProfileMutation.error)}</Alert>
            ) : null}

            <form className="auth-form" onSubmit={handleProfileSubmit} noValidate>
              <div className="form-field">
                <label className="form-label" htmlFor="profile-display-name">
                  Chỉnh sửa tên hiển thị
                </label>
                <input
                  id="profile-display-name"
                  className="form-input"
                  type="text"
                  value={displayName}
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                  aria-invalid={Boolean(displayNameError)}
                  aria-describedby={displayNameError ? 'profile-display-name-error' : undefined}
                  disabled={updateProfileMutation.isPending}
                  onChange={(event) => {
                    setDisplayName(event.target.value);
                    setDisplayNameError(undefined);
                    updateProfileMutation.reset();
                  }}
                />
                {displayNameError ? (
                  <p id="profile-display-name-error" className="field-error" role="alert">
                    {displayNameError}
                  </p>
                ) : null}
              </div>
              <div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={updateProfileMutation.isPending}
                >
                  {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu tên hiển thị'}
                </button>
              </div>
            </form>
          </div>

          <div className="card stack-sm">
            <div>
              <h2 className="card-title">Đổi mật khẩu</h2>
              <p className="muted-text">
                Phiên đăng nhập hiện tại sẽ tiếp tục hoạt động sau khi đổi mật khẩu.
              </p>
            </div>

            {changePasswordMutation.isSuccess ? (
              <Alert variant="success">
                Đổi mật khẩu thành công. Phiên đăng nhập hiện tại vẫn được giữ.
              </Alert>
            ) : null}
            {changePasswordMutation.isError ? (
              <Alert variant="error">{getPasswordErrorMessage(changePasswordMutation.error)}</Alert>
            ) : null}

            <form className="auth-form" onSubmit={handlePasswordSubmit} noValidate>
              <div className="form-field">
                <label className="form-label" htmlFor="current-password">
                  Mật khẩu hiện tại
                </label>
                <input
                  id="current-password"
                  className="form-input"
                  type="password"
                  autoComplete="current-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  value={passwords.currentPassword}
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                  aria-describedby={
                    passwordErrors.currentPassword ? 'current-password-error' : undefined
                  }
                  disabled={changePasswordMutation.isPending}
                  onChange={(event) => {
                    setPasswords({ ...passwords, currentPassword: event.target.value });
                    setPasswordErrors({ ...passwordErrors, currentPassword: undefined });
                    changePasswordMutation.reset();
                  }}
                />
                {passwordErrors.currentPassword ? (
                  <p id="current-password-error" className="field-error" role="alert">
                    {passwordErrors.currentPassword}
                  </p>
                ) : null}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-password">
                  Mật khẩu mới
                </label>
                <input
                  id="new-password"
                  className="form-input"
                  type="password"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  value={passwords.newPassword}
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                  aria-describedby={passwordErrors.newPassword ? 'new-password-error' : undefined}
                  disabled={changePasswordMutation.isPending}
                  onChange={(event) => {
                    setPasswords({ ...passwords, newPassword: event.target.value });
                    setPasswordErrors({ ...passwordErrors, newPassword: undefined });
                    changePasswordMutation.reset();
                  }}
                />
                {passwordErrors.newPassword ? (
                  <p id="new-password-error" className="field-error" role="alert">
                    {passwordErrors.newPassword}
                  </p>
                ) : null}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="confirm-password">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="confirm-password"
                  className="form-input"
                  type="password"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  value={passwords.confirmPassword}
                  aria-invalid={Boolean(passwordErrors.confirmPassword)}
                  aria-describedby={
                    passwordErrors.confirmPassword ? 'confirm-password-error' : undefined
                  }
                  disabled={changePasswordMutation.isPending}
                  onChange={(event) => {
                    setPasswords({ ...passwords, confirmPassword: event.target.value });
                    setPasswordErrors({ ...passwordErrors, confirmPassword: undefined });
                    changePasswordMutation.reset();
                  }}
                />
                {passwordErrors.confirmPassword ? (
                  <p id="confirm-password-error" className="field-error" role="alert">
                    {passwordErrors.confirmPassword}
                  </p>
                ) : null}
              </div>

              <div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu'}
                </button>
              </div>
            </form>
          </div>
        </>
      ) : null}
    </section>
  );
}
