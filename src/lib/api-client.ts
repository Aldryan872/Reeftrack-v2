'use client';

export interface ApiFetchOptions extends RequestInit {
  /** Redirect browser to /login if API returns 401 on protected routes (default: true). */
  redirectOn401?: boolean;
}

export async function apiFetchJson<T = unknown>(
  url: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { redirectOn401 = true, ...init } = options;
  const res = await fetch(url, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (
      redirectOn401 &&
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/scan')
    ) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.assign(`/login?next=${next}`);
    }
    const msg =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null) || `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}
