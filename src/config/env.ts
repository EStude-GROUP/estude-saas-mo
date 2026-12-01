import Constants from "expo-constants";

const LOCAL_API_PORT = 8090;
const API_PATH = "/api/v1";
const LOOPBACK_API_URL = `http://localhost:${LOCAL_API_PORT}${API_PATH}`;

function readConfiguredApiUrl(): string | null {
  const environmentUrl =
    process.env.EXPO_PUBLIC_SCHOOL_DIRECTORY_URL?.trim() ||
    process.env.EXPO_PUBLIC_API_URL?.trim();
  const manifestUrl = Constants.expoConfig?.extra?.apiUrl;
  if (environmentUrl) return environmentUrl;
  return typeof manifestUrl === "string" && manifestUrl.trim()
    ? manifestUrl.trim()
    : null;
}

function extractHostname(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.includes("://") ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
}

function getDevelopmentApiUrl(): string {
  const expoHost = extractHostname(
    Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost,
  );
  return expoHost
    ? `http://${expoHost}:${LOCAL_API_PORT}${API_PATH}`
    : LOOPBACK_API_URL;
}

function isLoopbackUrl(value: string): boolean {
  const hostname = extractHostname(value);
  return (
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"
  );
}

const configuredApiUrl = readConfiguredApiUrl();
const developmentApiUrl = getDevelopmentApiUrl();
const resolvedApiUrl = (() => {
  if (!configuredApiUrl)
    return __DEV__ ? developmentApiUrl : "https://saas-api.estude.io.vn/api/v1";
  if (__DEV__ && isLoopbackUrl(configuredApiUrl)) {
    const url = new URL(configuredApiUrl);
    url.hostname = new URL(developmentApiUrl).hostname;
    return url.toString().replace(/\/$/, "");
  }
  return configuredApiUrl;
})();

let tenantApiUrl: string | null = null;

export function configureTenantApiUrl(value: string | null) {
  tenantApiUrl = value?.replace(/\/$/, "") ?? null;
}

export const env = {
  schoolDirectoryUrl: resolvedApiUrl.replace(/\/$/, ""),
  schoolBaseDomain:
    process.env.EXPO_PUBLIC_SCHOOL_BASE_DOMAIN?.trim() || undefined,
  get apiUrl() {
    return tenantApiUrl ?? "";
  },
  get socketUrl() {
    return (tenantApiUrl ?? "").replace(/\/api\/v1\/?$/, "");
  },
};
