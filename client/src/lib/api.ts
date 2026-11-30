const TOKEN_KEY = 'lakshya_auth_token';

export function buildApiUrl(path: string): string {
  const configuredBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!configuredBase) {
    return `/api${normalizedPath}`;
  }
  if (configuredBase.endsWith('/api')) {
    return `${configuredBase}${normalizedPath}`;
  }
  return `${configuredBase}/api${normalizedPath}`;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  details?: { path: string; message: string }[];
  constructor(status: number, message: string, details?: { path: string; message: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function resolveHttpErrorMessage(status: number, serverMessage?: string): string {
  if (serverMessage) return serverMessage;
  switch (status) {
    case 401:
      return 'Invalid credentials or session expired.';
    case 403:
      return 'Access denied or CORS origin not permitted.';
    case 404:
      return 'API endpoint not found. Verify the backend URL configuration.';
    case 502:
    case 504:
      return 'Backend server unavailable. Ensure the Express API server is running.';
    case 503:
      return 'Database or backend service is temporarily unavailable.';
    default:
      if (status >= 500) {
        return 'Backend server error or unavailable. Please check that the API and database are running.';
      }
      return `Request failed (${status})`;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(buildApiUrl(path), {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach the backend server. Please verify the API server is running and CORS/API URL are configured correctly.'
    );
  }

  if (!res.ok) {
    let payload: { error?: string; details?: { path: string; message: string }[] } = {};
    try {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        payload = await res.json();
      }
    } catch {
      // ignore non-json error
    }
    if (res.status === 401 && path !== '/auth/login') {
      setAuthToken(null);
      window.dispatchEvent(new Event('lakshya:unauthorized'));
    }
    throw new ApiError(
      res.status,
      resolveHttpErrorMessage(res.status, payload.error),
      payload.details
    );
  }

  return res.json() as Promise<T>;
}

export async function downloadProtectedFile(path: string, filename: string) {
  const token = getAuthToken();
  let res: Response;
  try {
    res = await fetch(buildApiUrl(path), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error('Backend server unavailable while downloading file.');
  }
  if (!res.ok) {
    throw new Error(resolveHttpErrorMessage(res.status));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
