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

// Enforce text fields starting at capital letter across all inputs
setupAutoCapitalize();

// Automatically attach Bearer auth token to same-origin /api/ requests
if (typeof window !== 'undefined') {
  const origFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const token = localStorage.getItem('tf_auth_token');
    if (token && url.startsWith('/api/')) {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return origFetch(input, { ...init, headers });
    }
    return origFetch(input, init);
  };
}

createRoot(document.getElementById('root')!).render(<App />);
