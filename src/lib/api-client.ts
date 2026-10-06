import { env } from "@/config/env";
import type { ApiEnvelope } from "@/types/auth";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

interface RequestOptions extends RequestInit {
  accessToken?: string | null;
}

let sessionToken: string | null = null;
let refreshSession: (() => Promise<string>) | null = null;
let expireSession: (() => void) | null = null;
let refreshing: Promise<string> | null = null;
let sessionEpoch = 0;
const sessionTokens = new Set<string>();

export function configureApiSession(
  token: string | null,
  refresh: (() => Promise<string>) | null,
  expire: (() => void) | null,
) {
  if (!token) {
    sessionEpoch += 1;
    sessionTokens.clear();
    refreshing = null;
  }
  if (token) sessionTokens.add(token);
  sessionToken = token;
  refreshSession = refresh;
  expireSession = expire;
}

export async function apiRequest<T>(
  path: string,
  { accessToken, headers, ...init }: RequestOptions = {},
  retry = true,
): Promise<T> {
  const requestEpoch = sessionEpoch;
  const belongsToSession = Boolean(
    accessToken && sessionTokens.has(accessToken),
  );
  const requestToken = accessToken
    ? belongsToSession
      ? (sessionToken ?? accessToken)
      : accessToken
    : null;
  let response: Response;
  try {
    response = await fetch(`${env.apiUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init.body && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}),
        ...headers,
      },
    });
  } catch {
    const developmentHint = __DEV__
      ? ` (${env.apiUrl}). Kiểm tra điện thoại và máy chủ đang dùng cùng mạng Wi-Fi.`
      : ".";
    throw new ApiError(`Không thể kết nối đến máy chủ${developmentHint}`, 0);
  }
  if (
    response.status === 401 &&
    requestToken &&
    belongsToSession &&
    requestEpoch === sessionEpoch &&
    retry &&
    refreshSession
  ) {
    try {
      if (!sessionToken || sessionToken === requestToken) {
        if (!refreshing) {
          const promise = refreshSession();
          refreshing = promise;
          void promise
            .finally(() => {
              if (refreshing === promise) refreshing = null;
            })
            .catch(() => {});
        }
        const refreshedToken = await refreshing;
        if (requestEpoch !== sessionEpoch)
          throw new ApiError("Phiên đăng nhập đã thay đổi.", 401);
        sessionToken = refreshedToken;
        sessionTokens.add(refreshedToken);
      }
      return apiRequest<T>(
        path,
        { ...init, headers, accessToken: sessionToken },
        false,
      );
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.status === 401 &&
        requestEpoch === sessionEpoch
      )
        expireSession?.();
      throw cause;
    }
  }
  if (
    response.status === 401 &&
    requestToken &&
    belongsToSession &&
    requestEpoch === sessionEpoch
  )
    expireSession?.();
  if (response.status === 204) return undefined as T;
  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload || payload.success === false) {
    throw new ApiError(
      payload?.message ?? "Không thể kết nối đến máy chủ. Vui lòng thử lại.",
      response.status,
      payload && payload.success === false ? (payload.errors ?? []) : [],
    );
  }

  return payload.data;
}
