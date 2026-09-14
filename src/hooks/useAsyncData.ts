import { useCallback, useEffect, useState } from "react";

export function useAsyncData<T>(loader: () => Promise<T>, dependencies: readonly unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const run = useCallback(async (showLoading: boolean) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      setData(await loader());
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Không thể tải dữ liệu.");
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, dependencies);

  const reload = useCallback(() => run(true), [run]);
  const refresh = useCallback(() => run(false), [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, isLoading, reload, refresh };
}
