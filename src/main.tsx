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

createRoot(document.getElementById('root')!).render(<App />);
