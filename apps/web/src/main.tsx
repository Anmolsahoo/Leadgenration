import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from './app/providers';
import { router } from './app/router';
import { AppSplash } from './components/app-splash';
import './styles.css';
import 'leaflet/dist/leaflet.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('React root element was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <AppSplash>
        <RouterProvider router={router} />
      </AppSplash>
    </AppProviders>
  </StrictMode>,
);
