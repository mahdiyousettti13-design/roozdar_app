import {createRoot} from 'react-dom/client';
import appIconSvg from './assets/icons/icon.svg';
import appleTouchIcon from './assets/icons/apple-touch-icon.png';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import {loadInitialStateSync} from './lib/db.ts';
import {applyThemeSettings} from './lib/theme.ts';
import './index.css';

// Apply saved theme tokens synchronously before first React render
applyThemeSettings(loadInitialStateSync().settings);

// Inject favicon and Apple touch icon into document head
function attachHeadIcon(rel: string, href: string, type?: string): void {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  if (type) link.type = type;
  document.head.appendChild(link);
}

attachHeadIcon('icon', appIconSvg, 'image/svg+xml');
attachHeadIcon('apple-touch-icon', appleTouchIcon);

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
