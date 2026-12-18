// Only the opt-in local web runner enables this. Keep persisted tenant URLs intact.
export function webProdUrl(value: string): string {
  if (
    !__DEV__ ||
    process.env.EXPO_PUBLIC_WEB_PROD_PROXY !== "1" ||
    typeof window === "undefined" ||
    !["localhost", "127.0.0.1"].includes(window.location?.hostname)
  ) return value;

  const target = new URL(value);
  if (
    target.protocol !== "https:" || target.port || target.username || target.password ||
    !(target.hostname === "saas-api.estude.io.vn" ||
      /^student-[a-z0-9-]+\.estude\.io\.vn$/.test(target.hostname)) ||
    !target.pathname.startsWith("/api/v1/")
  ) return value;

  return `http://127.0.0.1:8096/__prod/${target.hostname}${target.pathname}${target.search}`;
}
