import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createTransfer } from '../../api/transfers';
import type { TransferRequest } from '../../api/types';
import { transactionQueryKeys } from '../transaction/queries';
import { walletQueryKeys } from '../wallet/queries';

export interface TransferVariables {
  payload: TransferRequest;
  idempotencyKey: string;
}

export function useTransferMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: TransferVariables) =>
      createTransfer(payload, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: walletQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: transactionQueryKeys.all });
    },
  });
}
