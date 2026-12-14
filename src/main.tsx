import {createRoot} from 'react-dom/client';
// Fonts are bundled locally (no Google Fonts request) so the UI looks the same offline
import '@fontsource/geist/300.css';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@fontsource/geist/700.css';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import '@fontsource/geist-mono/700.css';
import App from './App.tsx';
import './index.css';
import { setupAutoCapitalize } from './utils/capitalizeInput';
import { API_BASE_URL } from './utils/api';

// Enforce text fields starting at capital letter across all inputs
setupAutoCapitalize();

// Automatically attach Bearer auth token to /api/ requests and support split-cloud VITE_API_BASE_URL
if (typeof window !== 'undefined') {
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const isBackendPath =
      rawUrl.startsWith('/api/') || rawUrl.startsWith('/uploads/') || rawUrl.startsWith('/tiles/');
    const targetInput =
      API_BASE_URL && isBackendPath && typeof input === 'string' ? `${API_BASE_URL}${rawUrl}` : input;
    const token = localStorage.getItem('tf_auth_token');
    let res: Response;
    if (token && rawUrl.startsWith('/api/')) {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      res = await origFetch(targetInput, { ...init, headers });
    } else {
      res = await origFetch(targetInput, init);
    }
    if (res.status === 401 && rawUrl.startsWith('/api/') && !rawUrl.startsWith('/api/auth/')) {
      window.dispatchEvent(new Event('tf:auth-expired'));
    }
    return res;
  };
}

createRoot(document.getElementById('root')!).render(<App />);
