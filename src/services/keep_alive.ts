const KEEP_ALIVE_INTERVAL_MS = 14 * 60 * 1000;

type Fetcher = (url: string) => Promise<{ ok: boolean }>;

const startKeepAlive = (
  baseUrl: string,
  intervalMs: number = KEEP_ALIVE_INTERVAL_MS,
  fetcher: Fetcher = fetch
): (() => void) => {
  const healthUrl = `${baseUrl.replace(/\/$/, '')}/healthz`;
  const timer = setInterval(() => {
    fetcher(healthUrl)
      .then((response) => {
        if (!response.ok) {
          console.error(`Keep-alive ping failed with an unhealthy response from ${healthUrl}`);
        }
      })
      .catch((error: unknown) => console.error('Keep-alive ping failed', error));
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
};

export { KEEP_ALIVE_INTERVAL_MS, startKeepAlive };
