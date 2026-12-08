import { useCallback, useState } from 'react';

/**
 * Generates an Idempotency-Key on mount/reset and keeps the same key across retries
 * until rotateKey() is called after a successful submission.
 */
export function useIdempotencyKey() {
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  const rotateKey = useCallback(() => {
    setIdempotencyKey(crypto.randomUUID());
  }, []);

  return { idempotencyKey, rotateKey };
}
