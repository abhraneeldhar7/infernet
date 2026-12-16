import { getToken } from "@clerk/nextjs";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Method = "GET" | "POST" | "PATCH" | "DELETE";

type ValidationDetail = { msg?: unknown };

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
      const messages = (body.detail as ValidationDetail[])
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
  cache: RequestCache = "no-store",
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      ...headers,
      ...(body === undefined || body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    cache,
  });

  if (!response.ok) {
    throw new ApiError(response.status, await readError(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiRequest<T>(
  url: string,
  method: Method = "GET",
  body?: unknown,
  cache: RequestCache = "no-store",
): Promise<T> {
  const token = await getToken();
  return send<T>(url, token ? { Authorization: `Bearer ${token}` } : {}, method, body, cache);
}

export async function apiKeyRequest<T>(
  url: string,
  apiKey: string,
  method: Method = "GET",
  body?: unknown,
): Promise<T> {
  if (!apiKey) {
    throw new ApiError(401, "missing api key");
  }

  return send<T>(url, { "api-key": apiKey }, method, body);
}
