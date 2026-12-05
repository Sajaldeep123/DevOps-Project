const DEFAULT_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const AUTH_TOKEN_KEY = 'devops_auth_token';
const API_URL_KEY = 'devops_api_url';

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getApiBaseUrl() {
  const stored = localStorage.getItem(API_URL_KEY);
  if (stored && (stored.startsWith('http://') || stored.startsWith('https://'))) {
    return stored.replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL.replace(/\/+$/, '');
}

export function setApiBaseUrl(url) {
  const cleaned = String(url || '').trim().replace(/\/+$/, '');
  if (cleaned && (cleaned.startsWith('http://') || cleaned.startsWith('https://'))) {
    localStorage.setItem(API_URL_KEY, cleaned);
  } else {
    localStorage.removeItem(API_URL_KEY);
  }
}

export function resetApiBaseUrl() {
  localStorage.removeItem(API_URL_KEY);
  return DEFAULT_API_BASE_URL.replace(/\/+$/, '');
}

export async function apiRequest(path, options = {}) {
  const baseUrl = (options.baseUrl || getApiBaseUrl()).replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const token = options.token !== undefined ? options.token : getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : null;

    if (!response.ok) {
      const errorMsg =
        data?.error ||
        data?.message ||
        `Request failed with status ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;

      if (
        response.status === 401 &&
        !normalizedPath.startsWith('/auth/login') &&
        !normalizedPath.startsWith('/auth/register')
      ) {
        clearAuthToken();
        window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: errorMsg }));
      }

      throw err;
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out while connecting to the backend API.');
    }
    if (err instanceof TypeError && err.message === 'Failed to fetch') {
      throw new Error('Unable to connect to the backend server. Please verify it is running.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
