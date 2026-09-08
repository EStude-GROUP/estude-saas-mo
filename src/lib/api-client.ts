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

export async function apiRequest<T>(
  path: string,
  { accessToken, headers, ...init }: RequestOptions = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${env.apiUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
    });
  } catch {
    const developmentHint = __DEV__
      ? ` (${env.apiUrl}). Kiểm tra điện thoại và máy chủ đang dùng cùng mạng Wi-Fi.`
      : ".";
    throw new ApiError(
      `Không thể kết nối đến máy chủ${developmentHint}`,
      0,
    );
  }
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload || payload.success === false) {
    throw new ApiError(
      payload?.message ?? "Không thể kết nối đến máy chủ. Vui lòng thử lại.",
      response.status,
      payload && payload.success === false ? payload.errors ?? [] : [],
    );
  }

  return payload.data;
}
