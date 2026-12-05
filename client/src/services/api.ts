import { toast } from '../store/toastStore';

const TOKEN_KEY = 'clipforge_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: string }).error || `Request failed (${res.status})`;
    if (path !== '/auth/me') {
      toast.error(msg);
    }
    throw new Error(msg);
  }
  return data as T;
}

export function uploadFileWithProgress<T>(
  path: string,
  file: File,
  fieldName: string,
  onProgress: (pct: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${path}`);
    const token = getToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
        } else {
          const msg = parsed.error || `Upload failed (${xhr.status})`;
          toast.error(msg);
          reject(new Error(msg));
        }
      } catch {
        toast.error('Invalid server response');
        reject(new Error('Invalid server response'));
      }
    };

    xhr.onerror = () => {
      toast.error('Network error during upload');
      reject(new Error('Network error during upload'));
    };

    const form = new FormData();
    form.append(fieldName, file);
    xhr.send(form);
  });
}
