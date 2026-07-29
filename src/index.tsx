
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Polyfill process.env for browser
if (typeof window !== 'undefined') {
  (window as unknown as { process?: { env: Record<string, string> } }).process = (window as unknown as { process?: { env: Record<string, string> } }).process || { env: {} };
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

try {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} catch (error) {
  console.error("Rendering error:", error);
  const errorDiv = document.createElement('div');
  errorDiv.style.padding = '20px';
  errorDiv.style.color = 'red';
  errorDiv.style.fontFamily = 'sans-serif';
  errorDiv.innerHTML = `<h1>Erreur de chargement</h1><p>${error instanceof Error ? error.message : String(error)}</p>`;
  document.body.appendChild(errorDiv);
}

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('SW registered: ', registration);
      })
      .catch(registrationError => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}
