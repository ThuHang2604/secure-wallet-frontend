import { useRef, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/errors';
import { Alert } from './Alert';
import { FormField } from './FormField';
import { useAdminLockMutation, type AdminLockTarget } from '../features/admin/queries';

const ADMIN_ACTION_REASON_MAX_LENGTH = 200;

interface AdminLockFormProps {
  target: AdminLockTarget;
  onSuccess: () => void;
  onCancel: () => void;
}

function getHeading(target: AdminLockTarget): string {
  const action = target.action === 'lock' ? 'Khóa' : 'Mở khóa';
  return target.resource === 'user'
    ? `${action} tài khoản ${target.username}`
    : `${action} ví của ${target.username}`;
}

export function AdminLockForm({ target, onSuccess, onCancel }: AdminLockFormProps) {
  const mutation = useAdminLockMutation();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();
  const submissionInProgress = useRef(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || submissionInProgress.current) {
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setReasonError('Vui lòng nhập lý do.');
      return;
    }

    setReasonError(undefined);
    submissionInProgress.current = true;
    mutation.mutate(
      { target, reason: trimmedReason },
      {
        onSuccess,
        onSettled: () => {
          submissionInProgress.current = false;
        },
      },
    );
  }

  return (
    <div className="card stack-sm">
      <h2 className="card-title">{getHeading(target)}</h2>
      {target.resource === 'user' && target.action === 'lock' ? (
        <p className="muted-text">Người dùng sẽ bị đăng xuất khỏi mọi thiết bị.</p>
      ) : null}
      {mutation.isError ? <Alert variant="error">{getErrorMessage(mutation.error)}</Alert> : null}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="admin-action-reason"
          label="Lý do"
          hint="Lý do được lưu vĩnh viễn trong nhật ký. Không nhập thông tin cá nhân hoặc mật khẩu."
          maxLength={ADMIN_ACTION_REASON_MAX_LENGTH}
          autoFocus
          value={reason}
          error={reasonError}
          disabled={mutation.isPending}
          onChange={(event) => {
            setReason(event.target.value);
            setReasonError(undefined);
            mutation.reset();
          }}
        />
        <div className="header-actions">
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? 'Đang xử lý...' : 'Xác nhận'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={mutation.isPending}
            onClick={onCancel}
          >
            Hủy
          </button>
        </div>
      </form>
    </div>
  );
}
