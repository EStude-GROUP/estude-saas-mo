import { useCallback, useEffect, useRef, useState } from "react";

export function useAsyncData<T>(
  loader: () => Promise<T>,
  dependencies: readonly unknown[] = [],
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
    };
  }, []);

  const run = useCallback(async (showLoading: boolean) => {
    const request = ++generation.current;
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      const result = await loader();
      if (mounted.current && request === generation.current) setData(result);
    } catch (caughtError) {
      if (mounted.current && request === generation.current)
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Không thể tải dữ liệu.",
        );
    } finally {
      if (mounted.current && request === generation.current)
        setIsLoading(false);
    }
  }, dependencies);

  const reload = useCallback(() => run(true), [run]);
  const refresh = useCallback(() => run(false), [run]);

  useEffect(() => {
    void reload();
    return () => {
      generation.current += 1;
    };
  }, [reload]);

  return { data, error, isLoading, reload, refresh };
}
