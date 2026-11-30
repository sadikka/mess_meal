'use client';

function getApiUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return '/api/v1';
  }
  return 'http://localhost:4000/api/v1';
}

const API_URL = getApiUrl();

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('sm_access_token');
}

export function setTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('sm_access_token', accessToken);
  if (refreshToken) {
    localStorage.setItem('sm_refresh_token', refreshToken);
  }
}

export function clearTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('sm_access_token');
  localStorage.removeItem('sm_refresh_token');
  localStorage.removeItem('sm_active_mess_id');
}

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const refreshToken = localStorage.getItem('sm_refresh_token');
  if (!refreshToken) return null;

  const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    credentials: 'include',
  });
  if (!refreshRes.ok) {
    clearTokens();
    return null;
  }
  const data = await refreshRes.json();
  setTokens(data.accessToken, data.refreshToken);
  return data.accessToken;
}

async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      headers.set('Authorization', `Bearer ${nextToken}`);
      res = await fetch(url, { ...options, headers });
    }
  }
  return res;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetchWithAuth(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(Array.isArray(err.message) ? err.message.join(', ') : err.message || 'Request failed');
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return (await res.text()) as unknown as T;
  }
  return res.json();
}

export async function uploadBlobFile(
  file: File,
  folder: 'uploads' | 'avatars' | 'receipts' = 'uploads',
): Promise<{ pathname: string; url: string; contentType: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const res = await fetchWithAuth('/api/blob', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || err.message || 'Upload failed');
  }

  return res.json();
}

export async function fetchAuthorizedBlobUrl(blobUrl: string): Promise<string | null> {
  const res = await fetchWithAuth(blobUrl);
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
