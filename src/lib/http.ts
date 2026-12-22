import type { ApiResponse } from "@/types";

/** Client-side JSON fetch helper returning the standard API envelope. */
export async function apiFetch<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<ApiResponse<T>> {
  const { json, headers, ...rest } = init ?? {};
  try {
    const res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => null)) as ApiResponse<T> | null;
    if (!data) return { success: false, error: { message: `Request failed (${res.status}).`, code: "NETWORK" } };
    return data;
  } catch {
    return { success: false, error: { message: "Network error. Please check your connection.", code: "NETWORK" } };
  }
}

/** Applies server-side field errors to a react-hook-form instance. */
export function applyFieldErrors(
  fields: Record<string, string> | undefined,
  setError: (name: never, error: { type: string; message: string }) => void,
) {
  if (!fields) return;
  for (const [name, message] of Object.entries(fields)) {
    setError(name as never, { type: "server", message });
  }
}
