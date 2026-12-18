import { env } from "@/config/env";
import { webProdUrl } from "@/config/web-prod-proxy";
import { ApiError } from "@/lib/api-client";
import type { School, SchoolDirectory } from "@/types/school";
import type { ApiEnvelope } from "@/types/auth";

// Use the registered student hostname. A tenant header never selects a school.
export function schoolPortalUrl(value: string): string {
  const url = new URL(value);
  const local = url.hostname.endsWith(".localhost");
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    !/^student-[a-z0-9-]+\./i.test(url.hostname) ||
    (url.protocol !== "https:" &&
      !(__DEV__ && local && url.protocol === "http:"))
  ) {
    throw new Error("Địa chỉ cổng học sinh không hợp lệ.");
  }
  if (__DEV__ && local) {
    url.protocol = "http:";
    url.port = "8091";
  }
  return url.origin;
}

export function readSavedSchool(raw: string | null): School | null {
  try {
    const school = JSON.parse(raw ?? "null") as School | null;
    if (
      !school ||
      ![school.id, school.slug, school.name, school.portalUrl].every(
        (v) => typeof v === "string" && v.trim(),
      )
    )
      return null;
    const portalUrl = schoolPortalUrl(school.portalUrl);
    if (!new URL(portalUrl).hostname.startsWith(`student-${school.slug}.`))
      return null;
    return { ...school, portalUrl };
  } catch {
    return null;
  }
}

async function publicRequest<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 12_000);
  try {
    const response = await fetch(webProdUrl(url), {
      signal: controller.signal,
      credentials: "omit",
      headers: { Accept: "application/json" },
    });
    const payload = (await response
      .json()
      .catch(() => null)) as ApiEnvelope<T> | null;
    if (!response.ok || !payload || !payload.success) {
      throw new ApiError(
        payload?.message ?? "Không thể tải thông tin trường. Vui lòng thử lại.",
        response.status,
      );
    }
    return payload.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Không thể kết nối đến trường. Vui lòng kiểm tra kết nối và thử lại.",
      0,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export const schoolApi = {
  async search(
    query: string,
    offset = 0,
    signal?: AbortSignal,
  ): Promise<SchoolDirectory> {
    const params = new URLSearchParams({
      q: query.trim(),
      limit: "20",
      offset: String(offset),
    });
    if (env.schoolBaseDomain) params.set("baseDomain", env.schoolBaseDomain);
    const data = await publicRequest<SchoolDirectory>(
      `${env.schoolDirectoryUrl}/public/schools?${params}`,
      signal,
    );
    if (!Array.isArray(data.items))
      throw new ApiError("Danh sách trường không hợp lệ.", 502);
    return {
      ...data,
      items: data.items.map((item) => {
        const school = readSavedSchool(JSON.stringify(item));
        if (!school) throw new ApiError("Thông tin trường không hợp lệ.", 502);
        return { ...school, logoUrl: webProdUrl(`${school.portalUrl}/api/v1/tenant/logo`) };
      }),
    };
  },
  async verify(school: School, signal?: AbortSignal): Promise<School> {
    const portalUrl = schoolPortalUrl(school.portalUrl);
    const tenant = await publicRequest<{
      id: string;
      slug: string;
      name: string;
      portal: string;
      branding?: School["branding"];
    }>(`${portalUrl}/api/v1/tenant`, signal);
    if (
      tenant.id !== school.id ||
      tenant.slug !== school.slug ||
      tenant.portal !== "student"
    ) {
      throw new ApiError(
        "Cổng học sinh không khớp với trường đã chọn. Vui lòng chọn lại trường.",
        409,
      );
    }
    return {
      ...school,
      name: tenant.name,
      portalUrl,
      logoUrl: webProdUrl(`${portalUrl}/api/v1/tenant/logo`),
      branding: {
        displayName: tenant.branding?.displayName?.trim() || tenant.name,
        primaryColor: tenant.branding?.primaryColor ?? "#2269ef",
        revision: tenant.branding?.revision ?? 0,
        logoUrl: tenant.branding?.logoUrl?.startsWith("/api/v1/tenant/logo?")
          ? webProdUrl(`${portalUrl}${tenant.branding.logoUrl}`)
          : null,
        coverUrl: tenant.branding?.coverUrl?.startsWith("/api/v1/tenant/cover?")
          ? webProdUrl(`${portalUrl}${tenant.branding.coverUrl}`)
          : null,
      },
    };
  },
};
