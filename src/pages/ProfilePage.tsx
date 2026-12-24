import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, getErrorMessage } from '../api/errors';
import type { UserRole } from '../api/types';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { PasswordField } from '../components/PasswordField';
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

  const shownName = profileQuery.data?.displayName || profileQuery.data?.username || '';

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
        <div className="profile-layout">
          <div className="card stack-sm">
            <div className="profile-summary">
              <span className="profile-avatar" aria-hidden="true">
                {shownName.charAt(0).toUpperCase()}
              </span>
              <div>
                <h2 className="profile-name">{shownName}</h2>
                <span className="role-pill">{ROLE_LABELS[profileQuery.data.role]}</span>
              </div>
            </div>
            <dl className="profile-details">
              <div>
                <dt>Tên đăng nhập</dt>
                <dd>{profileQuery.data.username}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{profileQuery.data.email}</dd>
              </div>
            </dl>

            {updateProfileMutation.isSuccess ? (
              <Alert variant="success">Đã cập nhật tên hiển thị.</Alert>
            ) : null}
            {updateProfileMutation.isError ? (
              <Alert variant="error">{getErrorMessage(updateProfileMutation.error)}</Alert>
            ) : null}

            <form className="auth-form" onSubmit={handleProfileSubmit} noValidate>
              <FormField
                id="profile-display-name"
                type="text"
                label="Chỉnh sửa tên hiển thị"
                placeholder="Chưa thiết lập"
                value={displayName}
                maxLength={DISPLAY_NAME_MAX_LENGTH}
                error={displayNameError}
                disabled={updateProfileMutation.isPending}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  setDisplayNameError(undefined);
                  updateProfileMutation.reset();
                }}
              />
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
              <PasswordField
                id="current-password"
                label="Mật khẩu hiện tại"
                autoComplete="current-password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={passwords.currentPassword}
                error={passwordErrors.currentPassword}
                disabled={changePasswordMutation.isPending}
                onChange={(event) => {
                  setPasswords({ ...passwords, currentPassword: event.target.value });
                  setPasswordErrors({ ...passwordErrors, currentPassword: undefined });
                  changePasswordMutation.reset();
                }}
              />

              <PasswordField
                id="new-password"
                label="Mật khẩu mới"
                autoComplete="new-password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={passwords.newPassword}
                error={passwordErrors.newPassword}
                disabled={changePasswordMutation.isPending}
                onChange={(event) => {
                  setPasswords({ ...passwords, newPassword: event.target.value });
                  setPasswordErrors({ ...passwordErrors, newPassword: undefined });
                  changePasswordMutation.reset();
                }}
              />

              <PasswordField
                id="confirm-password"
                label="Xác nhận mật khẩu mới"
                autoComplete="new-password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={passwords.confirmPassword}
                error={passwordErrors.confirmPassword}
                disabled={changePasswordMutation.isPending}
                onChange={(event) => {
                  setPasswords({ ...passwords, confirmPassword: event.target.value });
                  setPasswordErrors({ ...passwordErrors, confirmPassword: undefined });
                  changePasswordMutation.reset();
                }}
              />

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
        </div>
      ) : null}
    </section>
  );
}
