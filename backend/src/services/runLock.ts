const locks = new Map<string, Promise<unknown>>();

export function withRunLock<T>(runId: string, fn: () => Promise<T>): Promise<T> {
  const previous = locks.get(runId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(fn);
  locks.set(runId, next);
  const cleanup = () => {
    if (locks.get(runId) === next) locks.delete(runId);
  };
  next.then(cleanup, cleanup);
  return next;
}
