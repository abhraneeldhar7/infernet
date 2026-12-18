import { auth } from "@clerk/nextjs/server";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: unknown;
      error?: { message?: unknown };
    };
    if (typeof body.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body.detail)) {
      const messages = (body.detail as { msg?: unknown }[])
        .map((item) => (typeof item.msg === "string" ? item.msg : null))
        .filter((message): message is string => message !== null);
      if (messages.length > 0) {
        return messages.join(", ");
      }
    }
    if (typeof body.error?.message === "string") {
      return body.error.message;
    }
  } catch {
    // body was not json, fall through to the status text
  }
  return response.statusText || `request failed with ${response.status}`;
}

async function send<T>(
  url: string,
  headers: Record<string, string>,
  method: Method,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const response = await fetch(url, {
    method,
    headers: {
      ...headers,
      ...(body === undefined || body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false, error: await readError(response) };
  }

  if (response.status === 204) {
    return { ok: true, data: undefined as T };
  }

  return { ok: true, data: (await response.json()) as T };
}

async function getToken(): Promise<string | null> {
  if (typeof window === "undefined") {
    const { getToken } = await auth();
    return getToken();
  }
  const clerk = (window as any).Clerk;
  if (!clerk) return null;
  if (!clerk.loaded) await clerk.load?.();
  if (!clerk.loaded) return null;
  return clerk.session?.getToken?.() ?? null;
}

export async function request<T>(
  url: string,
  method: Method = "GET",
  body?: unknown,
): Promise<ApiResponse<T>> {
  const token = await getToken();
  return send<T>(url, token ? { Authorization: `Bearer ${token}` } : {}, method, body);
}

export const apiRequest = request;
